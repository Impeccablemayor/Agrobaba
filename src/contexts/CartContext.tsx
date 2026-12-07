import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as cartLib from '../lib/cart';
import { useAuth } from './AuthContext';
import { showToast } from '../lib/toastBus';
import { recordEvent } from '../lib/behaviorEvents';
import { ApiError } from '../lib/api';
import type { CartItem, Product } from '../types';

interface CartContextValue {
  cart: CartItem[];
  count: number;
  total: number;
  /** True while the authenticated customer's server cart is being loaded. Pages must NOT treat
   *  this as "cart is empty" (checkout would bounce to /cart mid-load). */
  loading: boolean;
  addToCart: (product: Product, quantity?: number, size?: string) => Promise<void>;
  removeFromCart: (itemId: string) => Promise<void>;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  clearCart: () => Promise<void>;
  /** Re-reads the server cart (fresh stock + per-line issues). Resolves to the latest items, or
   *  null if the read failed - callers must not treat a failed read as "cart is fine". */
  refreshCart: () => Promise<CartItem[] | null>;
}

const CartContext = createContext<CartContextValue | null>(null);

const EMPTY_CART: CartItem[] = [];

/** Query key per authenticated user id. User-scoping is critical: on a sign-in/out the queryKey
 *  changes and the previous account's cart cache is no longer addressable - the Provider also
 *  removes it explicitly on sign-out so it cannot leak via devtools. */
function cartKey(userId: string | number | null | undefined) {
  return ['cart', userId ?? 'anon'] as const;
}

/** The cart is server-side and strictly per-account (backend derives ownership from the JWT).
 *  TanStack Query holds the cached list (per userId key) so the many consumers across the app
 *  share one load, benefit from refetchOnWindowFocus for stock/stale-line freshness, and never
 *  carry another account's items after a sign-out.
 *
 *  Mutations write the authoritative response from the server back into the cache via
 *  setQueryData, so they do not trigger an extra refetch. The CartContext's public API is
 *  unchanged from the pre-TanStack implementation. */
export function CartProvider({ children }: { children: ReactNode }) {
  const { user, phase } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const userId = user?.id ?? null;
  const authReady = phase !== 'restoring';
  const enabled = Boolean(userId) && authReady;

  useEffect(() => {
    // One-time cleanup of the pre-fix browser-wide cart: it was shared by every account on
    // this browser and cannot be attributed to owners, so it is dropped, never merged.
    cartLib.purgeLegacySharedCart();
  }, []);

  // When the signed-in user id changes (sign-in, account switch, sign-out), drop every previous
  // user's cart cache - defence-in-depth against ever showing account A's items to account B
  // even in devtools or hydrated state. A fresh fetch for the new user still runs via useQuery.
  useEffect(() => {
    if (!userId) {
      queryClient.removeQueries({ queryKey: ['cart'], exact: false });
    } else {
      queryClient.removeQueries({
        predicate: (q) => q.queryKey[0] === 'cart' && q.queryKey[1] !== userId,
      });
    }
  }, [userId, queryClient]);

  const query = useQuery<CartItem[]>({
    queryKey: cartKey(userId),
    queryFn: () => cartLib.fetchServerCart(),
    enabled,
    staleTime: 30 * 1000, // 30s: cart freshness matters (stock, line issues), but back-to-back navigations should not refetch
    gcTime: 60 * 1000,
    // On failure keep an EMPTY cart, matching the pre-TanStack behaviour: a failed read must never
    // fall back to cached or previous-account data.
    initialData: enabled ? undefined : EMPTY_CART,
    placeholderData: enabled ? undefined : EMPTY_CART,
    retry: 1,
  });

  const cart = query.data ?? EMPTY_CART;
  const loading = query.isLoading || query.isFetching;

  function messageOf(error: unknown, fallback: string): string {
    if (error instanceof ApiError) return error.message;
    return error instanceof Error && error.message ? error.message : fallback;
  }

  /** Set the authoritative server response into the cache, but only if the signed-in user has
   *  not changed between request start and response. Prevents a slow request completing after
   *  an account switch from populating the new account's cart. */
  function applyIfSameUser(startedForUserId: string | number | null, items: CartItem[]): void {
    if (startedForUserId !== userId) return;
    queryClient.setQueryData<CartItem[]>(cartKey(startedForUserId), items);
  }

  const addToCart = useCallback(async (product: Product, quantity = 1, size = 'Standard'): Promise<void> => {
    if (!user) {
      showToast('Please login to add items to cart.', 'warning');
      navigate('/login');
      return;
    }
    const startedFor = userId;
    try {
      const items = await cartLib.addItemToServerCart({ productId: product.id, quantity, size });
      applyIfSameUser(startedFor, items);
      recordEvent('add_to_cart', product.id);
      showToast(`${product.name} added to cart!`, 'success');
    } catch (error) {
      showToast(messageOf(error, 'Unable to add item to cart.'), 'error');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, userId, navigate]);

  const removeFromCart = useCallback(async (itemId: string): Promise<void> => {
    const startedFor = userId;
    const item = cart.find((i) => i.id === itemId);
    try {
      const items = await cartLib.removeServerCartItem(itemId);
      applyIfSameUser(startedFor, items);
      if (item) recordEvent('remove_from_cart', item.productId);
      showToast('Item removed from cart.', 'info');
    } catch (error) {
      showToast(messageOf(error, 'Unable to remove item.'), 'error');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, cart]);

  const updateQuantity = useCallback(async (itemId: string, quantity: number): Promise<void> => {
    const startedFor = userId;
    try {
      const items = await cartLib.updateServerCartItem(itemId, Math.max(1, quantity));
      applyIfSameUser(startedFor, items);
    } catch (error) {
      showToast(messageOf(error, 'Unable to update quantity.'), 'error');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const refreshCart = useCallback(async (): Promise<CartItem[] | null> => {
    if (!userId) return [];
    const startedFor = userId;
    try {
      const items = await cartLib.fetchServerCart();
      if (startedFor !== userId) return null;
      queryClient.setQueryData<CartItem[]>(cartKey(startedFor), items);
      return items;
    } catch {
      return null;
    }
  }, [userId, queryClient]);

  const clearCart = useCallback(async (): Promise<void> => {
    const startedFor = userId;
    try {
      await cartLib.clearServerCart();
      applyIfSameUser(startedFor, []);
    } catch (error) {
      showToast(messageOf(error, 'Unable to clear cart.'), 'error');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // Cart Model completion (Flexible Commerce Architecture §4) - the nav badge counts distinct
  // cart lines ("2 listings in your cart"), never the sum of physical unit quantities.
  const value = useMemo<CartContextValue>(() => ({
    cart,
    count: cart.length,
    total: cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    loading,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    refreshCart,
  }), [cart, loading, addToCart, removeFromCart, updateQuantity, clearCart, refreshCart]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
