import { useQuery } from '@tanstack/react-query';
import { getMyPersonalizationProfile, getPersonalizationTaxonomy } from '../../lib/personalization';
import { STATIC_REFERENCE, USER_PROFILE } from '../../lib/queryPolicies';
import type { PersonalizationProfile, PersonalizationTaxonomy } from '../../types';

export function useMyProfileStatus(enabled = true) {
  return useQuery<PersonalizationProfile | null>({
    queryKey: ['personalization', 'me'],
    queryFn: () => getMyPersonalizationProfile(),
    enabled,
    ...USER_PROFILE,
  });
}

export function usePersonalizationTaxonomy() {
  return useQuery<PersonalizationTaxonomy | null>({
    queryKey: ['personalization', 'taxonomy'],
    queryFn: () => getPersonalizationTaxonomy(),
    // Reference taxonomy rarely changes - served with a 10m Cache-Control header upstream.
    ...STATIC_REFERENCE,
  });
}