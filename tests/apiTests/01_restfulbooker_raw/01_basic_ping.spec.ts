import { test, expect } from '../../../src/fixtures/api.fixture';
import { RESTFUL_BOOKER_ENDPOINTS } from '../../../src/api/restful-booker-endpoints';

test.describe('Restful Booker booking API', () => {
    test('TC#1 @p0 - GET: Verify the ping endpoint is working.', async ({ api }) => {
        await test.step('Step 1 - Send GET /ping request', async () => {
            const response = await api.get(RESTFUL_BOOKER_ENDPOINTS.ping);
            expect(response.status()).toBe(201);
        });
    });

    test('TC#12 @p1 - GET: Verify that a missing booking returns not found.', async ({ api }) => {
        const bookingId = 999999999;

        await test.step('Step 1 - Request a booking that does not exist', async () => {
            const response = await api.get(RESTFUL_BOOKER_ENDPOINTS.booking(bookingId));
            expect(response.status()).toBe(404);
        });
    });
});
