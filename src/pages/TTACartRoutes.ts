export const TTA_CART_BASE_URL = 'https://app.thetestingacademy.com/playwright/ttacart';

export type TTACartRoute =
    | 'login'
    | 'inventory'
    | 'itemDetail'
    | 'cart'
    | 'checkoutStepOne'
    | 'checkoutStepTwo'
    | 'checkoutComplete';

const routePaths: Record<TTACartRoute, string> = {
    login: '/',
    inventory: '/inventory',
    itemDetail: '/inventory',
    cart: '/cart',
    checkoutStepOne: '/checkout-step-one',
    checkoutStepTwo: '/checkout-step-two',
    checkoutComplete: '/checkout-complete',
};

export function ttaCartUrl(route: TTACartRoute, id?: string): string {
    const path = route === 'itemDetail'
        ? `/inventory-item?id=${encodeURIComponent(id ?? '')}`
        : routePaths[route];
    return `${TTA_CART_BASE_URL}${path}`;
}
