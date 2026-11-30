import { test, expect } from '@playwright/test';
import { ApiHelper } from '../../../src/utils/APIHelper';
import { RESTFUL_BOOKER_ENDPOINTS } from '../../../src/api/restful-booker-endpoints';

test.describe('Restful Booker booking API', () => {
    test('TC#1 @p0 - GET: Verify the ping endpoint is working.', async ({ request }) => {
        const api = new ApiHelper(request);

        await test.step('Step 1 - Send GET /ping request', async () => {
            const response = await api.get(RESTFUL_BOOKER_ENDPOINTS.ping);
            expect(response.status()).toBe(201);
        });
    });

    test('TC#12 @p1 - GET: Verify that a missing booking returns not found.', async ({ request }) => {
        const api = new ApiHelper(request);
        const bookingId = 999999999;

        await test.step('Step 1 - Request a booking that does not exist', async () => {
            const response = await api.get(RESTFUL_BOOKER_ENDPOINTS.booking(bookingId));
            expect(response.status()).toBe(404);
        });
    });
});
