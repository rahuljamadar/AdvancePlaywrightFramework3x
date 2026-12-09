import { expect, test } from '@playwright/test';
import { LLMGateway } from '../../src/AI/LLMGateway';

test.describe('LLM gateway', () => {
    test('routes compatible providers to their own API endpoints', async () => {
        const providers = [
            ['openai', 'https://api.openai.com/v1/chat/completions'],
            ['groq', 'https://api.groq.com/openai/v1/chat/completions'],
            ['openrouter', 'https://openrouter.ai/api/v1/chat/completions'],
            ['deepseek', 'https://api.deepseek.com/chat/completions'],
        ] as const;

        for (const [provider, expectedUrl] of providers) {
            let requestUrl = '';
            const gateway = new LLMGateway({
                provider,
                model: 'test-model',
                apiKey: 'test-key',
                fetch: async (input) => {
                    requestUrl = String(input);
                    return new Response(
                        JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }] }),
                        { status: 200 },
                    );
                },
            });

            await gateway.generateJson<{ ok: boolean }>('Return JSON.');
            expect(requestUrl).toBe(expectedUrl);
        }
    });

    test('sends a chat-completions request and returns parsed JSON', async () => {
        let requestUrl = '';
        let requestInit: RequestInit | undefined;
        const gateway = new LLMGateway({
            provider: 'groq',
            model: 'test-model',
            apiKey: 'test-key',
            fetch: async (input, init) => {
                requestUrl = String(input);
                requestInit = init;
                return new Response(
                    JSON.stringify({
                        choices: [{ message: { content: '{"answer":42}' } }],
                    }),
                    { status: 200 },
                );
            },
        });

        const result = await gateway.generateJson<{ answer: number }>('Return an answer.');

        expect(result).toEqual({ answer: 42 });
        expect(requestUrl).toBe('https://api.groq.com/openai/v1/chat/completions');
        expect(new Headers(requestInit?.headers).get('authorization')).toBe('Bearer test-key');
        expect(JSON.parse(String(requestInit?.body))).toMatchObject({
            model: 'test-model',
            messages: [{ role: 'system' }, { role: 'user', content: 'Return an answer.' }],
        });
    });

    test('uses the Anthropic Messages API and parses fenced JSON', async () => {
        let requestInit: RequestInit | undefined;
        const gateway = new LLMGateway({
            provider: 'anthropic',
            model: 'test-model',
            apiKey: 'test-key',
            fetch: async (_input, init) => {
                requestInit = init;
                return new Response(
                    JSON.stringify({
                        content: [{ type: 'text', text: '```json\n{"ok":true}\n```' }],
                    }),
                    { status: 200 },
                );
            },
        });

        await expect(gateway.generateJson<{ ok: boolean }>('Return JSON.')).resolves.toEqual({
            ok: true,
        });
        expect(new Headers(requestInit?.headers).get('x-api-key')).toBe('test-key');
        expect(JSON.parse(String(requestInit?.body))).toMatchObject({
            model: 'test-model',
            max_tokens: 4096,
            messages: [{ role: 'user', content: 'Return JSON.' }],
        });
    });

    test('reports invalid generated JSON instead of returning a fallback', async () => {
        const gateway = new LLMGateway({
            provider: 'openai',
            model: 'test-model',
            apiKey: 'test-key',
            fetch: async () => new Response(
                JSON.stringify({ choices: [{ message: { content: 'not JSON' } }] }),
                { status: 200 },
            ),
        });

        await expect(gateway.generateJson('Return JSON.')).rejects.toThrow(
            'returned invalid JSON output',
        );
    });
});
