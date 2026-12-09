import { expect, test } from '@playwright/test';
import { LLMGateway } from '../../src/AI/LLMGateway';
import { checkoutCustomer } from '../../src/utils/DataGenerator';

test('generates validated checkout customer data using the external prompt', async () => {
    let requestBody = '';
    const gateway = new LLMGateway({
        provider: 'deepseek',
        model: 'test-model',
        apiKey: 'test-key',
        fetch: async (_input, init) => {
            requestBody = String(init?.body);
            return new Response(
                JSON.stringify({
                    choices: [{
                        message: {
                            content: '{"firstName":"  Riley ","lastName":"Morgan","postalCode":"560001"}',
                        },
                    }],
                }),
                { status: 200 },
            );
        },
    });

    const customer = await checkoutCustomer(gateway);

    expect(customer).toEqual({
        firstName: 'Riley',
        lastName: 'Morgan',
        postalCode: '560001',
    });
    expect(requestBody).toContain('fictional checkout contact details');
    expect(requestBody).toContain('postalCode');
});

test('rejects invalid generated checkout customer data', async () => {
    const gateway = new LLMGateway({
        provider: 'deepseek',
        model: 'test-model',
        apiKey: 'test-key',
        fetch: async () => new Response(
            JSON.stringify({
                choices: [{
                    message: {
                        content: '{"firstName":"Riley","lastName":"Morgan","postalCode":"unknown"}',
                    },
                }],
            }),
            { status: 200 },
        ),
    });

    await expect(checkoutCustomer(gateway)).rejects.toThrow(
        'must include firstName, lastName, and a 5-10 digit postalCode',
    );
});
