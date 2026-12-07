import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import type { LocationOption } from '../../lib/locations';

/**
 * Shared TanStack cache for the state/city catalogue. Every call site - the Shop filter,
 * StateCitySelect, PostListing, Checkout, EditAccount - hits these hooks so the catalogue is
 * fetched at most once per 24h per tab session. The browser also caches /api/states for 10
 * minutes (CacheControl.public), so cold boots are usually served from disk.
 */
export const STATES_QUERY_KEY = ['locations', 'states'] as const;
export const CITIES_QUERY_KEY = (stateId: number) => ['locations', 'cities', stateId] as const;

const DAY_MS = 24 * 60 * 60 * 1000;

export function useStates() {
  return useQuery<LocationOption[]>({
    queryKey: STATES_QUERY_KEY,
    queryFn: () => api.get<LocationOption[]>('/api/states'),
    staleTime: DAY_MS,
    gcTime: DAY_MS,
  });
}

export function useCities(stateId: number | null | undefined) {
  return useQuery<LocationOption[]>({
    queryKey: stateId ? CITIES_QUERY_KEY(stateId) : ['locations', 'cities', 'none'],
    queryFn: () => api.get<LocationOption[]>(`/api/states/${stateId}/cities`),
    enabled: stateId != null,
    staleTime: DAY_MS,
    gcTime: DAY_MS,
  });
}
