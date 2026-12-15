import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getAllOrdersAdmin, getMyOrders, getMySales, getOrderById, getSellerEarnings } from '../../lib/orders';
import { DASHBOARD, ORDERS } from '../../lib/queryPolicies';
import type { Order } from '../../types';

export function useMyOrders() {
  return useQuery<Order[]>({
    queryKey: ['orders', 'me'],
    queryFn: () => getMyOrders(),
    ...ORDERS,
    placeholderData: keepPreviousData,
  });
}

export function useSalesOrders() {
  return useQuery<Order[]>({
    queryKey: ['orders', 'sales'],
    queryFn: () => getMySales(),
    ...ORDERS,
    placeholderData: keepPreviousData,
  });
}

export function useAdminOrders() {
  return useQuery<Order[]>({
    queryKey: ['orders', 'admin'],
    queryFn: () => getAllOrdersAdmin(),
    ...ORDERS,
    placeholderData: keepPreviousData,
  });
}

export function useOrder(id?: string) {
  return useQuery<Order | null>({
    queryKey: ['orders', 'detail', id],
    queryFn: () => (id ? getOrderById(id) : Promise.resolve(null)),
    enabled: Boolean(id),
    ...ORDERS,
  });
}

/** The signed-in seller's earnings from verified payments (see SellerEarningsService). */
export function useSellerEarnings(enabled = true) {
  return useQuery({
    queryKey: ['orders', 'sales', 'earnings'],
    queryFn: () => getSellerEarnings(),
    enabled,
    ...DASHBOARD,
  });
}
