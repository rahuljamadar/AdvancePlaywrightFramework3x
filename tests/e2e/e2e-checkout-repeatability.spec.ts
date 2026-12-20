import { expect, test } from '../../src/fixtures/page-objects.fixture';
import loginData from '../../src/testdata/login.json';

test.describe('Checkout repeatability', () => {
    test.beforeEach(async ({ loginPage }) => {
        await loginPage.goto();
        await loginPage.login(loginData.validUser.username, loginData.validUser.password);
    });

    test('completes checkout for a single item', async ({
        page,
        inventoryPage,
        cartPage,
        checkoutStepOnePage,
        checkoutStepTwoPage,
        checkoutCompletePage,
    }) => {
        await inventoryPage.addToCart('tta-bike-light');
        await inventoryPage.openCart();
        await cartPage.proceedToCheckout();

        await checkoutStepOnePage.fillInformation('Repeat', 'Tester', '560001');
        await checkoutStepOnePage.continueToOverview();
        await expect(page).toHaveURL(ttaCartUrl('checkoutStepTwo'));
        await expect(checkoutStepTwoPage.subtotal).toHaveText('Item total: $9.99');
        await expect(checkoutStepTwoPage.tax).toHaveText('Tax: $0.80');
        await expect(checkoutStepTwoPage.total).toHaveText('Total: $10.79');

        await checkoutStepTwoPage.finish();
        await expect(page).toHaveURL(ttaCartUrl('checkoutComplete'));
        await expect(checkoutCompletePage.completeHeader).toHaveText('Thank you for your order!');
    });

    test('preserves cart contents when checkout information is canceled', async ({
        page,
        inventoryPage,
        cartPage,
        checkoutStepOnePage,
    }) => {
        await inventoryPage.addToCart('tta-bike-light');
        await inventoryPage.openCart();
        await cartPage.proceedToCheckout();
        await expect(page).toHaveURL(ttaCartUrl('checkoutStepOne'));

        await checkoutStepOnePage.cancel();

        await expect(page).toHaveURL(ttaCartUrl('cart'));
        await expect.poll(() => cartPage.getItemNames()).toEqual(['TTA Bike Light']);
        await expect(inventoryPage.cartBadge).toHaveText('1');
    });
});
import { ttaCartUrl } from '../../src/pages/TTACartRoutes';
