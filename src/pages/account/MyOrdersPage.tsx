import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getOrderById } from '../../lib/orders';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useMyOrders } from '../../hooks/queries/useOrders';
import { beginCheckout } from '../../lib/payments';
import { createReview } from '../../lib/reviews';
import { formatDate, formatPrice } from '../../lib/format';
import { AccountLayout } from '../../components/account/AccountLayout';
import { StatGrid } from '../../components/ui/StatGrid';
import { FilterTabs } from '../../components/ui/FilterTabs';
import { EmptyState } from '../../components/ui/EmptyState';
import { RowsSkeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Dialog } from '../../components/ui/Dialog';
import { Notice } from '../../components/ui/Notice';
import { orderStatus, paymentStatus, shipmentStatus } from '../../lib/statusLabels';
import { CancelOrderButton } from '../../components/CancelOrderButton';
import { getShipmentsForOrder, confirmDelivery } from '../../lib/logistics';
import { showToast } from '../../lib/toastBus';
import type { Order, Shipment } from '../../types';
import { VendorOrdersList } from '../../components/VendorOrdersList';
import { describeShortfall } from '../../lib/disputeRules';

type Filter = 'all' | 'delivered';

function isUnpaid(order: Order): boolean {
  return order.status !== 'cancelled' && order.paymentStatus !== 'SUCCESS';
}

function ReviewForm({ orderId, productId, onSubmitted }: { orderId: string; productId: string; onSubmitted: () => void }) {
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    if (rating < 1) return;
    setSubmitting(true);
    const result = await createReview({ orderId, productId, rating, comment: comment.trim() || undefined });
    setSubmitting(false);
    if (result) onSubmitted();
  }

  return (
    <div className="ds-panel orders-review">
      <fieldset className="orders-stars">
        <legend>Your rating</legend>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setRating(n)}
            onMouseEnter={() => setHoverRating(n)}
            onMouseLeave={() => setHoverRating(0)}
            aria-label={`${n} star${n > 1 ? 's' : ''}`}
            aria-pressed={rating === n}
          >
            <i className={`fa-star ${n <= (hoverRating || rating) ? 'fa-solid' : 'fa-regular'}`} aria-hidden="true"></i>
          </button>
        ))}
      </fieldset>
      <div className="form-group">
        <label htmlFor={`review-${productId}`}>Comment <span className="label-optional">(optional)</span></label>
        <textarea id={`review-${productId}`} value={comment} onChange={(e) => setComment(e.target.value)} rows={2} />
      </div>
      <button type="button" className="btn-primary btn-sm" disabled={rating < 1 || submitting} onClick={handleSubmit}>
        {submitting ? 'Sending…' : 'Send review'}
      </button>
    </div>
  );
}

export default function MyOrdersPage() {
  const { user } = useAuth();
  const [filter, setFilter] = useState<Filter>('all');
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [reviewedProductIds, setReviewedProductIds] = useState<Set<string>>(new Set());
  const [reviewingProductId, setReviewingProductId] = useState<string | null>(null);
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null);
  const [orderShipments, setOrderShipments] = useState<Shipment[]>([]);
  const [loadingShipments, setLoadingShipments] = useState(false);
  const [confirmingShipmentId, setConfirmingShipmentId] = useState<number | null>(null);

  const { data: orders = [], isLoading: loading } = useMyOrders();
  const queryClient = useQueryClient();

  if (!user) return null;

  async function handlePay(orderId: string) {
    setPayingOrderId(orderId);
    await beginCheckout(orderId);
    setPayingOrderId(null);
  }

  async function handleOpenOrder(order: Order) {
    setActiveOrder(order);
    setLoadingShipments(true);
    try {
      const list = await getShipmentsForOrder(Number(order.id));
      setOrderShipments(list || []);
    } catch {
      setOrderShipments([]);
    } finally {
      setLoadingShipments(false);
    }
  }

  async function handleConfirmDelivery(shipmentId: number, collected = false) {
    if (!window.confirm(collected ? 'Did you collect all the items in this package yourself?' : 'Have you received all the items in this package?')) return;
    setConfirmingShipmentId(shipmentId);
    try {
      const updated = await confirmDelivery(shipmentId, { proofType: 'BUYER_CONFIRMATION', collected });
      showToast('Thank you! You can now check your goods; report a problem if anything is wrong.', 'success');
      setOrderShipments((prev) => prev.map((s) => (s.id === shipmentId ? updated : s)));
      // Receipt starts the inspection period: refresh each seller's stage and deadline.
      if (activeOrder) {
        const fresh = await getOrderById(String(activeOrder.id));
        if (fresh) setActiveOrder(fresh);
      }
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
    } catch (e: any) {
      showToast(e.message || 'Failed to confirm delivery', 'error');
    } finally {
      setConfirmingShipmentId(null);
    }
  }

  const inTransit = orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled').length;
  const delivered = orders.filter((o) => o.status === 'delivered').length;
  // Only money actually received counts as spent - an order exists before it is paid, and
  // failed/abandoned checkouts or fully refunded payments are not spending.
  const PAID_STATUSES = ['SUCCESS', 'REFUND_PENDING', 'PARTIALLY_REFUNDED'];
  const totalSpent = orders
    .filter((o) => o.paymentStatus != null && PAID_STATUSES.includes(o.paymentStatus))
    .reduce((s, o) => s + o.total, 0);

  const unpaidCount = orders.filter(isUnpaid).length;
  const closeOrder = () => { setActiveOrder(null); setReviewingProductId(null); };

  let filtered = orders;
  if (filter === 'delivered') filtered = orders.filter((o) => o.status === 'delivered');

  return (
    <AccountLayout
      eyebrow="What you've bought"
      title="My orders"
      description="Everything you’ve ordered, its payment and where each seller’s part is."
      actions={<Link to="/shop" className="btn-outline">Continue shopping</Link>}
    >
      {loading ? (
        <RowsSkeleton rows={4} label="Loading your orders…" />
      ) : (
        <>
          <StatGrid
            label="Order figures"
            stats={[
              { icon: 'fa-box', label: 'All orders', value: orders.length },
              { icon: 'fa-truck', label: 'On the way', value: inTransit },
              { icon: 'fa-circle-check', label: 'Delivered', value: delivered, tone: 'good' },
              { icon: 'fa-naira-sign', label: 'Paid so far', value: formatPrice(totalSpent) },
            ]}
          />

          {unpaidCount > 0 && (
            <Notice tone="warning" icon="fa-credit-card" title={`${unpaidCount} order${unpaidCount > 1 ? 's are' : ' is'} not paid yet`}>
              Sellers only prepare an order once the payment is confirmed. Pay from the order below, or cancel it if you changed your mind.
            </Notice>
          )}

          <FilterTabs
            label="Show orders"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All', count: orders.length },
              { value: 'delivered', label: 'Delivered', count: delivered },
            ]}
          />

          {filtered.length === 0 ? (
            <EmptyState
              icon="fa-box-open"
              title={filter === 'all' ? 'No orders yet' : 'No delivered orders yet'}
              action={filter === 'all'
                ? <Link to="/shop" className="btn-primary">Browse the marketplace</Link>
                : <button type="button" className="btn-outline" onClick={() => setFilter('all')}>Show all orders</button>}
            >
              {filter === 'all' ? 'When you buy from the shop, your orders and their delivery show here.' : 'Orders show here once they’re delivered.'}
            </EmptyState>
          ) : (
            <ul className="ds-records">
              {filtered.map((order) => {
                const itemCount = order.items ? order.items.reduce((s, it) => s + it.quantity, 0) : 0;
                const unpaid = isUnpaid(order);
                const st = orderStatus(order.status);
                const pay = paymentStatus(order);
                const sellers = new Set(order.items.map((it) => it.sellerName)).size;
                const firstName = order.items[0]?.name;
                return (
                  <li key={order.id} className="ds-record">
                    <div className="ds-record-top">
                      <div className="ds-record-main">
                        <p className="ds-record-title">
                          {firstName ?? 'Order'}{order.items.length > 1 ? ` and ${order.items.length - 1} more` : ''}
                        </p>
                        <p className="ds-record-sub">
                          <span className="ds-record-ref">{order.invoiceNumber}</span> · {formatDate(order.createdAt)} · {itemCount} item{itemCount !== 1 ? 's' : ''}
                          {sellers > 1 ? ` from ${sellers} sellers` : ''}
                        </p>
                      </div>
                      <p className="ds-record-amount">
                        {formatPrice(order.total)}
                        <small>{(order.deliveryFeeTotal ?? 0) > 0 ? `incl. ${formatPrice(order.deliveryFeeTotal ?? 0)} delivery` : 'delivery paid on arrival'}</small>
                      </p>
                    </div>
                    <div className="ds-record-chips">
                      <StatusBadge tone={st.tone} label={st.label} />
                      <StatusBadge tone={pay.tone} label={pay.label} />
                    </div>
                    <div className="ds-record-actions">
                      {unpaid && (
                        <button
                          type="button"
                          onClick={() => handlePay(order.id)}
                          disabled={payingOrderId === order.id}
                          className="btn-primary btn-sm"
                        >
                          {payingOrderId === order.id
                            ? <><i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Opening checkout…</>
                            : <>Pay {formatPrice(order.total)}</>}
                        </button>
                      )}
                      <button type="button" onClick={() => handleOpenOrder(order)} className="btn-outline btn-sm">
                        View details<span className="visually-hidden"> of order {order.invoiceNumber}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      <Dialog
        open={Boolean(activeOrder)}
        onClose={closeOrder}
        size="lg"
        title={activeOrder ? <>Order <span className="ds-record-ref">{activeOrder.invoiceNumber}</span></> : ''}
        description={activeOrder ? `Placed ${formatDate(activeOrder.createdAt)}` : undefined}
      >
        {activeOrder && (
          <>
            <dl className="ds-kv">
              <div><dt>Payment</dt><dd><StatusBadge {...paymentStatus(activeOrder)} /></dd></div>
              <div><dt>Order status</dt><dd><StatusBadge {...orderStatus(activeOrder.status)} /></dd></div>
              <div><dt>Total</dt><dd>{formatPrice(activeOrder.total)}</dd></div>
            </dl>

            {isUnpaid(activeOrder) && (
              <Notice tone="warning" icon="fa-credit-card">
                This order hasn’t been paid yet. Sellers only prepare it once the payment is confirmed.
              </Notice>
            )}

            <h3 className="ds-subhead">Delivery</h3>
            {loadingShipments ? (
              <p className="ds-record-sub">Loading delivery updates…</p>
            ) : orderShipments.length === 0 ? (
              <p className="ds-record-sub">Delivery is being arranged. Tracking details show here once a package is prepared.</p>
            ) : (
              orderShipments.map((shp) => {
                const ss = shipmentStatus(shp.status);
                return (
                  <div key={shp.id} className="ds-panel">
                    <div className="ds-record-top">
                      <div className="ds-record-main">
                        <p className="ds-record-title"><span className="ds-record-ref">{shp.trackingNumber}</span></p>
                        <p className="ds-record-sub">{shp.fulfillmentType === 'AGROBABA_MANAGED' ? 'Delivered by AgroBaba' : 'Sent by the seller'}</p>
                      </div>
                      <StatusBadge tone={ss.tone} label={ss.label} />
                    </div>

                    {shp.deliveryOtp && shp.status !== 'DELIVERED' && (
                      <div className="orders-code">
                        <p className="orders-code-label"><i className="fa-solid fa-key" aria-hidden="true"></i> Your delivery code</p>
                        <span className="ds-code">{shp.deliveryOtp}</span>
                        <p className="form-help">Give this code to the person delivering only after you’ve checked your goods.</p>
                      </div>
                    )}

                    {shp.status !== 'DELIVERED' && (
                      <div className="ds-record-actions">
                        <button
                          type="button"
                          onClick={() => handleConfirmDelivery(shp.id)}
                          disabled={confirmingShipmentId === shp.id}
                          className="btn-primary btn-sm"
                        >
                          {confirmingShipmentId === shp.id ? 'Confirming…' : <><i className="fa-solid fa-circle-check" aria-hidden="true"></i> I received this package</>}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmDelivery(shp.id, true)}
                          disabled={confirmingShipmentId === shp.id}
                          className="btn-outline btn-sm"
                        >
                          I collected it myself
                        </button>
                      </div>
                    )}

                    {shp.events && shp.events.length > 0 && (
                      <ol className="ds-timeline" aria-label="Recent progress">
                        {shp.events.slice(-3).reverse().map((e, idx) => (
                          <li key={idx}><time dateTime={e.createdAt}>{formatDate(e.createdAt)}</time><strong>{e.title}</strong>{e.description ? ` · ${e.description}` : ''}</li>
                        ))}
                      </ol>
                    )}
                  </div>
                );
              })
            )}

            {(activeOrder.vendorOrders?.length ?? 0) > 0 && (
              <>
                <h3 className="ds-subhead">{(activeOrder.vendorOrders?.length ?? 0) > 1 ? 'Each seller’s part' : 'Progress'}</h3>
                <p className="ds-record-sub orders-parts-note">
                  {(activeOrder.vendorOrders?.length ?? 0) > 1 ? 'You paid once. Each seller prepares and sends their part separately. ' : ''}
                  After you receive your goods you have time to check them before the seller is paid.
                </p>
                <VendorOrdersList vendorOrders={activeOrder.vendorOrders ?? []} viewer="buyer"
                  onChanged={(u) => {
                    setActiveOrder((o) => o ? { ...o, vendorOrders: (o.vendorOrders ?? []).map((x) => (x.id === u.id ? u : x)) } : o);
                    void queryClient.invalidateQueries({ queryKey: ['orders'] });
                  }} />
              </>
            )}

            <h3 className="ds-subhead">Items</h3>
            <ul className="orders-items">
              {activeOrder.items.map((item) => (
                <li key={item.id}>
                  <div className="ds-record-top">
                    <div className="ds-record-main">
                      <p className="ds-record-title">{item.name}</p>
                      <p className="ds-record-sub">{item.quantity.toLocaleString()} × {formatPrice(item.price)} · from {item.sellerName}</p>
                      {describeShortfall(item) && (
                        <p className="ds-record-note"><i className="fa-solid fa-circle-info" aria-hidden="true"></i> {describeShortfall(item)}</p>
                      )}
                    </div>
                    <p className="ds-record-amount">{formatPrice(item.price * item.quantity)}</p>
                  </div>

                  {(activeOrder.status === 'delivered'
                    || activeOrder.vendorOrders?.find((v) => v.id === item.vendorOrderId)?.status === 'delivered') && (
                    reviewedProductIds.has(item.productId) ? (
                      <p className="orders-reviewed"><i className="fa-solid fa-circle-check" aria-hidden="true"></i> Thanks for your review</p>
                    ) : reviewingProductId === item.productId ? (
                      <ReviewForm
                        orderId={activeOrder.id}
                        productId={item.productId}
                        onSubmitted={() => {
                          setReviewedProductIds((prev) => new Set(prev).add(item.productId));
                          setReviewingProductId(null);
                        }}
                      />
                    ) : (
                      <button type="button" className="btn-outline btn-sm orders-review-btn" onClick={() => setReviewingProductId(item.productId)}>
                        <i className="fa-solid fa-star" aria-hidden="true"></i> Review {item.name}
                      </button>
                    )
                  )}
                </li>
              ))}
            </ul>

            <div className="orders-total">
              <span>Total</span>
              <strong>{formatPrice(activeOrder.total)}</strong>
            </div>

            {isUnpaid(activeOrder) && (
              <button
                type="button"
                className="btn-primary w-100"
                disabled={payingOrderId === activeOrder.id}
                onClick={() => handlePay(activeOrder.id)}
              >
                {payingOrderId === activeOrder.id
                  ? <><i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Opening checkout…</>
                  : <>Pay {formatPrice(activeOrder.total)}</>}
              </button>
            )}
            {/* Only an unpaid, still-pending order can be cancelled by the buyer; paid orders are
                refunded through AgroBaba support (the backend enforces the same rule). */}
            {activeOrder.status === 'pending' && activeOrder.paymentStatus !== 'SUCCESS' && (
              <div className="orders-cancel">
                <CancelOrderButton
                  orderId={activeOrder.id}
                  invoiceNumber={activeOrder.invoiceNumber}
                  onCancelled={() => setActiveOrder(null)}
                />
              </div>
            )}
          </>
        )}
      </Dialog>
    </AccountLayout>
  );
}
