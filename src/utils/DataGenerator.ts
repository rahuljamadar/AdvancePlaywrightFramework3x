import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Booking } from '../api/restful-booker-types';
import { LLMGateway } from '../AI/LLMGateway';

export interface CheckoutCustomer {
    firstName: string;
    lastName: string;
    postalCode: string;
}

export async function checkoutCustomer(
    gateway: LLMGateway = LLMGateway.fromEnv(),
): Promise<CheckoutCustomer> {
    const promptPath = path.resolve(__dirname, '../AI/prompts/checkout-customer.md');
    const prompt = await readFile(promptPath, 'utf8');
    const customer = await gateway.generateJson<unknown>(prompt);

    if (
        customer === null
        || typeof customer !== 'object'
        || !('firstName' in customer)
        || typeof customer.firstName !== 'string'
        || !customer.firstName.trim()
        || !('lastName' in customer)
        || typeof customer.lastName !== 'string'
        || !customer.lastName.trim()
        || !('postalCode' in customer)
        || typeof customer.postalCode !== 'string'
        || !/^\d{5,10}$/.test(customer.postalCode)
    ) {
        throw new Error(
            'LLM-generated checkout customer must include firstName, lastName, and a 5-10 digit postalCode.',
        );
    }

    return {
        firstName: customer.firstName.trim(),
        lastName: customer.lastName.trim(),
        postalCode: customer.postalCode,
    };
}

export async function createBookingPayload(): Promise<Booking> {
    const { faker } = await import('@faker-js/faker');
    const checkin = faker.date.soon({ days: 365 });
    const checkout = new Date(checkin.getTime() + 24 * 60 * 60 * 1000);

    return {
        firstname: faker.person.firstName(),
        lastname: faker.person.lastName(),
        totalprice: faker.number.int({ min: 50, max: 1000 }),
        depositpaid: faker.datatype.boolean(),
        bookingdates: {
            checkin: checkin.toISOString().slice(0, 10),
            checkout: checkout.toISOString().slice(0, 10),
        },
        additionalneeds: faker.helpers.arrayElement(['Breakfast', 'Lunch', 'Dinner']),
    };
}

export async function createBookingPatchPayload(): Promise<Pick<Booking, 'firstname' | 'additionalneeds'>> {
    const { faker } = await import('@faker-js/faker');

    return {
        firstname: faker.person.firstName(),
        additionalneeds: faker.helpers.arrayElement(['Breakfast', 'Lunch', 'Dinner']),
    };
}
