import { test, expect } from '@playwright/test';
import { APIHelper } from '../../../src/utils/APIHelper';
import { getRequiredEnv } from '../../../src/utils/env';
import { RESTFUL_BOOKER_ENDPOINTS } from '../../../src/api/restful-booker-endpoints';
import type {
    AuthRequest,
    AuthResponse,
    Booking,
    CreateBookingResponse,
} from '../../../src/api/restful-booker-types';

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

async function createBooking(api: APIHelper): Promise<number> {
    const response = await api.post<CreateBookingResponse, Booking>(
        RESTFUL_BOOKER_ENDPOINTS.bookings,
        bookingPayload,
    );

    expect(response.status).toBe(200);
    expect(response.body?.bookingid).toBeTruthy();
    return response.body!.bookingid;
}

async function createAuthToken(api: APIHelper): Promise<string> {
    const credentials: AuthRequest = {
        username: getRequiredEnv('BOOKER_USERNAME'),
        password: getRequiredEnv('BOOKER_PASSWORD'),
    };
    const response = await api.post<AuthResponse, AuthRequest>(
        RESTFUL_BOOKER_ENDPOINTS.auth,
        credentials,
    );

    expect(response.status).toBe(200);
    expect(response.body?.token).toBeTruthy();
    return response.body!.token;
}

test.describe('Restful Booker booking API', () => {
    test('TC#6 @p0 - PATCH: Verify that updating part of an existing booking is working.', async ({ request }) => {
        const api = new APIHelper(request);
        let token = '';
        let bookingId = 0;
        const patchPayload = {
            firstname: 'Updated with PATCH',
        };

        await test.step('Step 1 - Create auth token', async () => {
            token = await createAuthToken(api);
        });

        await test.step('Step 2 - Create booking to partially update', async () => {
            bookingId = await createBooking(api);
        });

        await test.step('Step 3 - Partially update booking with PATCH', async () => {
            const response = await api.patch<Booking, typeof patchPayload>(
                RESTFUL_BOOKER_ENDPOINTS.booking(bookingId),
                patchPayload,
                {
                    headers: {
                        Cookie: `token=${token}`,
                    },
                },
            );

            expect(response.status).toBe(200);
            expect(response.body?.firstname).toBe(patchPayload.firstname);
            expect(response.body?.lastname).toBe(bookingPayload.lastname);
            expect(response.body?.totalprice).toBe(bookingPayload.totalprice);
            expect(response.body?.bookingdates).toEqual(bookingPayload.bookingdates);
        });
    });

    test('TC#10 @p1 - PATCH: Verify that an update without authentication is rejected.', async ({ request }) => {
        const api = new APIHelper(request);
        let bookingId = 0;

        await test.step('Step 1 - Create booking for the negative scenario', async () => {
            bookingId = await createBooking(api);
        });

        await test.step('Step 2 - Attempt PATCH without authentication', async () => {
            const response = await api.patch<unknown, { firstname: string }>(
                RESTFUL_BOOKER_ENDPOINTS.booking(bookingId),
                { firstname: 'Unauthorized update' },
            );
            expect(response.status).toBe(403);
        });
    });

    test('TC#11 @p1 - PATCH: Verify that an update with an invalid token is rejected.', async ({ request }) => {
        const api = new APIHelper(request);
        let bookingId = 0;

        await test.step('Step 1 - Create booking for the negative scenario', async () => {
            bookingId = await createBooking(api);
        });

        await test.step('Step 2 - Attempt PATCH with an invalid token', async () => {
            const response = await api.patch<unknown, { firstname: string }>(
                RESTFUL_BOOKER_ENDPOINTS.booking(bookingId),
                { firstname: 'Unauthorized update' },
                {
                    headers: {
                        Cookie: 'token=invalid-token',
                    },
                },
            );
            expect(response.status).toBe(403);
        });
    });
});
