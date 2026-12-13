import type { JSONSchemaType } from 'ajv';
import type { Page } from '@playwright/test';
import { createAgent } from '../AgentFactory';
import type { LLMGateway } from '../LLMGateway';

interface LocatorSuggestion {
    selector: string;
    strategy: string;
    reasoning: string;
}

interface SelfHealOutput {
    suggestions: LocatorSuggestion[];
}

export interface LocatorFailureInput {
    failedSelector: string;
    intent: string;
    error: string;
    pageSnapshot: string;
}

export interface SelfHealReport {
    failedSelector: string;
    intent: string;
    verified: {
        selector: string;
        strategy: string;
        matchCount: number;
        visible: boolean;
        reasoning: string;
    }[];
    rejected: { selector: string; reason: string }[];
    unavailableReason?: string;
}

const locatorFailurePattern = /(?:\bLocator:\s*|\b(?:getByTestId|getByRole|getByText|locator)\s*\(|\blocator\.(?:click|fill|check|selectOption|waitFor)\b|strict mode violation)/i;

export function isLocatorFailure(error: { message?: string; stack?: string }): boolean {
    const details = `${error.message ?? ''}\n${error.stack ?? ''}`;
    if (!locatorFailurePattern.test(details)) {
        return false;
    }

    return /strict mode violation/i.test(details)
        || !/\bExpected:\s*[\s\S]*?\bReceived:\s*/i.test(details);
}

export const selfHealAgent = createAgent<SelfHealOutput>({
    name: 'locator-self-healer',
    prompt: 'self-heal-locator.md',
    system: 'You suggest evidence-based Playwright CSS locators. Never claim a suggestion is verified.',
    temperature: 0,
    schema: {
        type: 'object',
        required: ['suggestions'],
        properties: {
            suggestions: {
                type: 'array',
                maxItems: 3,
                items: {
                    type: 'object',
                    required: ['selector', 'strategy', 'reasoning'],
                    properties: {
                        selector: { type: 'string', minLength: 1 },
                        strategy: { type: 'string', minLength: 1 },
                        reasoning: { type: 'string', minLength: 1 },
                    },
                    additionalProperties: false,
                },
            },
        },
        additionalProperties: false,
    } satisfies JSONSchemaType<SelfHealOutput>,
});

export async function capturePageSnapshot(page: Page): Promise<string> {
    return page.locator('body').evaluate((body) => {
        const elements = body.querySelectorAll<HTMLElement>(
            'a, button, input, textarea, select, [role], [aria-label], [data-test], [data-testid], h1, h2, h3',
        );

        return Array.from(elements).slice(0, 100).map((element) => {
            const tag = element.tagName.toLowerCase();
            const attributes = ['role', 'aria-label', 'data-test', 'data-testid', 'title', 'placeholder']
                .map((name) => {
                    const value = element.getAttribute(name);
                    return value ? `${name}="${value.slice(0, 100)}"` : '';
                })
                .filter(Boolean);
            const isFormControl = /^(input|textarea|select)$/.test(tag);
            const text = isFormControl
                ? ''
                : element.innerText.trim().replace(/\s+/g, ' ').slice(0, 160);

            return `<${tag}${attributes.length ? ` ${attributes.join(' ')}` : ''}>${text ? ` ${text}` : ''}`;
        }).join('\n').slice(0, 8000);
    });
}

export async function analyzeLocatorFailure(
    input: LocatorFailureInput,
    page: Page,
    gateway?: LLMGateway,
): Promise<SelfHealReport> {
    const output = await selfHealAgent.run({
        FAILED_SELECTOR: input.failedSelector,
        INTENT: input.intent,
        FAILURE: input.error.slice(0, 3000),
        PAGE_SNAPSHOT: input.pageSnapshot,
    }, gateway);
    const verified: SelfHealReport['verified'] = [];
    const rejected: SelfHealReport['rejected'] = [];

    for (const suggestion of output.suggestions) {
        try {
            const locator = page.locator(suggestion.selector);
            const matchCount = await locator.count();
            const visible = matchCount === 1 && await locator.isVisible();
            if (matchCount === 1 && visible) {
                verified.push({ ...suggestion, matchCount, visible });
            } else {
                rejected.push({
                    selector: suggestion.selector,
                    reason: matchCount === 0
                        ? 'No elements matched this selector.'
                        : matchCount > 1
                            ? `Matched ${matchCount} elements; one match is required.`
                            : 'The matching element is not visible.',
                });
            }
        } catch (error) {
            rejected.push({
                selector: suggestion.selector,
                reason: `Selector validation failed: ${error instanceof Error ? error.message : String(error)}`,
            });
        }
    }

    return {
        failedSelector: input.failedSelector,
        intent: input.intent,
        verified,
        rejected,
    };
}
