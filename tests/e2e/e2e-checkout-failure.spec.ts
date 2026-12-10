import { expect, test } from '../../src/fixtures/page-objects.fixture';
import loginData from '../../src/testdata/login.json';
import { LLMGateway } from '../../src/AI/LLMGateway';
import { checkoutCustomer } from '../../src/utils/DataGenerator';

test('uses mocked AI data and deliberately fails checkout total for the report demo', async ({
    loginPage,
    inventoryPage,
    cartPage,
    checkoutStepOnePage,
    checkoutStepTwoPage,
}, testInfo) => {
    await loginPage.goto();
    await loginPage.login(loginData.validUser.username, loginData.validUser.password);

    await inventoryPage.addToCart('tta-bike-light');
    await inventoryPage.openCart();
    await cartPage.proceedToCheckout();

    const gateway = new LLMGateway({
        provider: 'openai',
        model: 'report-demo',
        apiKey: 'not-used',
        fetch: async () => new Response(
            JSON.stringify({
                choices: [{
                    message: {
                        content: '{"firstName":"TTA","lastName":"Reporter Demo","postalCode":"560001"}',
                    },
                }],
            }),
            { status: 200 },
        ),
    });
    const customer = await checkoutCustomer(gateway, testInfo);
    await checkoutStepOnePage.fillInformation(
        customer.firstName,
        customer.lastName,
        customer.postalCode,
    );
    await checkoutStepOnePage.continueToOverview();
    await expect(checkoutStepTwoPage.title).toHaveText('Checkout: Overview');

    await expect(checkoutStepTwoPage.total).toHaveText('Total: $999.99');
});
