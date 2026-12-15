import { useQuery } from '@tanstack/react-query';
import { getCategories } from '../../lib/categories';
import { STATIC_REFERENCE } from '../../lib/queryPolicies';
import type { Category } from '../../types';

export const CATEGORIES_QUERY_KEY = ['categories'] as const;

export function useCategories() {
  return useQuery<Category[]>({
    queryKey: CATEGORIES_QUERY_KEY,
    queryFn: () => getCategories(),
    ...STATIC_REFERENCE,
  });
}
