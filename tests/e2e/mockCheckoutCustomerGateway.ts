import { LLMGateway } from '../../src/AI/LLMGateway';

const checkoutCustomer = {
    firstName: 'TTA',
    lastName: 'Checkout Test',
    postalCode: '560001',
};

export function mockCheckoutCustomerGateway(): LLMGateway {
    return new LLMGateway({
        provider: 'openai',
        model: 'checkout-test',
        apiKey: 'not-used',
        fetch: async () => new Response(
            JSON.stringify({
                choices: [{
                    message: { content: JSON.stringify(checkoutCustomer) },
                }],
            }),
            { status: 200 },
        ),
    });
}
