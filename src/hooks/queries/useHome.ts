import { useQuery } from '@tanstack/react-query';
import { getMatchingDemands, getRecommendedProducts } from '../../lib/home';
import { MARKETPLACE_DETAIL } from '../../lib/queryPolicies';

export function useRecommendedProducts() {
  return useQuery({
    queryKey: ['home', 'recommended'],
    queryFn: () => getRecommendedProducts(),
    ...MARKETPLACE_DETAIL,
  });
}

export function useMatchingDemands(enabled = true) {
  return useQuery({
    queryKey: ['home', 'matchingDemands'],
    queryFn: () => getMatchingDemands(),
    enabled,
    ...MARKETPLACE_DETAIL,
  });
}
