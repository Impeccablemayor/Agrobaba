import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { STATIC_LARGE } from '../../lib/queryPolicies';
import type { LocationOption } from '../../lib/locations';

/**
 * Shared TanStack cache for the state/city catalogue. Every call site - the Shop filter,
 * StateCitySelect, PostListing, Checkout, EditAccount - hits these hooks so the catalogue is
 * fetched at most once per 24h per tab session (STATIC_LARGE policy). The browser also caches
 * /api/states for 10 minutes (CacheControl.public), so cold boots are usually served from disk.
 */
export const STATES_QUERY_KEY = ['locations', 'states'] as const;
export const CITIES_QUERY_KEY = (stateId: number) => ['locations', 'cities', stateId] as const;

export function useStates() {
  return useQuery<LocationOption[]>({
    queryKey: STATES_QUERY_KEY,
    queryFn: () => api.get<LocationOption[]>('/api/states'),
    ...STATIC_LARGE,
  });
}

export function useCities(stateId: number | null | undefined) {
  return useQuery<LocationOption[]>({
    queryKey: stateId ? CITIES_QUERY_KEY(stateId) : ['locations', 'cities', 'none'],
    queryFn: () => api.get<LocationOption[]>(`/api/states/${stateId}/cities`),
    enabled: stateId != null,
    ...STATIC_LARGE,
  });
}
