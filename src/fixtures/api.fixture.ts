import { test as base, expect } from '@playwright/test';
import { ApiHelper } from '../utils/APIHelper';

type ApiFixtures = {
    api: ApiHelper;
};

export const test = base.extend<ApiFixtures>({
    api: async ({ request }, use) => {
        await use(new ApiHelper(request));
    },
});

export { expect };
