import { type Page } from '@playwright/test';
import { test, expect } from '../../src/fixtures/page-objects.fixture';
import { LoginPage } from '../../src/pages/LoginPage';
import loginData from '../../src/testdata/login.json';

const invalidLoginMessage = loginData.invalidUsername.expectedMessage;

if (!invalidLoginMessage) {
    throw new Error('Invalid username test data must define an expected error message');
}

async function expectRejectedLogin(
    page: Page,
    loginPage: LoginPage,
    username: string,
    password: string,
): Promise<void> {
    await loginPage.goto();
    await loginPage.login(username, password);
    await expect(page).toHaveTitle(loginData.invalidUsername.expectedTitle);
    await expect(page).toHaveURL(/\/playwright\/ttacart\/$/);
    await expect(page.getByText(invalidLoginMessage, { exact: true })).toBeVisible();
}

async function expectIncompleteLogin(
    page: Page,
    loginPage: LoginPage,
    username: string,
    password: string,
): Promise<void> {
    await loginPage.goto();
    await loginPage.login(username, password);
    await expect(page).toHaveTitle(loginData.invalidUsername.expectedTitle);
    await expect(page).toHaveURL(/\/playwright\/ttacart\/$/);
    await expect(page.getByText(/^Epic sadface:/)).toHaveCount(0);

    for (const [input, value] of [
        [loginPage.usernameInput, username],
        [loginPage.passwordInput, password],
    ] as const) {
        if (value) {
            continue;
        }

        const isRequiredAndEmpty = await input.evaluate(
            (element) => element instanceof HTMLInputElement && element.validity.valueMissing,
        );
        expect(isRequiredAndEmpty).toBe(true);
    }

    await page.keyboard.press('Escape');
}

test.describe('Login E2E shard - authentication flows', () => {
    test('01 - displays the login page', async ({ page, loginPage }) => {
        await loginPage.goto();

        await expect(page).toHaveTitle(loginData.invalidUsername.expectedTitle);
        await expect(page).toHaveURL(/\/playwright\/ttacart\/$/);
    });

    test('02 - displays the username field', async ({ loginPage }) => {
        await loginPage.goto();

        await expect(loginPage.usernameInput).toBeVisible();
    });

    test('03 - displays the password field as masked', async ({ loginPage }) => {
        await loginPage.goto();

        await expect(loginPage.passwordInput).toBeVisible();
        await expect(loginPage.passwordInput).toHaveAttribute('type', 'password');
    });

    test('04 - enables the login button', async ({ loginPage }) => {
        await loginPage.goto();

        await expect(loginPage.loginButton).toBeVisible();
        await expect(loginPage.loginButton).toBeEnabled();
    });

    test('05 - keeps the login page open when both fields are empty', async ({ page, loginPage }) => {
        await expectIncompleteLogin(page, loginPage, '', '');
    });

    test('06 - rejects an unknown username', async ({ page, loginPage }) => {
        await expectRejectedLogin(
            page,
            loginPage,
            loginData.invalidUsername.username,
            loginData.invalidUsername.password,
        );
    });

    test('07 - rejects an incorrect password', async ({ page, loginPage }) => {
        await expectRejectedLogin(
            page,
            loginPage,
            loginData.invalidPassword.username,
            loginData.invalidPassword.password,
        );
    });

    test('08 - rejects an unknown username and password', async ({ page, loginPage }) => {
        await expectRejectedLogin(
            page,
            loginPage,
            loginData.invalidUsername.username,
            loginData.invalidPassword.password,
        );
    });

    test('09 - leaves login open when the password is missing', async ({ page, loginPage }) => {
        await expectIncompleteLogin(page, loginPage, loginData.validUser.username, '');
    });

    test('10 - leaves login open when the username is missing', async ({ page, loginPage }) => {
        await expectIncompleteLogin(page, loginPage, '', loginData.validUser.password);
    });

    test('11 - treats passwords as case-sensitive', async ({ page, loginPage }) => {
        await expectRejectedLogin(
            page,
            loginPage,
            loginData.validUser.username,
            loginData.validUser.password.toUpperCase(),
        );
    });

    test('12 - logs in with valid credentials', async ({ page, loginPage }) => {
        await loginPage.goto();
        await loginPage.login(loginData.validUser.username, loginData.validUser.password);

        await expect(page).toHaveTitle(loginData.validUser.expectedTitle);
        await expect(page).toHaveURL(/\/playwright\/ttacart\/inventory$/);
    });
});
