import { test, expect } from '../../../src/fixtures/api.fixture';
import { RESTFUL_BOOKER_ENDPOINTS } from '../../../src/api/restful-booker-endpoints';
import type {
    AuthRequest,
    AuthResponse,
    Booking,
    CreateBookingResponse,
} from '../../../src/api/restful-booker-types';
import { createBookingPayload, createBookingPatchPayload } from '../../../src/utils/DataGenerator';
import { getRequiredEnv } from '../../../src/utils/env';

test.describe('Restful Booker booking API end-to-end', () => {
    test('completes the booking API lifecycle', async ({ api }) => {
        await test.step('GET /ping', async () => {
            const response = await api.get(RESTFUL_BOOKER_ENDPOINTS.ping);
            expect(response.status()).toBe(201);
        });

        const token = await test.step('POST /auth creates a token', async () => {
            const credentials: AuthRequest = {
                username: getRequiredEnv('BOOKER_USERNAME'),
                password: getRequiredEnv('BOOKER_PASSWORD'),
            };
            const response = await api.post(RESTFUL_BOOKER_ENDPOINTS.auth, credentials);
            expect(response.status()).toBe(200);
            const { token: authToken } = await api.parseJsonResponse<AuthResponse>(response);
            expect(authToken).toBeTruthy();
            return authToken;
        });

        const authHeaders = { Cookie: `token=${token}` };
        const bookingPayload = await createBookingPayload();
        const bookingId = await test.step('POST /booking creates a booking', async () => {
            const response = await api.post(
                RESTFUL_BOOKER_ENDPOINTS.bookings,
                bookingPayload,
            );
            expect(response.status()).toBe(200);
            const bookingResponse = await api.parseJsonResponse<CreateBookingResponse>(response);
            expect(bookingResponse.bookingid).toBeTruthy();
            expect(bookingResponse.booking).toMatchObject({ ...bookingPayload });
            return bookingResponse.bookingid;
        });

        await test.step('GET /booking lists the created booking', async () => {
            const response = await api.get(RESTFUL_BOOKER_ENDPOINTS.bookings, {
                params: {
                    firstname: bookingPayload.firstname,
                    lastname: bookingPayload.lastname,
                },
            });
            expect(response.status()).toBe(200);
            const bookingIds = await api.parseJsonResponse<Array<{ bookingid: number }>>(response);
            expect(bookingIds.some(({ bookingid }) => bookingid === bookingId)).toBe(true);
        });

        const bookingEndpoint = RESTFUL_BOOKER_ENDPOINTS.booking(bookingId);
        await test.step('GET /booking/{id} reads the booking', async () => {
            const response = await api.get(bookingEndpoint);
            expect(response.status()).toBe(200);
            expect(await api.parseJsonResponse<Booking>(response))
                .toMatchObject({ ...bookingPayload });
        });

        const updatedPayload = await createBookingPayload();
        await test.step('PUT /booking/{id} replaces the booking', async () => {
            const response = await api.put(bookingEndpoint, updatedPayload, {
                headers: authHeaders,
            });
            expect(response.status()).toBe(200);
            expect(await api.parseJsonResponse<Booking>(response))
                .toMatchObject({ ...updatedPayload });
        });

        const patchPayload = await createBookingPatchPayload();
        await test.step('PATCH /booking/{id} partially updates the booking', async () => {
            const response = await api.patch(bookingEndpoint, patchPayload, {
                headers: authHeaders,
            });
            expect(response.status()).toBe(200);
            expect(await api.parseJsonResponse<Booking>(response)).toMatchObject({
                ...updatedPayload,
                ...patchPayload,
            });
        });

        await test.step('DELETE /booking/{id} removes the booking', async () => {
            const response = await api.delete(bookingEndpoint, { headers: authHeaders });
            expect(response.status()).toBe(201);
        });

        await test.step('GET /booking/{id} confirms deletion', async () => {
            const response = await api.get(bookingEndpoint);
            expect(response.status()).toBe(404);
        });
    });
});
