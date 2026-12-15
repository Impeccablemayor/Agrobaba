import { useQuery } from '@tanstack/react-query';
import { getActiveFlashSale } from '../../lib/flashSales';
import { REALTIME_BADGE } from '../../lib/queryPolicies';
import type { FlashSale } from '../../types';

export const FLASH_SALE_QUERY_KEY = ['flashSales'] as const;

export function useActiveFlashSale() {
  return useQuery<FlashSale | null>({
    queryKey: ['flashSales', 'active'],
    queryFn: () => getActiveFlashSale(),
    // Flash sales are time-sensitive campaigns; REALTIME_BADGE (30s/10m) matches the previous
    // freshness window and shares a mental model with the other "don't go stale on me" surfaces.
    ...REALTIME_BADGE,
  });
}