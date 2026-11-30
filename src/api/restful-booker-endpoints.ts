export const RESTFUL_BOOKER_ENDPOINTS = {
    ping: '/ping',
    auth: '/auth',
    bookings: '/booking',
    booking: (bookingId: number | string): string => `/booking/${bookingId}`,
};
