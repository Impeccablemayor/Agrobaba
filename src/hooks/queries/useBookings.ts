import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getBookingById, getMyBookings, getMyProviderBookings } from '../../lib/bookings';
import { ORDERS } from '../../lib/queryPolicies';

export function useMyBookings() {
  return useQuery({
    queryKey: ['bookings', 'me'],
    queryFn: () => getMyBookings(),
    ...ORDERS,
    placeholderData: keepPreviousData,
  });
}

export function useProviderBookings(enabled = true) {
  return useQuery({
    queryKey: ['bookings', 'provider'],
    queryFn: () => getMyProviderBookings(),
    enabled,
    ...ORDERS,
    placeholderData: keepPreviousData,
  });
}

export function useBooking(id?: string) {
  return useQuery({
    queryKey: ['bookings', 'detail', id],
    queryFn: () => (id ? getBookingById(id) : Promise.resolve(null)),
    enabled: Boolean(id),
    ...ORDERS,
  });
}
