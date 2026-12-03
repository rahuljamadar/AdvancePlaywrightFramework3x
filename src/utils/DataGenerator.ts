import type { Booking } from '../api/restful-booker-types';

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
