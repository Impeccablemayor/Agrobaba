import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getMyProducts,
  getProductById,
  getProducts,
  getProductsPage,
  getServiceListing,
  type ProductFilters,
  type ProductPageParams,
  type ProductPageResponse,
  type ServiceListing,
} from '../../lib/products';
import { getProductReviews } from '../../lib/reviews';
import type { Product, Review } from '../../types';

export interface ProductQueryParams extends ProductFilters {
  page?: number;
  size?: number;
  sort?: string;
}

export function useProducts(params: ProductQueryParams = {}) {
  return useQuery<Product[]>({
    queryKey: [
      'products',
      {
        type: params.type ?? null,
        category: params.category ?? null,
        categoryId: params.categoryId ?? null,
        search: params.search ?? '',
        sellerId: params.sellerId ?? null,
        limit: params.limit ?? null,
      },
    ],
    queryFn: ({ signal }) => getProducts(params, signal),
    staleTime: 3 * 60 * 1000, // 3 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
    placeholderData: keepPreviousData,
  });
}

export function useProductsPage(params: ProductPageParams = {}) {
  const normalized: ProductPageParams = {
    page: Math.max(0, params.page ?? 0),
    size: params.size ?? 24,
    type: params.type ?? 'all',
    category: params.category ?? undefined,
    categoryId: params.categoryId ?? undefined,
    search: params.search?.trim() || '',
    sellerId: params.sellerId ?? undefined,
    minPrice: params.minPrice ?? null,
    maxPrice: params.maxPrice ?? null,
    sellerRole: params.sellerRole ?? 'all',
    state: params.state?.trim() || '',
    verifiedOnly: Boolean(params.verifiedOnly),
    sort: params.sort || 'newest',
  };

  return useQuery<ProductPageResponse>({
    queryKey: ['products', 'page', normalized],
    queryFn: ({ signal }) => getProductsPage(normalized, signal),
    staleTime: 3 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    placeholderData: keepPreviousData,
  });
}

export function useProduct(id?: string) {
  const queryClient = useQueryClient();

  return useQuery<Product | null>({
    queryKey: ['products', 'detail', id],
    queryFn: () => (id ? getProductById(id) : Promise.resolve(null)),
    enabled: Boolean(id),
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    // Perceived Performance (Phase 9): If summary exists in list cache, display instantly while fetching details
    placeholderData: () => {
      if (!id) return undefined;
      const cachedQueries = queryClient.getQueriesData<Product[]>({ queryKey: ['products'] });
      for (const [, list] of cachedQueries) {
        if (Array.isArray(list)) {
          const match = list.find((p) => p.id === id);
          if (match) return match;
        }
      }
      return undefined;
    },
  });
}

export function useMyProducts() {
  return useQuery<Product[]>({
    queryKey: ['products', 'me'],
    queryFn: () => getMyProducts(),
    staleTime: 3 * 60 * 1000,
    placeholderData: keepPreviousData,
  });
}

/** Full service record (pricing, engagement, gallery) - only fetched when editing a service. */
export function useServiceListing(productId?: string, enabled = true) {
  return useQuery<ServiceListing | null>({
    queryKey: ['services', 'detail', productId],
    queryFn: () => (productId ? getServiceListing(productId) : Promise.resolve(null)),
    enabled: Boolean(productId) && enabled,
    staleTime: 60 * 1000,
  });
}

export function useProductReviews(id?: string) {
  return useQuery<Review[]>({
    queryKey: ['products', id, 'reviews'],
    queryFn: () => (id ? getProductReviews(id) : Promise.resolve([])),
    enabled: Boolean(id),
    staleTime: 3 * 60 * 1000,
  });
}
