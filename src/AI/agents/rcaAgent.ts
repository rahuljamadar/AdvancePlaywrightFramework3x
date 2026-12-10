import { createAgent } from '../AgentFactory';
import type { LLMGateway } from '../LLMGateway';

export interface RcaVerdict {
    rootCause: string;
    severity: 'low' | 'medium' | 'high';
    priority: 'P0' | 'P1' | 'P2' | 'P3';
    fixes: string[];
}

export interface FailureInput {
    title: string;
    file: string;
    error: string;
    stack?: string;
}

export interface FailureAnalysis {
    verdict: RcaVerdict;
    source: 'ai' | 'heuristic';
}

export const rcaAgent = createAgent<RcaVerdict>({
    name: 'rca',
    prompt: 'failure-rca.md',
    system: 'You are a senior SDET who debugs Playwright test failures.',
    temperature: 0,
    schema: {
        type: 'object',
        required: ['rootCause', 'severity', 'priority', 'fixes'],
        properties: {
            rootCause: { type: 'string', minLength: 1 },
            severity: { type: 'string', enum: ['low', 'medium', 'high'] },
            priority: { type: 'string', enum: ['P0', 'P1', 'P2', 'P3'] },
            fixes: { type: 'array', items: { type: 'string' } },
        },
        additionalProperties: false,
    },
});

export async function analyzeFailure(
    input: FailureInput,
    gateway?: LLMGateway,
): Promise<FailureAnalysis> {
    try {
        const verdict = await rcaAgent.run({
            TITLE: input.title,
            FILE: input.file,
            ERROR: input.error.slice(0, 3000),
            STACK: (input.stack ?? 'n/a').slice(0, 3000),
        }, gateway);
        return { verdict, source: 'ai' };
    } catch (error) {
        const reason = error instanceof Error ? error.message.split('\n')[0] : String(error);
        console.warn(`RCA agent: LLM unavailable, using heuristic verdict (${reason})`);
        return { verdict: heuristicVerdict(input), source: 'heuristic' };
    }
}

function heuristicVerdict(input: FailureInput): RcaVerdict {
    const error = input.error.toLowerCase();

    if (error.includes('strict mode violation')) {
        return {
            rootCause: 'The locator matched more than one element.',
            severity: 'medium',
            priority: 'P2',
            fixes: ['Narrow the selector', 'Use .filter({ hasText })', 'Use .first() only if order is stable'],
        };
    }
    if (error.includes('expected:') && error.includes('received:')) {
        return {
            rootCause: 'The assertion received a value different from the expected value.',
            severity: 'medium',
            priority: 'P2',
            fixes: ['Verify the expected value against the current test data and application behavior.'],
        };
    }
    if (error.includes('timeout') || error.includes('exceeded')) {
        return {
            rootCause: 'The element or navigation did not settle within the timeout.',
            severity: 'high',
            priority: 'P1',
            fixes: ['Use a retrying expect assertion', 'Check the target state and navigation conditions'],
        };
    }

    return {
        rootCause: input.error.split('\n')[0] || 'Unknown failure.',
        severity: 'medium',
        priority: 'P2',
        fixes: ['Open the trace to inspect the failing action'],
    };
}
