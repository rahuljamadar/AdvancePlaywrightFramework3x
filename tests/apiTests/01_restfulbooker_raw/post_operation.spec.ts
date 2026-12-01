import { test, expect } from '../../../src/fixtures/api.fixture';
import { RESTFUL_BOOKER_ENDPOINTS } from '../../../src/api/restful-booker-endpoints';
import type { Booking, CreateBookingResponse } from '../../../src/api/restful-booker-types';

test.describe('Restful Booker booking API', () => {
    test('TC#2 @p0 - POST: Verify that creating a booking is working.', async ({ api }) => {
        const payload: Booking = {
            firstname: 'Jim',
            lastname: 'Brown',
            totalprice: 111,
            depositpaid: true,
            bookingdates: {
                checkin: '2018-01-01',
                checkout: '2019-01-01',
            },
            additionalneeds: 'Breakfast',
        };

        await test.step('Step 1 - Create booking with POST /booking', async () => {
            const response = await api.post(
                RESTFUL_BOOKER_ENDPOINTS.bookings,
                payload,
            );
            expect(response.status()).toBe(200);
            const responseBody = await api.parseJsonResponse<CreateBookingResponse>(response);
            expect(responseBody.bookingid).toBeTruthy();
            expect(responseBody.booking).toMatchObject({ ...payload });
        });
    });

    test('TC#13 @p1 - POST: Verify that malformed JSON is rejected.', async ({ api }) => {
        const malformedPayload = '{ invalid json';

        await test.step('Step 1 - Send malformed JSON to POST /booking', async () => {
            const response = await api.post(
                RESTFUL_BOOKER_ENDPOINTS.bookings,
                malformedPayload,
            );
            expect(response.status()).toBe(400);
        });
    });
});