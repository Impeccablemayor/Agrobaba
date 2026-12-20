import { api } from './api';

export interface ProductRequestPayload {
  productName: string;
  categoryId?: number | null;
  description?: string;
}

export interface ProductRequestItem {
  id: number;
  productName: string;
  categoryId: number | null;
  categoryName: string | null;
  description: string | null;
  status: string;
  requestCount: number;
  deduplicated: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductRequestPage {
  content: ProductRequestItem[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export async function submitProductRequest(payload: ProductRequestPayload): Promise<ProductRequestItem> {
  return api.post<ProductRequestItem>('/api/product-requests', {
    productName: payload.productName.trim(),
    categoryId: payload.categoryId ?? null,
    description: payload.description?.trim() || null,
  });
}

export async function getAdminProductRequests(params: { status?: string; page?: number; size?: number } = {}): Promise<ProductRequestPage> {
  const sp = new URLSearchParams();
  if (params.status) sp.set('status', params.status);
  sp.set('page', String(params.page ?? 0));
  sp.set('size', String(params.size ?? 20));
  return api.get<ProductRequestPage>(`/api/admin/product-requests?${sp.toString()}`);
}

export async function updateProductRequestStatus(id: number, status: string): Promise<ProductRequestItem> {
  return api.patch<ProductRequestItem>(`/api/admin/product-requests/${id}/status`, { status });
}
