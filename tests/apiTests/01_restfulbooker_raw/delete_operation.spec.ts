import { test, expect, type APIRequestContext } from '@playwright/test';
import { ApiHelper } from '../../../src/utils/APIHelper';
import type {
    AuthRequest,
    AuthResponse,
    Booking,
    CreateBookingResponse,
} from '../../../src/api/restful-booker-types';
import { RESTFUL_BOOKER_ENDPOINTS } from '../../../src/api/restful-booker-endpoints';
import { getRequiredEnv } from '../../../src/utils/env';

const bookingPayload: Booking = {
    firstname: 'Pramod',
    lastname: 'Dutta',
    totalprice: 111,
    depositpaid: true,
    bookingdates: {
        checkin: '2018-01-01',
        checkout: '2019-01-01',
    },
    additionalneeds: 'Breakfast',
};

async function createBooking(request: APIRequestContext): Promise<number> {
    const api = new ApiHelper(request);
    const response = await api.post(
        RESTFUL_BOOKER_ENDPOINTS.bookings,
        bookingPayload,
    );

    expect(response.status()).toBe(200);
    const responseBody = await api.parseJsonResponse<CreateBookingResponse>(response);
    expect(responseBody.bookingid).toBeTruthy();
    return responseBody.bookingid;
}

test.describe('Restful Booker booking API', () => {
    test('TC#7 @p0 - DELETE: Verify that an existing booking can be deleted.', async ({ request }) => {
        const api = new ApiHelper(request);
        let token = '';
        let bookingId = 0;

        await test.step('Step 1 - Create auth token', async () => {
            const credentials: AuthRequest = {
                username: getRequiredEnv('BOOKER_USERNAME'),
                password: getRequiredEnv('BOOKER_PASSWORD'),
            };
            const response = await api.post(
                RESTFUL_BOOKER_ENDPOINTS.auth,
                credentials,
            );

            expect(response.status()).toBe(200);
            token = (await api.parseJsonResponse<AuthResponse>(response)).token;
            expect(token).toBeTruthy();
        });

        await test.step('Step 2 - Create booking to delete', async () => {
            const response = await api.post(
                RESTFUL_BOOKER_ENDPOINTS.bookings,
                bookingPayload,
            );

            expect(response.status()).toBe(200);
            bookingId = (await api.parseJsonResponse<CreateBookingResponse>(response)).bookingid;
            expect(bookingId).toBeTruthy();
        });

        await test.step('Step 3 - Delete booking', async () => {
            const response = await api.delete(RESTFUL_BOOKER_ENDPOINTS.booking(bookingId), {
                headers: {
                    Cookie: `token=${token}`,
                },
            });

            expect(response.status()).toBe(201);
        });

        await test.step('Step 4 - Verify booking no longer exists', async () => {
            const response = await api.get(RESTFUL_BOOKER_ENDPOINTS.booking(bookingId));

            expect(response.status()).toBe(404);
        });
    });

    test('TC#14 @p1 - DELETE: Verify that deletion without authentication is rejected.', async ({ request }) => {
        const api = new ApiHelper(request);
        let bookingId = 0;

        await test.step('Step 1 - Create booking for the negative scenario', async () => {
            bookingId = await createBooking(request);
        });

        await test.step('Step 2 - Attempt DELETE without authentication', async () => {
            const response = await api.delete(RESTFUL_BOOKER_ENDPOINTS.booking(bookingId));

            expect(response.status()).toBe(403);
        });
    });

    test('TC#15 @p1 - DELETE: Verify that deletion with an invalid token is rejected.', async ({ request }) => {
        const api = new ApiHelper(request);
        let bookingId = 0;

        await test.step('Step 1 - Create booking for the negative scenario', async () => {
            bookingId = await createBooking(request);
        });

        await test.step('Step 2 - Attempt DELETE with an invalid token', async () => {
            const response = await api.delete(RESTFUL_BOOKER_ENDPOINTS.booking(bookingId), {
                headers: {
                    Cookie: 'token=invalid-token',
                },
            });

            expect(response.status()).toBe(403);
        });
    });
});
