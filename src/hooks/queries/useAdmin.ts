import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getAllTicketsAdmin } from '../../lib/tickets';
import { getPendingVerifications } from '../../lib/verification';
import { getAllCouponsAdmin } from '../../lib/coupons';
import { getAllFlashSalesAdmin } from '../../lib/flashSales';
import { getAdminOverview, getAuditLog } from '../../lib/adminOverview';
import { getAdminPersonalizationOverview } from '../../lib/adminPersonalization';
import { ADMIN_QUEUE, DASHBOARD, MARKETPLACE_DETAIL } from '../../lib/queryPolicies';
import {
  getAdminBookings, getAdminQuotes,
  type AdminBookingStatus, type AdminCommerceFilters, type AdminQuoteStatus,
} from '../../lib/adminCommerce';

export function useAdminBookings(filters: AdminCommerceFilters<AdminBookingStatus>, enabled = true) {
  return useQuery({
    queryKey: ['admin', 'bookings', filters],
    queryFn: () => getAdminBookings(filters),
    ...ADMIN_QUEUE,
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAdminQuotes(filters: AdminCommerceFilters<AdminQuoteStatus>, enabled = true) {
  return useQuery({
    queryKey: ['admin', 'quotes', filters],
    queryFn: () => getAdminQuotes(filters),
    ...ADMIN_QUEUE,
    placeholderData: keepPreviousData,
    enabled,
  });
}
import {
  getAdminUsers,
  getAdminUserDetail,
  getAdminUserOrders,
  getAdminUserTransactions,
  getAdminUserActivity,
  type AdminUsersFilterParams,
} from '../../lib/adminUsers';
import {
  getAdminDemands,
  getAdminDemandDetail,
  type AdminDemandsFilterParams,
} from '../../lib/adminDemands';
import {
  getAdminProducts,
  getAdminProductDetail,
  type AdminProductsFilterParams,
} from '../../lib/adminProducts';

export function useAdminTickets() {
  return useQuery({
    queryKey: ['admin', 'tickets'],
    queryFn: () => getAllTicketsAdmin(),
    ...DASHBOARD,
    placeholderData: keepPreviousData,
  });
}

export function useAdminVerifications() {
  return useQuery({
    queryKey: ['admin', 'verifications'],
    queryFn: () => getPendingVerifications(),
    ...DASHBOARD,
    placeholderData: keepPreviousData,
  });
}

export function useAdminCoupons() {
  return useQuery({
    queryKey: ['admin', 'coupons'],
    queryFn: () => getAllCouponsAdmin(),
    ...MARKETPLACE_DETAIL,
    placeholderData: keepPreviousData,
  });
}

export function useAdminFlashSales() {
  return useQuery({
    queryKey: ['admin', 'flashSales'],
    queryFn: () => getAllFlashSalesAdmin(),
    ...DASHBOARD,
    placeholderData: keepPreviousData,
  });
}

export function useAdminOverview() {
  return useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: () => getAdminOverview(),
    ...DASHBOARD,
    placeholderData: keepPreviousData,
  });
}

export function useAdminPersonalization() {
  return useQuery({
    queryKey: ['admin', 'personalization'],
    queryFn: () => getAdminPersonalizationOverview(),
    ...MARKETPLACE_DETAIL,
    placeholderData: keepPreviousData,
  });
}

export function useAuditLog(limit = 100) {
  return useQuery({
    queryKey: ['admin', 'auditLog', limit],
    queryFn: () => getAuditLog(limit),
    ...DASHBOARD,
    placeholderData: keepPreviousData,
  });
}

export function useAdminUsers(params: AdminUsersFilterParams = {}) {
  return useQuery({
    queryKey: ['admin', 'users', params],
    queryFn: () => getAdminUsers(params),
    ...ADMIN_QUEUE,
    placeholderData: keepPreviousData,
  });
}

export function useAdminUserDetail(id: number | string | null | undefined) {
  return useQuery({
    // Kept singular to match the nested orders/transactions/activity queries below
    // (`['admin', 'user', id, …]`), so an admin-user mutation invalidating `['admin', 'user', id]`
    // drops every tab on that user's detail page at once.
    queryKey: ['admin', 'user', id],
    queryFn: () => (id ? getAdminUserDetail(id) : Promise.resolve(null)),
    enabled: Boolean(id),
    ...ADMIN_QUEUE,
  });
}

export function useAdminUserOrders(id: number | string | null | undefined, page = 0, size = 10) {
  return useQuery({
    queryKey: ['admin', 'user', id, 'orders', page, size],
    queryFn: () => (id ? getAdminUserOrders(id, page, size) : Promise.resolve({ content: [], totalElements: 0, totalPages: 0, size, number: 0, first: true, last: true })),
    enabled: Boolean(id),
    placeholderData: keepPreviousData,
  });
}

export function useAdminUserTransactions(id: number | string | null | undefined, page = 0, size = 10) {
  return useQuery({
    queryKey: ['admin', 'user', id, 'transactions', page, size],
    queryFn: () => (id ? getAdminUserTransactions(id, page, size) : Promise.resolve({ content: [], totalElements: 0, totalPages: 0, size, number: 0, first: true, last: true })),
    enabled: Boolean(id),
    placeholderData: keepPreviousData,
  });
}

export function useAdminUserActivity(id: number | string | null | undefined, page = 0, size = 15) {
  return useQuery({
    queryKey: ['admin', 'user', id, 'activity', page, size],
    queryFn: () => (id ? getAdminUserActivity(id, page, size) : Promise.resolve({ content: [], totalElements: 0, totalPages: 0, size, number: 0, first: true, last: true })),
    enabled: Boolean(id),
    placeholderData: keepPreviousData,
  });
}

export function useAdminDemands(params: AdminDemandsFilterParams = {}) {
  return useQuery({
    queryKey: ['admin', 'demands', params],
    queryFn: () => getAdminDemands(params),
    ...ADMIN_QUEUE,
    placeholderData: keepPreviousData,
  });
}

export function useAdminDemandDetail(id: number | string | null | undefined) {
  return useQuery({
    queryKey: ['admin', 'demand', id],
    queryFn: () => (id ? getAdminDemandDetail(id) : Promise.resolve(null)),
    enabled: Boolean(id),
    ...ADMIN_QUEUE,
  });
}

export function useAdminProducts(params: AdminProductsFilterParams = {}) {
  return useQuery({
    queryKey: ['admin', 'products', params],
    queryFn: () => getAdminProducts(params),
    ...ADMIN_QUEUE,
    placeholderData: keepPreviousData,
  });
}

export function useAdminProductDetail(id: number | string | null | undefined) {
  return useQuery({
    queryKey: ['admin', 'product', id],
    queryFn: () => (id ? getAdminProductDetail(id) : Promise.resolve(null)),
    enabled: Boolean(id),
    ...ADMIN_QUEUE,
  });
}
