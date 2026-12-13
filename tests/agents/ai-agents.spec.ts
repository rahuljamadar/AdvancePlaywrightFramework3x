import { expect, test } from '@playwright/test';
import { analyzeFailure, rcaAgent } from '../../src/AI/agents/rcaAgent';
import {
    compareBuilds,
    flakyTestAgent,
    parseBuildHistory,
} from '../../src/AI/agents/flakyTestAgent';
import { isLocatorFailure, selfHealAgent } from '../../src/AI/agents/selfHealAgent';
import { LLMGateway } from '../../src/AI/LLMGateway';
import { checkoutCustomer } from '../../src/utils/DataGenerator';

function gatewayReturning(
    content: string,
    status = 200,
    onRequest?: (init: RequestInit | undefined) => void,
): LLMGateway {
    return new LLMGateway({
        provider: 'openai',
        model: 'test-model',
        apiKey: 'test-key',
        fetch: async (_input, init) => {
            onRequest?.(init);
            return new Response(
                JSON.stringify({ choices: [{ message: { content } }] }),
                { status },
            );
        },
    });
}

test('attaches validated generated checkout data to the test result', async ({}, testInfo) => {
    const gateway = gatewayReturning(
        '{"firstName":"Riley","lastName":"Morgan","postalCode":"560001"}',
    );

    await expect(checkoutCustomer(gateway, testInfo)).resolves.toEqual({
        firstName: 'Riley',
        lastName: 'Morgan',
        postalCode: '560001',
    });
    expect(testInfo.attachments).toContainEqual(expect.objectContaining({
        name: 'ai-data',
        contentType: 'application/json',
    }));
});

test('validates the failure RCA agent verdict schema', async () => {
    const verdict = {
        severity: 'high',
        priority: 'P1',
        rootCause: 'The checkout total assertion expected the wrong amount.',
        fixes: ['Update the expected total to the calculated amount.'],
    };
    await expect(rcaAgent.run({
        TITLE: 'Checkout total validation',
        FILE: 'checkout.spec.ts',
        ERROR: 'Checkout total assertion failed.',
        STACK: 'checkout.spec.ts:42',
    }, gatewayReturning(JSON.stringify(verdict)))).resolves.toEqual(verdict);
});

test('passes agent system instructions and temperature to the LLM gateway', async () => {
    let requestBody = '';
    const gateway = gatewayReturning(
        '{"rootCause":"Assertion mismatch","severity":"medium","priority":"P2","fixes":[]}',
        200,
        (init) => {
            requestBody = String(init?.body);
        },
    );

    await rcaAgent.run({ TITLE: 'checkout test' }, gateway);

    const request = JSON.parse(requestBody) as {
        temperature: number;
        messages: { role: string; content: string }[];
    };
    expect(request.temperature).toBe(0);
    expect(request.messages[0]).toEqual({
        role: 'system',
        content: 'You are a senior SDET who debugs Playwright test failures.',
    });
    expect(request.messages[1].content).toContain('TITLE:\ncheckout test');
});

test('rejects temperature values outside the Anthropic range', async () => {
    const gateway = new LLMGateway({
        provider: 'anthropic',
        model: 'test-model',
        apiKey: 'test-key',
    });

    await expect(gateway.generateJson('Return JSON.', { temperature: 1.5 }))
        .rejects.toThrow('temperature must be between 0 and 1 for anthropic');
});

test('returns a visible heuristic RCA when the LLM request fails', async () => {
    const failureInput = {
        title: 'Checkout total validation',
        file: 'checkout.spec.ts',
        error: 'Expected: Total: $999.99\nReceived: Total: $10.79\nTimeout: 5000ms exceeded',
    };

    await expect(analyzeFailure(
        failureInput,
        gatewayReturning('unavailable', 503),
    )).resolves.toEqual({
        source: 'heuristic',
        verdict: {
            rootCause: 'The assertion received a value different from the expected value.',
            severity: 'medium',
            priority: 'P2',
            fixes: ['Verify the expected value against the current test data and application behavior.'],
        },
    });
});

test('validates the flaky test analyzer summary schema', async () => {
    const summary = { summary: 'One matching test changed from failed to passed.' };
    await expect(flakyTestAgent.run({
        PREVIOUS_BUILD: '{"status":"failed"}',
        CURRENT_BUILD: '{"status":"passed"}',
        STATUS_COMPARISON: '{"flaky":1}',
    }, gatewayReturning(JSON.stringify(summary)))).resolves.toEqual(summary);
});

test('validates self-heal locator suggestions and includes page evidence in the prompt', async () => {
    const suggestion = {
        suggestions: [{
            selector: '[data-test="total-label"]',
            strategy: 'data-test',
            reasoning: 'The snapshot identifies the checkout total using this attribute.',
        }],
    };
    let requestBody = '';
    const gateway = gatewayReturning(
        JSON.stringify(suggestion),
        200,
        (init) => {
            requestBody = String(init?.body);
        },
    );

    await expect(selfHealAgent.run({
        FAILED_SELECTOR: '[data-test="checkout-total"]',
        INTENT: 'Read the checkout total.',
        FAILURE: 'No element matched the locator.',
        PAGE_SNAPSHOT: '<div data-test="total-label">Total: $10.79</div>',
    }, gateway)).resolves.toEqual(suggestion);

    const request = JSON.parse(requestBody) as {
        messages: { role: string; content: string }[];
    };
    expect(request.messages[1].content).toContain('PAGE_SNAPSHOT:\n<div data-test="total-label">');
    expect(request.messages[1].content).toContain('FAILED_SELECTOR:\n[data-test="checkout-total"]');
});

test('only treats unresolved or ambiguous targets as locator failures', () => {
    expect(isLocatorFailure({
        message: "Error: expect(locator).toBeVisible() failed\nLocator: getByTestId('missing')\nError: element(s) not found",
    })).toBe(true);
    expect(isLocatorFailure({
        message: "strict mode violation: locator('button') resolved to 2 elements",
    })).toBe(true);
    expect(isLocatorFailure({
        message: "Error: expect(locator).toHaveText() failed\nLocator: getByTestId('total')\nExpected: $10.00\nReceived: $9.99",
    })).toBe(false);
});

test('rejects generated checkout data that violates the agent schema', async () => {
    const gateway = gatewayReturning(
        '{"firstName":"Riley","lastName":"Morgan","postalCode":"invalid"}',
    );

    await expect(checkoutCustomer(gateway)).rejects.toThrow(
        'checkout-data output did not match its schema',
    );
});

test('identifies status changes as flaky and validates persisted build history', () => {
    const history = parseBuildHistory([{
        id: 'previous-build',
        tests: [
            { name: 'suite :: recovers after retry', status: 'failed' },
            { name: 'suite :: remains stable', status: 'passed' },
        ],
    }]);
    const result = compareBuilds(history[0], {
        id: 'current-build',
        tests: [
            { name: 'suite :: recovers after retry', status: 'passed' },
            { name: 'suite :: remains stable', status: 'passed' },
            { name: 'suite :: new failure', status: 'failed' },
        ],
    });

    expect(result).toEqual({
        counts: { flaky: 1, failing: 1, total: 3, compared: 2 },
        flaky: ['suite :: recovers after retry'],
    });
    expect(() => parseBuildHistory([{ id: 'bad-build', tests: [{ name: 'broken', status: 'unknown' }] }]))
        .toThrow('invalid test');
});
