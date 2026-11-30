import { test, expect } from '@playwright/test';
import { ApiHelper } from '../../../src/utils/APIHelper';
import type {
    AuthRequest,
    AuthResponse,
    Booking,
    CreateBookingResponse,
} from '../../../src/api/restful-booker-types';
import { RESTFUL_BOOKER_ENDPOINTS } from '../../../src/api/restful-booker-endpoints';
import { getRequiredEnv } from '../../../src/utils/env';

interface CrudWorkflowState {
    token: string;
    bookingId: number;
}

interface PatchBookingPayload {
    firstname: string;
    additionalneeds: string;
}

test.describe.serial('Restful Booker CRUD API workflow', () => {
    const workflow: CrudWorkflowState = {
        token: '',
        bookingId: 0,
    };

    const createPayload: Booking = {
        firstname: 'Rahul',
        lastname: 'Jamadar',
        totalprice: 111,
        depositpaid: true,
        bookingdates: {
            checkin: '2018-01-01',
            checkout: '2019-01-01',
        },
        additionalneeds: 'Breakfast',
    };

    test('Step 1 - Create authentication token', async ({ request }) => {
        const api = new ApiHelper(request);
        const credentials: AuthRequest = {
            username: getRequiredEnv('BOOKER_USERNAME'),
            password: getRequiredEnv('BOOKER_PASSWORD'),
        };

        const response = await api.post(
            RESTFUL_BOOKER_ENDPOINTS.auth,
            credentials,
        );

        expect(response.status()).toBe(200);
        const responseBody = await api.parseJsonResponse<AuthResponse>(response);
        expect(responseBody.token).toBeTruthy();
        workflow.token = responseBody.token;
    });

    test('Step 2 - Create booking', async ({ request }) => {
        const api = new ApiHelper(request);
        const response = await api.post(
            RESTFUL_BOOKER_ENDPOINTS.bookings,
            createPayload,
        );

        expect(response.status()).toBe(200);
        const responseBody = await api.parseJsonResponse<CreateBookingResponse>(response);
        expect(responseBody.bookingid).toBeTruthy();
        expect(responseBody.booking).toMatchObject({ ...createPayload });
        workflow.bookingId = responseBody.bookingid;
    });

    test('Step 3 - Read booking', async ({ request }) => {
        const api = new ApiHelper(request);
        const response = await api.get(
            RESTFUL_BOOKER_ENDPOINTS.booking(workflow.bookingId),
        );

        expect(response.status()).toBe(200);
        const responseBody = await api.parseJsonResponse<Booking>(response);
        expect(responseBody).toMatchObject({ ...createPayload });
    });

    test('Step 4 - Update booking with PUT', async ({ request }) => {
        const api = new ApiHelper(request);
        const updatedPayload: Booking = {
            firstname: 'Updated',
            lastname: 'User',
            totalprice: 250,
            depositpaid: false,
            bookingdates: {
                checkin: '2026-11-24',
                checkout: '2026-11-30',
            },
            additionalneeds: 'Dinner',
        };

        const response = await api.put(
            RESTFUL_BOOKER_ENDPOINTS.booking(workflow.bookingId),
            updatedPayload,
            {
                headers: {
                    Cookie: `token=${workflow.token}`,
                },
            },
        );

        expect(response.status()).toBe(200);
        const responseBody = await api.parseJsonResponse<Booking>(response);
        expect(responseBody).toMatchObject({ ...updatedPayload });
    });

    test('Step 5 - Partially update booking with PATCH', async ({ request }) => {
        const api = new ApiHelper(request);
        const patchPayload: PatchBookingPayload = {
            firstname: 'Patched',
            additionalneeds: 'Lunch',
        };

        const response = await api.patch(
            RESTFUL_BOOKER_ENDPOINTS.booking(workflow.bookingId),
            patchPayload,
            {
                headers: {
                    Cookie: `token=${workflow.token}`,
                },
            },
        );

        expect(response.status()).toBe(200);
        const responseBody = await api.parseJsonResponse<Booking>(response);
        expect(responseBody.firstname).toBe(patchPayload.firstname);
        expect(responseBody.additionalneeds).toBe(patchPayload.additionalneeds);
    });

    test('Step 6 - Delete booking', async ({ request }) => {
        const api = new ApiHelper(request);
        const response = await api.delete(
            RESTFUL_BOOKER_ENDPOINTS.booking(workflow.bookingId),
            {
                headers: {
                    Cookie: `token=${workflow.token}`,
                },
            },
        );

        expect(response.status()).toBe(201);
    });

    test('Step 7 - Verify deleted booking is not found', async ({ request }) => {
        const api = new ApiHelper(request);
        const response = await api.get(
            RESTFUL_BOOKER_ENDPOINTS.booking(workflow.bookingId),
        );

        expect(response.status()).toBe(404);
    });
});
