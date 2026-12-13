import { expect, test as base } from '../../src/fixtures/page-objects.fixture';
import { LLMGateway } from '../../src/AI/LLMGateway';
import loginData from '../../src/testdata/login.json';

const test = base.extend<{ selfHealGateway: LLMGateway | undefined }>({
    selfHealGateway: async ({}, use) => {
        const gateway = new LLMGateway({
            provider: 'openai',
            model: 'self-heal-test',
            apiKey: 'not-used',
            fetch: async () => new Response(
                JSON.stringify({
                    choices: [{
                        message: {
                            content: JSON.stringify({
                                suggestions: [{
                                    selector: '[data-test="total-label"]',
                                    strategy: 'data-test',
                                    reasoning: 'The checkout total is exposed by the total-label data-test attribute.',
                                }],
                            }),
                        },
                    }],
                }),
                { status: 200 },
            ),
        });
        await use(gateway);
    },
});

test('suggests a verified checkout locator after a locator failure', async ({
    page,
    loginPage,
    inventoryPage,
    cartPage,
    checkoutStepOnePage,
}) => {
    test.fail(true, 'This deliberate missing locator exercises the self-heal report attachment.');

    await loginPage.goto();
    await loginPage.login(loginData.validUser.username, loginData.validUser.password);
    await inventoryPage.addToCart('tta-bike-light');
    await inventoryPage.openCart();
    await cartPage.proceedToCheckout();
    await checkoutStepOnePage.fillInformation('TTA', 'Self Heal', '560001');
    await checkoutStepOnePage.continueToOverview();

    await expect(page.getByTestId('checkout-total')).toHaveText('Total: $10.79', { timeout: 1000 });
});
