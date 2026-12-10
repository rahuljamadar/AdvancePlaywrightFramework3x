import { createAgent } from '../AgentFactory';
import type { LLMGateway } from '../LLMGateway';

export type TestRunStatus = 'passed' | 'failed' | 'skipped' | 'timedOut';

export interface BuildTestResult {
    name: string;
    status: TestRunStatus;
}

export interface BuildSnapshot {
    id: string;
    tests: BuildTestResult[];
}

export interface FlakyComparison {
    counts: { flaky: number; failing: number; total: number; compared: number };
    flaky: string[];
}

export interface FlakyAnalysis {
    summary: string;
    source: 'ai' | 'heuristic';
}

interface FlakyAgentOutput {
    summary: string;
}

export const flakyTestAgent = createAgent<FlakyAgentOutput>({
    name: 'flaky-test-analyzer',
    prompt: 'flaky-test-analyzer.md',
    system: 'You analyze Playwright test status history and summarize only evidence in the input.',
    temperature: 0,
    schema: {
        type: 'object',
        required: ['summary'],
        properties: { summary: { type: 'string', minLength: 1 } },
        additionalProperties: false,
    },
});

function isTestRunStatus(value: unknown): value is TestRunStatus {
    return value === 'passed'
        || value === 'failed'
        || value === 'skipped'
        || value === 'timedOut';
}

export function parseBuildHistory(value: unknown): BuildSnapshot[] {
    if (!Array.isArray(value)) {
        throw new Error('Stored flaky history must be an array of build snapshots.');
    }

    return value.map((snapshot, snapshotIndex) => {
        if (snapshot === null || typeof snapshot !== 'object'
            || !('id' in snapshot) || typeof snapshot.id !== 'string'
            || !('tests' in snapshot) || !Array.isArray(snapshot.tests)) {
            throw new Error(`Stored flaky history contains an invalid build at index ${snapshotIndex}.`);
        }

        const rawTests: unknown[] = snapshot.tests;
        const tests = rawTests.map((test: unknown, testIndex: number) => {
            if (test === null || typeof test !== 'object'
                || !('name' in test) || typeof test.name !== 'string'
                || !('status' in test) || !isTestRunStatus(test.status)) {
                throw new Error(
                    `Stored flaky history contains an invalid test at build ${snapshotIndex}, index ${testIndex}.`,
                );
            }
            return { name: test.name, status: test.status };
        });

        return { id: snapshot.id, tests };
    });
}

export function compareBuilds(previous: BuildSnapshot, current: BuildSnapshot): FlakyComparison {
    const previousStatuses = new Map(previous.tests.map((test) => [test.name, test.status]));
    const comparedTests = current.tests.filter((test) => previousStatuses.has(test.name));
    const flaky = current.tests
        .filter((test) => previousStatuses.has(test.name)
            && previousStatuses.get(test.name) !== test.status)
        .map((test) => test.name);

    return {
        counts: {
            flaky: flaky.length,
            compared: comparedTests.length,
            failing: current.tests.filter(
                (test) => test.status === 'failed' || test.status === 'timedOut',
            ).length,
            total: current.tests.length,
        },
        flaky,
    };
}

export async function analyzeFlakyTests(
    previous: BuildSnapshot,
    current: BuildSnapshot,
    comparison: FlakyComparison,
    gateway?: LLMGateway,
): Promise<FlakyAnalysis> {
    try {
        const output = await flakyTestAgent.run({
            PREVIOUS_BUILD: JSON.stringify(previous),
            CURRENT_BUILD: JSON.stringify(current),
            STATUS_COMPARISON: JSON.stringify(comparison),
        }, gateway);
        return { ...output, source: 'ai' };
    } catch (error) {
        const reason = error instanceof Error ? error.message.split('\n')[0] : String(error);
        console.warn(`Flaky test agent: LLM unavailable, using status summary (${reason})`);
        const comparedLabel = comparison.counts.compared === 1 ? 'test' : 'tests';
        const failingLabel = comparison.counts.failing === 1 ? 'test is' : 'tests are';
        return {
            summary: `Compared ${comparison.counts.compared} matching ${comparedLabel}; ${comparison.counts.flaky} changed status and ${comparison.counts.failing} ${failingLabel} failing in the current run.`,
            source: 'heuristic',
        };
    }
}
