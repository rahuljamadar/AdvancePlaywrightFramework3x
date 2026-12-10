import type { JSONSchemaType } from 'ajv';
import { createAgent } from '../AgentFactory';

export interface CheckoutCustomer {
    firstName: string;
    lastName: string;
    postalCode: string;
}

export const dataGenerationAgent = createAgent<CheckoutCustomer>({
    name: 'checkout-data',
    prompt: 'checkout-customer.md',
    system: 'You generate fictional, schema-valid checkout test data.',
    temperature: 0,
    schema: {
        type: 'object',
        properties: {
            firstName: { type: 'string', pattern: '\\S' },
            lastName: { type: 'string', pattern: '\\S' },
            postalCode: { type: 'string', pattern: '^\\d{5,10}$' },
        },
        required: ['firstName', 'lastName', 'postalCode'],
        additionalProperties: false,
    } satisfies JSONSchemaType<CheckoutCustomer>,
});
