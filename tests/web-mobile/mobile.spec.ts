import { test, expect } from '../../src/fixtures/step-screenshot.fixture';
import loginData from '../../src/testdata/login.json';
import { LoginPage } from '../../src/pages/LoginPage';
import { InventoryPage } from '../../src/pages/InventoryPage';
import { CartPage } from '../../src/pages/CartPage';
import { ttaCartUrl } from '../../src/pages/TTACartRoutes';

const { username, password } = loginData.validUser;

test.describe('TTACart mobile workflows', () => {
    test('keeps inventory controls usable across mobile orientations', async ({ page, step }) => {
        const loginPage = new LoginPage(page);
        const inventoryPage = new InventoryPage(page);

        await step('Login at the portrait mobile viewport', async () => {
            await page.setViewportSize({ width: 390, height: 844 });
            await loginPage.goto();
            await loginPage.login(username, password);
            await expect(inventoryPage.inventoryTitle).toBeVisible();
            await expect(inventoryPage.cartLink).toBeVisible();
        });

        await step('Verify portrait controls fit the viewport', async () => {
            const viewport = page.viewportSize();
            const titleBox = await inventoryPage.inventoryTitle.boundingBox();
            const cartBox = await inventoryPage.cartLink.boundingBox();
            expect(viewport).not.toBeNull();
            expect(titleBox).not.toBeNull();
            expect(cartBox).not.toBeNull();
            expect(titleBox!.x + titleBox!.width).toBeLessThanOrEqual(viewport!.width);
            expect(cartBox!.x + cartBox!.width).toBeLessThanOrEqual(viewport!.width);
        });

        await step('Rotate to landscape and verify layout remains usable', async () => {
            await page.setViewportSize({ width: 844, height: 390 });
            await expect(inventoryPage.inventoryTitle).toBeVisible();
            await expect(inventoryPage.cartLink).toBeVisible();
        });

        await step('Verify landscape controls fit the viewport', async () => {
            const viewport = page.viewportSize();
            const titleBox = await inventoryPage.inventoryTitle.boundingBox();
            const cartBox = await inventoryPage.cartLink.boundingBox();
            expect(viewport).not.toBeNull();
            expect(titleBox).not.toBeNull();
            expect(cartBox).not.toBeNull();
            expect(titleBox!.x + titleBox!.width).toBeLessThanOrEqual(viewport!.width);
            expect(cartBox!.x + cartBox!.width).toBeLessThanOrEqual(viewport!.width);
        });
    });

    test('logs in and adds a product to the cart', async ({ page, step }) => {
        const loginPage = new LoginPage(page);
        const inventoryPage = new InventoryPage(page);
        const cartPage = new CartPage(page);

        await step('Open the TTACart login page', async () => {
            await loginPage.goto();
            await expect(page).toHaveTitle('TTACart - Login');
        });

        await step('Submit valid mobile credentials', async () => {
            await loginPage.login(username, password);
            await expect(page).toHaveURL(ttaCartUrl('inventory'));
            await expect(inventoryPage.inventoryTitle).toHaveText('Products');
        });

        await step('Add a product and open the cart', async () => {
            await inventoryPage.tapToAddToCart('tta-bike-light');
            await inventoryPage.tapOpenCart();
            await expect(page).toHaveURL(ttaCartUrl('cart'));
            await expect(cartPage.cartTitle).toHaveText('Your Cart');
        });

        await step('Verify the mobile cart contents', async () => {
            expect(await cartPage.getItemNames()).toEqual(['TTA Bike Light']);
            expect(await cartPage.getItemPrices()).toEqual(['$9.99']);
            expect(await cartPage.getItemQuantities()).toEqual(['1']);
            await expect(cartPage.cartBadge).toHaveText('1');
        });
    });

    test('removes the only mobile cart item', async ({ page, step }) => {
        const loginPage = new LoginPage(page);
        const inventoryPage = new InventoryPage(page);
        const cartPage = new CartPage(page);

        await step('Login and add a product', async () => {
            await loginPage.goto();
            await loginPage.login(username, password);
            await inventoryPage.tapToAddToCart('tta-bike-light');
            await inventoryPage.tapOpenCart();
        });

        await step('Remove the product from the cart', async () => {
            await cartPage.tapRemoveItem('tta-bike-light');
        });

        await step('Verify the mobile cart is empty', async () => {
            await expect(cartPage.emptyMessage).toHaveText('Your cart is empty.');
            await expect(cartPage.cartRows).toHaveCount(0);
            await expect(cartPage.cartBadge).toHaveCount(0);
        });
    });

    test('redirects unauthenticated mobile visitors', async ({ page, step }) => {
        const cartPage = new CartPage(page);

        await step('Open the cart directly', async () => {
            await cartPage.goto();
        });

        await step('Verify the login redirect', async () => {
            await expect(page).toHaveURL(ttaCartUrl('login'));
            await expect(page).toHaveTitle('TTACart - Login');
        });
    });
});
