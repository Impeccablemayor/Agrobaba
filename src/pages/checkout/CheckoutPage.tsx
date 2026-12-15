import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Breadcrumb } from '../../components/Breadcrumb';
import { RowsSkeleton } from '../../components/ui/Skeleton';
import { StateCitySelect } from '../../components/StateCitySelect';
import { useAuth } from '../../contexts/AuthContext';
import { useCart } from '../../contexts/CartContext';
import { placeOrder } from '../../lib/orders';
import { estimateDeliveryFee } from '../../lib/logistics';
import { couponDiscount, previewCoupon } from '../../lib/coupons';
import { getProductById } from '../../lib/products';
import { resolveUnitPrice } from '../../lib/units';
import { showToast } from '../../lib/toastBus';
import { formatPrice } from '../../lib/format';
import { collectionFeeFor } from '../../lib/fees';
import { useFees } from '../../hooks/queries/useLedger';
import { groupCartBySeller } from '../../lib/cart';
import { prefillFromUser } from '../../lib/locationSelect';
import { locationLine, type LocationSelection } from '../../lib/locations';
import type { Coupon } from '../../types';

export default function CheckoutPage() {
  const { user, phase, renewSession } = useAuth();
  const { cart, total, loading, clearCart, refreshCart } = useCart();
  const { data: fees } = useFees();
  const navigate = useNavigate();
  const orderPlaced = useRef(false);
  // Latest phase for the async submit handler (the closure must not read a stale phase after an
  // awaited renewSession()).
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const isLive = () => phaseRef.current === 'live';

  const [phone, setPhone] = useState(user?.contact || '');
  const [address, setAddress] = useState(user?.address || '');
  const [location, setLocation] = useState<LocationSelection>(() => {
    const prefill = prefillFromUser(user);
    return {
      stateId: prefill.stateId ?? null,
      stateName: prefill.stateName ?? null,
      cityId: prefill.cityId ?? null,
      cityName: prefill.cityName ?? null,
    };
  });
  const [fulfillmentType, setFulfillmentType] = useState<'SELLER_MANAGED' | 'AGROBABA_MANAGED'>('SELLER_MANAGED');
  const [deliveryPayment, setDeliveryPayment] = useState<'ONLINE' | 'ON_DELIVERY'>('ON_DELIVERY');
  // Each seller's own delivery fee (their delivery profile), for display only - the server
  // recalculates it when the order is placed.
  const [deliveryQuotes, setDeliveryQuotes] = useState<Record<string, { fee: number; covered: boolean; reason: string | null; seller: string }>>({});
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [priceChanges, setPriceChanges] = useState<string[]>([]);
  const [stockShortages, setStockShortages] = useState<string[]>([]);

  useEffect(() => {
    // Wait for the server cart load before deciding the cart is empty - mid-load it is [] but
    // the user's real cart may still be arriving.
    if (!loading && cart.length === 0 && !orderPlaced.current) navigate('/cart', { replace: true });
  }, [loading, cart.length, navigate]);

  // Fresh server verdict per line on arrival (stock, archived listings, order rules). A line the
  // server would refuse sends the buyer back to the cart, where the reason is shown on that line.
  useEffect(() => {
    void refreshCart();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per visit
  }, []);
  const blockingIssues = cart.filter((item) => item.issue).length;
  useEffect(() => {
    if (blockingIssues > 0 && !orderPlaced.current) {
      showToast('Some items in your cart need attention before checkout.', 'warning');
      navigate('/cart', { replace: true });
    }
  }, [blockingIssues, navigate]);

  // Stale-pricing + inventory check (P1): the server is the final source of truth for unit price
  // and stock, but a cart snapshot goes stale the moment a seller edits a listing. On checkout we
  // re-fetch every non-quote line's live data and (a) warn about any price that changed so the
  // buyer isn't surprised by what the seller charges, and (b) flag requested quantities that now
  // exceed remaining stock so the buyer can adjust before the server rejects the order. The
  // server still re-validates on the POST - these banners are a UX head-start, not the check.
  // Accepted-quote lines are skipped - their price/quantity are locked by design.
  useEffect(() => {
    let active = true;
    async function checkCart() {
      const liveItems = cart.filter((i) => !i.acceptedQuoteId);
      const results = await Promise.allSettled(
        liveItems.map((item) => getProductById(item.productId))
      );
      if (!active) return;
      const changed: string[] = [];
      const shortages: string[] = [];
      liveItems.forEach((item, idx) => {
        const result = results[idx];
        if (result.status !== 'fulfilled' || !result.value) return;
        const live = resolveUnitPrice(
          { price: result.value.price, priceTiers: result.value.priceTiers },
          item.quantity
        );
        if (Math.abs(live - item.price) > 0.004) {
          changed.push(`${item.name} (now ${formatPrice(live)})`);
        }
        if (result.value.quantity != null && item.quantity > result.value.quantity) {
          shortages.push(`${item.name} (only ${result.value.quantity} left, you have ${item.quantity})`);
        }
      });
      setPriceChanges(changed);
      setStockShortages(shortages);
    }
    if (cart.some((i) => !i.acceptedQuoteId)) checkCart();
    return () => { active = false; };
  }, [cart]);

  // Sellers' delivery fees for the "pay delivery now" option. Quote lines already include delivery.
  // ...and whether each seller delivers to the buyer's state (the server re-checks both at checkout).
  const quoteKey = cart.map((i) => `${i.sellerId}:${i.price * i.quantity}:${i.acceptedQuoteId ?? ''}`).join('|') + `@${location.stateId ?? ''}`;
  useEffect(() => {
    let active = true;
    const subtotals = new Map<string, number>();
    const names = new Map<string, string>();
    const quoted = new Set(cart.filter((i) => i.acceptedQuoteId).map((i) => String(i.sellerId)));
    cart.filter((i) => !i.acceptedQuoteId && i.sellerId).forEach((i) => {
      subtotals.set(String(i.sellerId), (subtotals.get(String(i.sellerId)) ?? 0) + i.price * i.quantity);
      names.set(String(i.sellerId), i.sellerName || 'This seller');
    });
    Promise.allSettled([...subtotals.entries()].filter(([id]) => !quoted.has(id)).map(([id, sub]) =>
      estimateDeliveryFee(Number(id), sub, location.stateId ?? undefined).then((r) => [id, r] as const)))
      .then((results) => {
        if (!active) return;
        const next: Record<string, { fee: number; covered: boolean; reason: string | null; seller: string }> = {};
        results.forEach((r) => {
          if (r.status === 'fulfilled') {
            const [id, q] = r.value;
            next[id] = { fee: q.fee, covered: q.covered !== false, reason: q.reason ?? null, seller: names.get(id) ?? 'This seller' };
          }
        });
        setDeliveryQuotes(next);
      });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the cart's seller subtotals and state
  }, [quoteKey]);

  if (loading) return <div className="section co-page"><div className="container"><RowsSkeleton rows={4} label="Loading checkout…" /></div></div>;
  if (cart.length === 0 && !orderPlaced.current) return null;

  // Same rule as the server: the sale only (never delivery); a seller's own code only their items.
  const discountAmount = appliedCoupon ? couponDiscount(appliedCoupon, cart) : 0;
  const coverageProblems = fulfillmentType === 'SELLER_MANAGED'
    ? Object.values(deliveryQuotes).filter((q) => !q.covered).map((q) => q.reason || `${q.seller} doesn't deliver to your state.`)
    : [];
  const sellerDeliveryTotal = Object.values(deliveryQuotes).filter((q) => q.covered).reduce((s, q) => s + q.fee, 0);
  const canPayDeliveryOnline = fulfillmentType === 'SELLER_MANAGED' && sellerDeliveryTotal > 0;
  const deliveryOnline = canPayDeliveryOnline && deliveryPayment === 'ONLINE' ? sellerDeliveryTotal : 0;
  // The coupon never applies to delivery (same rule as the server).
  const beforeFees = total - discountAmount + deliveryOnline;
  // Payment processing fee, only if AgroBaba configures one (shown as its own line; the server's figure is charged).
  const collectionFee = collectionFeeFor(beforeFees, fees);
  const finalTotal = beforeFees + collectionFee;
  const sellerGroups = groupCartBySeller(cart);

  async function handleApplyCoupon() {
    if (!couponInput.trim()) return;
    setCheckingCoupon(true);
    const coupon = await previewCoupon(couponInput.trim());
    setCheckingCoupon(false);
    if (coupon) {
      setAppliedCoupon(coupon);
      showToast(`Coupon "${coupon.code}" applied!`, 'success');
    }
  }

  async function handlePlaceOrder() {
    if (placingOrder) return;
    if (!phone.trim() || !address.trim()) {
      showToast('Please fill in your phone number and delivery address.', 'error');
      return;
    }
    if (!location.stateId) {
      showToast('Please choose your delivery state.', 'error');
      return;
    }
    if (coverageProblems.length > 0) {
      showToast(coverageProblems[0], 'error');
      return;
    }
    // Auth gate (Phase 5): never create an order without a confirmed 'live' session. If we're not
    // yet live, try a silent renewal once; otherwise block and let the state machine decide
    // (signed-out redirect, degraded banner, or restoring spinner) rather than firing a doomed POST.
    if (!isLive()) {
      await renewSession();
      if (!isLive()) {
        if (phaseRef.current === 'signedOut') {
          // A confirmed dead session has already been ended gracefully by AuthContext (toast +
          // one-time login-page notice); here we only name the interrupted action.
          showToast('Please sign in again to complete your order.', 'warning');
        } else {
          showToast('We could not confirm your session yet. Please try again in a moment.', 'error');
        }
        return;
      }
    }
    setPlacingOrder(true);
    // Last-moment re-check: stock may have sold out while the buyer filled in the form.
    const fresh = await refreshCart();
    if (fresh && fresh.some((item) => item.issue)) {
      setPlacingOrder(false);
      showToast('Some cart quantities are no longer available. Review your cart and try again.', 'error');
      navigate('/cart');
      return;
    }
    const addr = [address.trim(), locationLine(location.cityName, location.stateName)].filter(Boolean).join(', ');
    const order = await placeOrder(cart, {
      address: addr,
      phone: phone.trim(),
      couponCode: appliedCoupon?.code,
      fulfillmentType,
      deliveryPayment: canPayDeliveryOnline ? deliveryPayment : 'ON_DELIVERY',
      deliveryStateId: location.stateId,
    });
    if (order) {
      orderPlaced.current = true;
      // The order is on the server; clear the (server-side) cart so state and backend move
      // together. Best-effort: the order itself already succeeded.
      void clearCart();
      // Payment redirect: the backend starts a hosted checkout with the chosen gateway and
      // returns the authorization URL. The browser must navigate to it for the hosted payment
      // page — not an SPA push.
      if (order.paymentInitializationFailed) {
        showToast(
          'Order placed, but we could not start payment right now. You can retry from My Orders.',
          'warning',
        );
        navigate('/account/my-orders');
        return;
      }
      if (order.paymentAuthorizationUrl) {
        window.location.assign(order.paymentAuthorizationUrl);
        return;
      }
      // ALREADY_PAID (or any other status where no redirect is needed):
      showToast('Order placed! Track it from My Orders.', 'success');
      navigate('/account/my-orders');
      return;
    }
    setPlacingOrder(false);
  }

  const sellerCount = sellerGroups.length;

  return (
    <div className="section co-page">
      <div className="container">
        <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Cart', href: '/cart' }, { label: 'Checkout' }]} />

        <header className="co-head">
          <p className="page-eyebrow">Place your order</p>
          <h1>Checkout</h1>
          <p>Tell us where to deliver, choose how delivery works, then pay securely online.</p>
        </header>

        {(priceChanges.length > 0 || stockShortages.length > 0) && (
          <div className="co-alerts">
            {priceChanges.length > 0 && (
              <p className="co-alert co-alert-warning" role="status">
                <i className="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
                <span>
                  Some prices changed since you added them, and the seller will charge the new amount:{' '}
                  <strong>{priceChanges.join(', ')}</strong>.
                </span>
              </p>
            )}
            {stockShortages.length > 0 && (
              <p className="co-alert co-alert-danger" role="alert">
                <i className="fa-solid fa-box-open" aria-hidden="true"></i>
                <span>
                  Not enough stock for these items. Adjust the quantities in your <Link to="/cart">cart</Link> before placing the order:{' '}
                  <strong>{stockShortages.join('; ')}</strong>.
                </span>
              </p>
            )}
          </div>
        )}

        <div className="co-layout">
          <div className="co-main">
            <section className="co-card" aria-labelledby="co-step-address">
              <h2 id="co-step-address"><span className="co-step" aria-hidden="true">1</span> Delivery address</h2>
              {user?.name && <p className="co-small co-ordering-as">Ordering as <strong>{user.name}</strong></p>}
              <div className="form-group">
                <label htmlFor="co-phone">Phone number <span className="label-required" aria-hidden="true">*</span></label>
                <input
                  id="co-phone" type="tel" inputMode="tel" autoComplete="tel" required aria-required="true"
                  placeholder="e.g. 08012345678" value={phone} onChange={(e) => setPhone(e.target.value)}
                  aria-describedby="co-phone-help"
                />
                <p className="form-help" id="co-phone-help">The person delivering may call this number.</p>
              </div>
              <div className="form-group">
                <label htmlFor="co-address">Street address <span className="label-required" aria-hidden="true">*</span></label>
                <textarea
                  id="co-address" rows={2} autoComplete="street-address" required aria-required="true"
                  placeholder="House number, street, area, landmark" value={address} onChange={(e) => setAddress(e.target.value)}
                />
              </div>
              <div className="co-grid-2">
                <StateCitySelect
                  idPrefix="checkout"
                  fieldClassName="form-group"
                  initial={prefillFromUser(user)}
                  onChange={setLocation}
                  required
                  stateLabel="State"
                  cityLabel="City / town"
                />
              </div>
            </section>

            <section className="co-card" aria-labelledby="co-step-delivery">
              <h2 id="co-step-delivery"><span className="co-step" aria-hidden="true">2</span> Delivery</h2>
              <fieldset className="co-options">
                <legend className="visually-hidden">Who arranges delivery</legend>
                <label className={`co-option${fulfillmentType === 'SELLER_MANAGED' ? ' is-selected' : ''}`}>
                  <input
                    type="radio" name="fulfillmentType" value="SELLER_MANAGED"
                    checked={fulfillmentType === 'SELLER_MANAGED'} onChange={() => setFulfillmentType('SELLER_MANAGED')}
                  />
                  <span className="co-option-body">
                    <span className="co-option-title"><i className="fa-solid fa-store" aria-hidden="true"></i> {sellerCount > 1 ? 'Sellers deliver' : 'Seller delivers'}</span>
                    <span className="co-option-text">
                      {sellerCount > 1 ? 'Each seller arranges delivery of their part with their own transport.' : 'The seller arranges delivery with their own transport.'}
                    </span>
                  </span>
                </label>
                <label className={`co-option${fulfillmentType === 'AGROBABA_MANAGED' ? ' is-selected' : ''}`}>
                  <input
                    type="radio" name="fulfillmentType" value="AGROBABA_MANAGED"
                    checked={fulfillmentType === 'AGROBABA_MANAGED'} onChange={() => setFulfillmentType('AGROBABA_MANAGED')}
                  />
                  <span className="co-option-body">
                    <span className="co-option-title"><i className="fa-solid fa-truck-fast" aria-hidden="true"></i> AgroBaba-managed delivery</span>
                    <span className="co-option-text">AgroBaba assigns a transporter. The delivery cost is confirmed once one is assigned and paid when your order arrives.</span>
                  </span>
                </label>
              </fieldset>

              {coverageProblems.length > 0 && (
                <div className="co-alert co-alert-warning" role="alert">
                  <i className="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
                  <span>
                    {coverageProblems.map((p) => <span key={p} className="co-alert-line">{p}</span>)}
                  </span>
                </div>
              )}

              {canPayDeliveryOnline ? (
                <fieldset className="co-options co-options-compact">
                  <legend>When do you pay for delivery?</legend>
                  <label className={`co-option${deliveryPayment === 'ONLINE' ? ' is-selected' : ''}`}>
                    <input type="radio" name="deliveryPayment" value="ONLINE" checked={deliveryPayment === 'ONLINE'} onChange={() => setDeliveryPayment('ONLINE')} />
                    <span className="co-option-body">
                      <span className="co-option-title">Pay now with my order</span>
                      <span className="co-option-text">Adds the seller’s delivery fee of {formatPrice(sellerDeliveryTotal)} to this payment.</span>
                    </span>
                  </label>
                  <label className={`co-option${deliveryPayment === 'ON_DELIVERY' ? ' is-selected' : ''}`}>
                    <input type="radio" name="deliveryPayment" value="ON_DELIVERY" checked={deliveryPayment === 'ON_DELIVERY'} onChange={() => setDeliveryPayment('ON_DELIVERY')} />
                    <span className="co-option-body">
                      <span className="co-option-title">Pay when it arrives</span>
                      <span className="co-option-text">Pay the delivery fee directly on arrival.</span>
                    </span>
                  </label>
                </fieldset>
              ) : (
                <p className="co-small">
                  {fulfillmentType === 'AGROBABA_MANAGED'
                    ? 'Delivery is paid when your order arrives. AgroBaba will confirm the cost once a transporter is assigned.'
                    : 'Delivery is arranged with the seller and paid when your order arrives.'}
                </p>
              )}
            </section>
          </div>

          <aside className="co-summary" aria-labelledby="co-summary-title">
            <h2 id="co-summary-title"><span className="co-step" aria-hidden="true">3</span> Review and pay</h2>
            <div className="co-summary-items">
              {sellerGroups.map((group) => (
                <div key={group.sellerId} className="co-summary-group">
                  {sellerCount > 1 && <p className="co-summary-seller">From {group.sellerName}</p>}
                  <ul>
                    {group.items.map((item) => (
                      <li key={item.id}>
                        <span className="co-summary-name">{item.name} <span className="co-muted">× {item.quantity.toLocaleString()}</span></span>
                        <span>{formatPrice(item.price * item.quantity)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <dl className="co-rows">
              <div><dt>Subtotal</dt><dd>{formatPrice(total)}</dd></div>
              <div>
                <dt>Delivery</dt>
                <dd className={deliveryOnline > 0 ? undefined : 'co-muted'}>{deliveryOnline > 0 ? formatPrice(deliveryOnline) : 'Paid on arrival'}</dd>
              </div>
              {appliedCoupon && (
                <div className="co-discount">
                  <dt>
                    Coupon {appliedCoupon.code}{' '}
                    <button type="button" className="btn-link co-coupon-remove" onClick={() => { setAppliedCoupon(null); setCouponInput(''); }}>
                      Remove<span className="visually-hidden"> coupon {appliedCoupon.code}</span>
                    </button>
                  </dt>
                  <dd>−{formatPrice(discountAmount)}</dd>
                </div>
              )}
              {collectionFee > 0 && (
                <div><dt>Payment processing fee</dt><dd>{formatPrice(collectionFee)}</dd></div>
              )}
              <div className="co-total"><dt>Total to pay now</dt><dd>{formatPrice(finalTotal)}</dd></div>
            </dl>

            {!appliedCoupon && (
              <div className="co-coupon">
                <label htmlFor="co-coupon">Coupon code <span className="label-optional">(optional)</span></label>
                <div className="co-coupon-row">
                  <input
                    id="co-coupon" type="text" autoCapitalize="characters" autoComplete="off" value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void handleApplyCoupon(); } }}
                  />
                  <button type="button" onClick={handleApplyCoupon} disabled={checkingCoupon || !couponInput.trim()} className="btn-outline">
                    {checkingCoupon ? 'Checking…' : 'Apply'}
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handlePlaceOrder}
              disabled={placingOrder || coverageProblems.length > 0}
              className="btn-primary co-cta"
            >
              {placingOrder
                ? <><i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Placing your order…</>
                : <><i className="fa-solid fa-lock" aria-hidden="true"></i> Place order and pay {formatPrice(finalTotal)}</>}
            </button>
            {coverageProblems.length > 0 && (
              <p className="co-small co-cta-why">Choose a delivery option that reaches your state to continue.</p>
            )}
            <ul className="co-assure">
              <li><i className="fa-solid fa-lock" aria-hidden="true"></i> You’ll pay on our secure checkout page.</li>
              <li><i className="fa-solid fa-hand-holding-dollar" aria-hidden="true"></i> AgroBaba holds your payment until you confirm your order.</li>
            </ul>
          </aside>
        </div>
      </div>
    </div>
  );
}
