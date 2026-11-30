import { test, expect } from '@playwright/test';
import { APIHelper } from '../../../src/utils/APIHelper';
import { RESTFUL_BOOKER_ENDPOINTS } from '../../../src/api/restful-booker-endpoints';
import type { Booking, CreateBookingResponse } from '../../../src/api/restful-booker-types';

test.describe('Restful Booker booking API', () => {
    test('TC#2 @p0 - POST: Verify that creating a booking is working.', async ({ request }) => {
        const api = new APIHelper(request);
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
            const response = await api.post<CreateBookingResponse, Booking>(
                RESTFUL_BOOKER_ENDPOINTS.bookings,
                payload,
            );
            expect(response.status).toBe(200);
            expect(response.body?.bookingid).toBeTruthy();
            expect(response.body?.booking).toMatchObject({ ...payload });
        });
    });

    test('TC#13 @p1 - POST: Verify that malformed JSON is rejected.', async ({ request }) => {
        const api = new APIHelper(request);
        const malformedPayload = '{ invalid json';

        await test.step('Step 1 - Send malformed JSON to POST /booking', async () => {
            const response = await api.post<unknown, string>(
                RESTFUL_BOOKER_ENDPOINTS.bookings,
                malformedPayload,
            );
            expect(response.status).toBe(400);
        });
    });
});