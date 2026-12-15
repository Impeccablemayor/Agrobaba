import { useMutation, useQueryClient } from '@tanstack/react-query';
import { cancelOrder, placeOrder, updateOrderStatus } from '../../lib/orders';
import type { CartItem, OrderStatus } from '../../types';
import type { DeliveryInput } from '../../lib/orders';

export function useCreateOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ cart, delivery }: { cart: CartItem[]; delivery?: DeliveryInput }) => placeOrder(cart, delivery ?? {}),
    onSuccess: (order) => {
      if (order) {
        void queryClient.invalidateQueries({ queryKey: ['orders'] });
        // Placing an order holds stock → the public product cards and the home rails need to
        // reflect the new availability on the buyer's next browse (and the cancel/expiry path
        // does the matching "stock released" invalidation).
        void queryClient.invalidateQueries({ queryKey: ['products'] });
        void queryClient.invalidateQueries({ queryKey: ['home'] });
      }
    },
  });
}

export function useUpdateOrderStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, status }: { orderId: string; status: OrderStatus }) => updateOrderStatus(orderId, status),
    onSuccess: (ok, { orderId }) => {
      if (ok) {
        void queryClient.invalidateQueries({ queryKey: ['orders'] });
        void queryClient.invalidateQueries({ queryKey: ['orders', 'detail', orderId] });
      }
    },
  });
}

export function useCancelOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, reason }: { orderId: string; reason?: string }) => cancelOrder(orderId, reason),
    onSuccess: (ok, { orderId }) => {
      if (ok) {
        void queryClient.invalidateQueries({ queryKey: ['orders'] });
        void queryClient.invalidateQueries({ queryKey: ['orders', 'detail', orderId] });
        // Narrow: a cancelled order can appear in admin orders/payments/payouts.
        // Previously we invalidated every ['admin', *] key which refetched dozens
        // of unrelated admin panels (tickets, coupons, overview, personalization, ...).
        void queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
        void queryClient.invalidateQueries({ queryKey: ['admin', 'payments'] });
        void queryClient.invalidateQueries({ queryKey: ['admin', 'payouts'] });
        void queryClient.invalidateQueries({ queryKey: ['products'] }); // stock was released
      }
    },
  });
}
