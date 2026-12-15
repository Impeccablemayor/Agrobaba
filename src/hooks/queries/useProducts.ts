import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getMyProductsFirstPage,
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
import {
  MARKETPLACE_DETAIL,
  MARKETPLACE_LIST,
  SELLER_WORKSPACE,
} from '../../lib/queryPolicies';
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
    ...MARKETPLACE_LIST,
    placeholderData: keepPreviousData,
  });
}

/** Lightweight listing: hits the paginated endpoint (ProductSummary cards + ETag/304) instead of
 *  the legacy full-entity route, and returns just `.content` as a flat array so callers that
 *  only render product cards drop in without changes. Use this on any surface that shows a rail,
 *  grid or chooser — HomePage, PDP related products, AdminFlashSalesPage. Full detail
 *  (description, images gallery, tags, priceTiers) is not fetched; use `useProduct(id)` when the
 *  caller actually renders those fields. `limit` here maps to the page size (clamped to 100 by
 *  the server). */
export function useProductsSummary(params: Omit<ProductQueryParams, 'page' | 'size' | 'sort'> = {}) {
  const normalized: ProductPageParams = {
    page: 0,
    size: Math.max(1, Math.min(params.limit ?? 24, 100)),
    type: params.type ?? 'all',
    category: params.category ?? undefined,
    categoryId: params.categoryId ?? undefined,
    search: (params.search ?? '').trim() || '',
    sellerId: params.sellerId ?? undefined,
    sort: 'newest',
  };
  return useQuery<Product[]>({
    queryKey: ['products', 'summary', normalized],
    queryFn: async ({ signal }) => (await getProductsPage(normalized, signal)).content,
    ...MARKETPLACE_LIST,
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
    ...MARKETPLACE_LIST,
    placeholderData: keepPreviousData,
  });
}

export function useProduct(id?: string) {
  const queryClient = useQueryClient();

  return useQuery<Product | null>({
    queryKey: ['products', 'detail', id],
    queryFn: () => (id ? getProductById(id) : Promise.resolve(null)),
    enabled: Boolean(id),
    ...MARKETPLACE_DETAIL,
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

/** Seller listings. Backed by the paginated /api/products/me endpoint (first 100 newest) which
 *  ships ProductSummary rows — no description/tags/images[]/priceTiers over the wire. Every
 *  current consumer (MyListingsPage, MyAccountPage, DemandDetailPage) only renders summary
 *  fields; if a seller passes ~100 live listings this must move to a real pager. */
export function useMyProducts() {
  return useQuery<Product[]>({
    queryKey: ['products', 'me'],
    queryFn: () => getMyProductsFirstPage(100),
    ...SELLER_WORKSPACE,
    placeholderData: keepPreviousData,
  });
}

/** Full service record (pricing, engagement, gallery) - only fetched when editing a service. */
export function useServiceListing(productId?: string, enabled = true) {
  return useQuery<ServiceListing | null>({
    queryKey: ['services', 'detail', productId],
    queryFn: () => (productId ? getServiceListing(productId) : Promise.resolve(null)),
    enabled: Boolean(productId) && enabled,
    ...MARKETPLACE_DETAIL,
  });
}

/** Reviews live under `['products', 'reviews', id]` (prefix matches the product cache tree so a
 *  product mutation's broad invalidate also drops its stale review list). Previously keyed as
 *  `['products', <id>, 'reviews']`, which worked but inverted the convention used by `detail`. */
export function useProductReviews(id?: string) {
  return useQuery<Review[]>({
    queryKey: ['products', 'reviews', id],
    queryFn: () => (id ? getProductReviews(id) : Promise.resolve([])),
    enabled: Boolean(id),
    ...MARKETPLACE_LIST,
  });
}
