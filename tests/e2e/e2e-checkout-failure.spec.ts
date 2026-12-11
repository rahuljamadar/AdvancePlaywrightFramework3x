import { expect, test } from '../../src/fixtures/page-objects.fixture';
import loginData from '../../src/testdata/login.json';
import { checkoutCustomer } from '../../src/utils/DataGenerator';
import { mockCheckoutCustomerGateway } from './mockCheckoutCustomerGateway';

test('uses mocked AI data and deliberately fails checkout total for the report demo', async ({
    loginPage,
    inventoryPage,
    cartPage,
    checkoutStepOnePage,
    checkoutStepTwoPage,
}, testInfo) => {
    test.fail(true, 'Deliberate checkout mismatch demonstrates the AI Verdict report tab');

    await loginPage.goto();
    await loginPage.login(loginData.validUser.username, loginData.validUser.password);

    await inventoryPage.addToCart('tta-bike-light');
    await inventoryPage.openCart();
    await cartPage.proceedToCheckout();

    const customer = await checkoutCustomer(mockCheckoutCustomerGateway(), testInfo);
    await checkoutStepOnePage.fillInformation(
        customer.firstName,
        customer.lastName,
        customer.postalCode,
    );
    await checkoutStepOnePage.continueToOverview();
    await expect(checkoutStepTwoPage.title).toHaveText('Checkout: Overview');

    await expect(checkoutStepTwoPage.total).toHaveText('Total: $999.99');
});
