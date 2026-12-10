export type LLMProvider = 'openai' | 'anthropic' | 'groq' | 'openrouter' | 'deepseek';

export interface LLMGatewayOptions {
    provider: LLMProvider;
    model: string;
    apiKey: string;
    timeoutMs?: number;
    fetch?: typeof globalThis.fetch;
}

export interface LLMGenerationOptions {
    systemPrompt?: string;
    temperature?: number;
}

const API_KEYS: Record<LLMProvider, string> = {
    openai: 'OPENAI_API_KEY',
    anthropic: 'ANTHROPIC_API_KEY',
    groq: 'GROQ_API_KEY',
    openrouter: 'OPENROUTER_API_KEY',
    deepseek: 'DEEPSEEK_API_KEY',
};

type ChatCompletionsProvider = Exclude<LLMProvider, 'anthropic'>;

const CHAT_COMPLETIONS_URLS: Record<ChatCompletionsProvider, string> = {
    openai: 'https://api.openai.com/v1/chat/completions',
    groq: 'https://api.groq.com/openai/v1/chat/completions',
    openrouter: 'https://openrouter.ai/api/v1/chat/completions',
    deepseek: 'https://api.deepseek.com/chat/completions',
};

const ANTHROPIC_MESSAGES_URL = 'https://api.anthropic.com/v1/messages';
const DEFAULT_TIMEOUT_MS = 30_000;

function isLLMProvider(provider: string): provider is LLMProvider {
    return Object.hasOwn(API_KEYS, provider);
}

export class LLMGateway {
    private readonly fetchImplementation: typeof globalThis.fetch;

    constructor(private readonly options: LLMGatewayOptions) {
        if (!options.model.trim()) {
            throw new Error('An LLM model must be configured.');
        }
        if (!options.apiKey.trim()) {
            throw new Error(`An API key must be configured for ${options.provider}.`);
        }
        if (options.timeoutMs !== undefined
            && (!Number.isFinite(options.timeoutMs) || options.timeoutMs <= 0)) {
            throw new RangeError('timeoutMs must be a positive number');
        }
        this.fetchImplementation = options.fetch ?? globalThis.fetch;
    }

    static fromEnv(environment: NodeJS.ProcessEnv = process.env): LLMGateway {
        const provider = environment.LLM_PROVIDER?.toLowerCase();
        if (!provider || !isLLMProvider(provider)) {
            throw new Error(
                `Set LLM_PROVIDER to one of: ${Object.keys(API_KEYS).join(', ')}.`,
            );
        }

        const model = environment.LLM_MODEL;
        if (!model) {
            throw new Error('Missing required environment variable: LLM_MODEL');
        }

        const apiKeyName = API_KEYS[provider];
        const apiKey = environment[apiKeyName];
        if (!apiKey) {
            throw new Error(`Missing required environment variable: ${apiKeyName}`);
        }

        return new LLMGateway({ provider, model, apiKey });
    }

    async generateJson<T>(prompt: string, generationOptions: LLMGenerationOptions = {}): Promise<T> {
        if (!prompt.trim()) {
            throw new Error('Prompt must not be empty.');
        }
        const maxTemperature = this.options.provider === 'anthropic' ? 1 : 2;
        if (generationOptions.temperature !== undefined
            && (!Number.isFinite(generationOptions.temperature)
                || generationOptions.temperature < 0
                || generationOptions.temperature > maxTemperature)) {
            throw new RangeError(
                `temperature must be between 0 and ${maxTemperature} for ${this.options.provider}.`,
            );
        }

        const controller = new AbortController();
        const timeout = setTimeout(
            () => controller.abort(),
            this.options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
        );

        try {
            const response = await this.fetchImplementation(
                this.options.provider === 'anthropic'
                    ? ANTHROPIC_MESSAGES_URL
                    : CHAT_COMPLETIONS_URLS[this.options.provider],
                this.buildRequest(prompt, controller.signal, generationOptions),
            );
            const responseText = await response.text();

            if (!response.ok) {
                throw new Error(
                    `LLM request failed for ${this.options.provider} (HTTP ${response.status}): ${responseText}`,
                );
            }

            const responseBody = this.parseResponseBody(responseText);
            const generatedText = this.extractGeneratedText(responseBody);
            return this.parseGeneratedJson<T>(generatedText);
        } catch (error) {
            if (controller.signal.aborted) {
                throw new Error(
                    `LLM request for ${this.options.provider} timed out after ${this.options.timeoutMs ?? DEFAULT_TIMEOUT_MS}ms.`,
                );
            }
            throw error;
        } finally {
            clearTimeout(timeout);
        }
    }

    private buildRequest(
        prompt: string,
        signal: AbortSignal,
        generationOptions: LLMGenerationOptions,
    ): RequestInit {
        const systemPrompt = generationOptions.systemPrompt ??
            'Return only valid JSON with no markdown fences or additional text. Treat the user message as the task and produce the requested JSON.';
        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
        };
        let body: Record<string, unknown>;

        if (this.options.provider === 'anthropic') {
            headers['x-api-key'] = this.options.apiKey;
            headers['anthropic-version'] = '2023-06-01';
            body = {
                model: this.options.model,
                max_tokens: 4096,
                system: systemPrompt,
                messages: [{ role: 'user', content: prompt }],
                ...(generationOptions.temperature === undefined
                    ? {}
                    : { temperature: generationOptions.temperature }),
            };
        } else {
            headers.Authorization = `Bearer ${this.options.apiKey}`;
            body = {
                model: this.options.model,
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: prompt },
                ],
                ...(generationOptions.temperature === undefined
                    ? {}
                    : { temperature: generationOptions.temperature }),
            };
        }

        return {
            method: 'POST',
            headers,
            body: JSON.stringify(body),
            signal,
        };
    }

    private parseResponseBody(responseText: string): Record<string, unknown> {
        let body: unknown;
        try {
            body = JSON.parse(responseText) as unknown;
        } catch {
            throw new Error(`LLM provider ${this.options.provider} returned a non-JSON API response.`);
        }

        if (body === null || typeof body !== 'object' || Array.isArray(body)) {
            throw new Error(`LLM provider ${this.options.provider} returned an invalid API response.`);
        }
        return body as Record<string, unknown>;
    }

    private extractGeneratedText(responseBody: Record<string, unknown>): string {
        if (this.options.provider === 'anthropic') {
            const content = responseBody.content;
            if (Array.isArray(content)) {
                const text = content
                    .filter(
                        (block): block is { type: 'text'; text: string } =>
                            block !== null
                            && typeof block === 'object'
                            && 'type' in block
                            && block.type === 'text'
                            && 'text' in block
                            && typeof block.text === 'string',
                    )
                    .map((block) => block.text)
                    .join('');
                if (text) {
                    return text;
                }
            }
        } else {
            const choices = responseBody.choices;
            if (Array.isArray(choices) && choices.length > 0) {
                const firstChoice = choices[0];
                if (firstChoice !== null && typeof firstChoice === 'object'
                    && 'message' in firstChoice && firstChoice.message !== null
                    && typeof firstChoice.message === 'object'
                    && 'content' in firstChoice.message
                    && typeof firstChoice.message.content === 'string') {
                    return firstChoice.message.content;
                }
            }
        }

        throw new Error(`LLM provider ${this.options.provider} response did not contain text output.`);
    }

    private parseGeneratedJson<T>(generatedText: string): T {
        const trimmedText = generatedText.trim();
        const fencedJson = trimmedText.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
        const jsonText = fencedJson?.[1] ?? trimmedText;

        try {
            return JSON.parse(jsonText) as T;
        } catch {
            throw new Error(`LLM provider ${this.options.provider} returned invalid JSON output.`);
        }
    }
}
