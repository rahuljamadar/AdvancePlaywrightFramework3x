import { test as base } from './step-screenshot.fixture';
import type { LLMGateway } from '../AI/LLMGateway';
import {
    analyzeLocatorFailure,
    capturePageSnapshot,
    isLocatorFailure,
    type SelfHealReport,
} from '../AI/agents/selfHealAgent';
import { CartPage } from '../pages/CartPage';
import { CheckoutCompletePage } from '../pages/CheckoutCompletePage';
import { CheckoutStepOnePage } from '../pages/CheckoutStepOnePage';
import { CheckoutStepTwoPage } from '../pages/CheckoutStepTwoPage';
import { InventoryPage } from '../pages/InventoryPage';
import { ItemDetailPage } from '../pages/ItemDetailPage';
import { LoginPage } from '../pages/LoginPage';

type PageFixtures = {
    loginPage: LoginPage;
    inventoryPage: InventoryPage;
    itemDetailPage: ItemDetailPage;
    cartPage: CartPage;
    checkoutStepOnePage: CheckoutStepOnePage;
    checkoutStepTwoPage: CheckoutStepTwoPage;
    checkoutCompletePage: CheckoutCompletePage;
    selfHealGateway: LLMGateway | undefined;
};

type SelfHealFixtures = {
    selfHealOnFailure: void;
};

function getFailedSelector(message: string): string {
    const locator = message.match(/(?:^|\n)\s*Locator:\s*([^\r\n]+)/i)?.[1];
    if (locator) {
        return locator.trim();
    }
    return message.match(/\b(?:getByTestId|getByRole|getByText|locator)\s*\([^\r\n]+/i)?.[0]
        ?? 'Unknown locator';
}

function getLocatorIntent(message: string): string {
    const action = message.match(/\b(toHaveText|toHaveValue|toBeVisible|toHaveCount|toContainText|click|fill|check|selectOption|waitFor)\b/i)?.[1];
    return action
        ? `Restore the element needed by ${action}.`
        : 'Restore the element targeted by the failed locator.';
}

function failureReport(failedSelector: string, intent: string, unavailableReason: string): SelfHealReport {
    return { failedSelector, intent, verified: [], rejected: [], unavailableReason };
}

export const test = base.extend<PageFixtures & SelfHealFixtures>({
    selfHealGateway: async ({}, use) => {
        await use(undefined);
    },
    selfHealOnFailure: [async ({ page, selfHealGateway }, use, testInfo) => {
        await use();

        const failure = testInfo.errors.find(isLocatorFailure);
        if (!failure) {
            return;
        }

        const errorMessage = failure.message ?? failure.stack ?? 'Locator failure without error details.';
        const failedSelector = getFailedSelector(errorMessage);
        const intent = getLocatorIntent(errorMessage);
        let report: SelfHealReport;

        try {
            const screenshot = await page.screenshot({ animations: 'disabled' });
            await testInfo.attach('self-heal-page', {
                body: screenshot,
                contentType: 'image/png',
            });
        } catch (error) {
            console.warn(`Self-heal page screenshot unavailable: ${error instanceof Error ? error.message : String(error)}`);
        }

        try {
            const pageSnapshot = await capturePageSnapshot(page);
            report = await analyzeLocatorFailure({
                failedSelector,
                intent,
                error: errorMessage,
                pageSnapshot,
            }, page, selfHealGateway);
        } catch (error) {
            const reason = error instanceof Error ? error.message : String(error);
            console.warn(`Self-heal agent unavailable: ${reason}`);
            report = failureReport(failedSelector, intent, reason);
        }

        await testInfo.attach('self-heal', {
            body: JSON.stringify(report),
            contentType: 'application/json',
        });
    }, { auto: true }],
    loginPage: async ({ page }, use) => {
        await use(new LoginPage(page));
    },
    inventoryPage: async ({ page }, use) => {
        await use(new InventoryPage(page));
    },
    itemDetailPage: async ({ page }, use) => {
        await use(new ItemDetailPage(page));
    },
    cartPage: async ({ page }, use) => {
        await use(new CartPage(page));
    },
    checkoutStepOnePage: async ({ page }, use) => {
        await use(new CheckoutStepOnePage(page));
    },
    checkoutStepTwoPage: async ({ page }, use) => {
        await use(new CheckoutStepTwoPage(page));
    },
    checkoutCompletePage: async ({ page }, use) => {
        await use(new CheckoutCompletePage(page));
    },
});

export { expect } from './step-screenshot.fixture';
