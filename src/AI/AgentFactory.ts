import Ajv, { type JSONSchemaType } from 'ajv';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { LLMGateway } from './LLMGateway';

export interface AgentDefinition<T> {
    name: string;
    prompt: string;
    system: string;
    temperature: number;
    schema: JSONSchemaType<T>;
}

const ajv = new Ajv({ allErrors: true });

export function createAgent<T>(
    definition: AgentDefinition<T>,
): { run(input?: Record<string, string>, gateway?: LLMGateway): Promise<T> } {
    if (!definition.name.trim() || !definition.prompt.trim() || !definition.system.trim()) {
        throw new Error('An agent must define a name, prompt, and system instruction.');
    }
    if (!Number.isFinite(definition.temperature) || definition.temperature < 0 || definition.temperature > 2) {
        throw new RangeError('Agent temperature must be between 0 and 2.');
    }

    const validate = ajv.compile(definition.schema);

    return {
        async run(input = {}, gateway = LLMGateway.fromEnv()): Promise<T> {
            const promptPath = path.resolve(__dirname, 'prompts', definition.prompt);
            const promptTemplate = await readFile(promptPath, 'utf8');
            const context = Object.entries(input)
                .map(([key, value]) => `${key}:\n${value}`)
                .join('\n\n');
            const fullPrompt = context
                ? `${promptTemplate}\n\n${context}`
                : promptTemplate;
            const output = await gateway.generateJson<unknown>(fullPrompt, {
                systemPrompt: definition.system,
                temperature: definition.temperature,
            });

            if (!validate(output)) {
                const details = ajv.errorsText(validate.errors);
                throw new Error(`${definition.name} output did not match its schema: ${details}`);
            }

            return output;
        },
    };
}
