import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useSalesOrders, useSellerEarnings } from '../../hooks/queries/useOrders';
import { useMyPayoutAccount } from '../../hooks/queries/useBankAccounts';
import { sellerPayoutHint } from '../../lib/bankAccounts';
import { financialStatusLabel } from '../../lib/orders';
import { useUpdateOrderStatus } from '../../hooks/mutations/useOrderMutations';
import { formatDate, formatPrice } from '../../lib/format';
import { AccountLayout } from '../../components/account/AccountLayout';
import { StatGrid, type Stat } from '../../components/ui/StatGrid';
import { FilterTabs } from '../../components/ui/FilterTabs';
import { EmptyState } from '../../components/ui/EmptyState';
import { RowsSkeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Dialog } from '../../components/ui/Dialog';
import { Notice } from '../../components/ui/Notice';
import { orderStatus, shipmentStatus } from '../../lib/statusLabels';
import { CancelOrderButton } from '../../components/CancelOrderButton';
import { SellerPartActions } from '../../components/SellerPartActions';
import {
  getMyDeliveryProfile,
  saveMyDeliveryProfile,
  getShipmentsForOrder,
  updateSellerShipmentStatus,
  confirmDelivery,
} from '../../lib/logistics';
import { showToast } from '../../lib/toastBus';
import { describeStage } from '../../lib/fulfilmentRules';
import type { Order, OrderStatus, SellerDeliveryProfile, Shipment, ShipmentStatus } from '../../types';

type Filter = 'all' | 'delivered';

export default function MySalesPage() {
  const { user } = useAuth();
  const [filter, setFilter] = useState<Filter>('all');

  const { data: sales = [], isLoading: loading } = useSalesOrders();
  // Money figures come from the backend, which counts only verified payments. An order exists
  // as soon as a buyer clicks "Place Order" - before paying - so it must never be summed here.
  const { data: earnings } = useSellerEarnings();
  const { data: payoutAccount } = useMyPayoutAccount();
  const updateStatusMutation = useUpdateOrderStatus();

  // Delivery Profile State
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileForm, setProfileForm] = useState<Partial<SellerDeliveryProfile>>({
    providesDelivery: true,
    deliveryCoverage: 'LOCAL_ONLY',
    coveredStates: '',
    baseFee: 2000,
    freeDeliveryThreshold: 50000,
    estimatedDaysMin: 1,
    estimatedDaysMax: 3,
    pickupAddress: '',
    notes: '',
  });

  // Shipment Management State
  const [activeOrderForShipment, setActiveOrderForShipment] = useState<Order | null>(null);
  const [orderShipments, setOrderShipments] = useState<Shipment[]>([]);
  const [loadingShipments, setLoadingShipments] = useState(false);
  const [selectedShipment, setSelectedShipment] = useState<Shipment | null>(null);
  const [advanceModalOpen, setAdvanceModalOpen] = useState(false);

  const [nextStatus, setNextStatus] = useState<ShipmentStatus>('READY_FOR_PICKUP');
  const [statusNote, setStatusNote] = useState('');
  const [statusLocation, setStatusLocation] = useState('');
  const [deliveryOtpInput, setDeliveryOtpInput] = useState('');
  const [receiptUrlInput, setReceiptUrlInput] = useState('');
  // Batch 5: who is carrying the goods when the seller sends them.
  const [carrierName, setCarrierName] = useState('');
  const [carrierPhone, setCarrierPhone] = useState('');
  const [trackingRef, setTrackingRef] = useState('');
  const [submittingStatus, setSubmittingStatus] = useState(false);

  // No saved profile yet (the server returns a default with no id): buyers outside the seller's
  // own state must use AgroBaba delivery until they set one up.
  const [deliveryNotSetUp, setDeliveryNotSetUp] = useState(false);

  useEffect(() => {
    if (user && user.role !== 'buyer') {
      getMyDeliveryProfile()
        .then((p) => {
          if (p) setProfileForm(p);
          setDeliveryNotSetUp(!p || p.id == null);
        })
        .catch(() => {});
    }
  }, [user]);

  if (!user) return null;

  if (user.role === 'buyer') {
    return (
      <AccountLayout title="My sales">
        <EmptyState icon="fa-coins" title="Buyers don’t have sales" action={<>
          <Link to="/account/my-orders" className="btn-primary">Go to my orders</Link>
          {' '}<Link to="/account/become-seller" className="btn-outline">Start selling</Link>
        </>}>
          Your purchases are in My orders. To sell, switch this account to a seller.
        </EmptyState>
      </AccountLayout>
    );
  }

  const isServiceProvider = user.role === 'service-provider';
  const title = isServiceProvider ? 'My earnings' : 'My sales';
  const subtitle = isServiceProvider ? 'Bookings and earnings from your services.' : 'Orders buyers placed for your listings, what to send, and your money.';

  const earningByOrder = new Map((earnings?.orders ?? []).map((e) => [String(e.orderId), e]));
  /** This seller's items on the order - an order value, not earnings. */
  /** Delivery fee the buyer already paid online for this seller's lines. */
  function myDeliveryPaid(order: Order) {
    return order.items.filter((it) => String(it.sellerId) === String(user!.id)).reduce((s, it) => s + (it.deliveryFee ?? 0), 0);
  }
  function myOrderValue(order: Order) {
    return order.items.filter((it) => String(it.sellerId) === String(user!.id)).reduce((s, it) => s + it.price * it.quantity, 0);
  }
  const money = (v: number | null | undefined) => (earnings ? formatPrice(v ?? 0) : '—');
  const toFulfill = sales.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled').length;
  const delivered = sales.filter((o) => o.status === 'delivered').length;

  // Batch 8: each kind of money on its own, never one generic "earnings" number.
  const failed = earnings?.failedPayouts ?? 0;
  const keyStats: Stat[] = [
    { icon: 'fa-naira-sign', label: 'Available for payout', value: money(earnings?.availableForPayout), tone: 'good' },
    { icon: 'fa-lock', label: 'Held', hint: 'until received and inspected', value: money(earnings?.held), tone: 'wait' },
    { icon: 'fa-chart-line', label: 'Total sales', hint: 'paid orders', value: money(earnings?.totalSales) },
    { icon: 'fa-truck', label: 'To fulfil', value: toFulfill },
  ];
  const moreStats: Stat[] = [
    { icon: 'fa-hourglass-half', label: 'Pending payment', hint: 'not earnings yet', value: money(earnings?.awaitingPayment), tone: 'muted' },
    { icon: 'fa-paper-plane', label: 'Payout on its way', value: money(earnings?.payoutProcessing) },
    { icon: 'fa-money-bill-transfer', label: 'Paid out', value: money(earnings?.paidOut) },
    { icon: 'fa-triangle-exclamation', label: 'Failed payouts',
      hint: earnings?.failedPayoutCount ? `${earnings.failedPayoutCount}, we’ll retry` : undefined,
      value: money(earnings?.failedPayouts), tone: failed > 0 ? 'bad' : 'muted' },
    { icon: 'fa-rotate-left', label: 'Refund deductions', value: money(earnings?.refundDeductions), tone: 'muted' },
    ...((earnings?.recoveryObligations ?? 0) > 0
      ? [{ icon: 'fa-scale-unbalanced', label: 'Owed back to AgroBaba', value: money(earnings?.recoveryObligations), tone: 'bad' as const }] : []),
    { icon: 'fa-cart-shopping', label: 'Paid orders', value: earnings ? earnings.paidOrderCount : '—' },
    { icon: 'fa-circle-check', label: 'Delivered', value: delivered },
  ];

  let filtered = sales;
  if (filter === 'delivered') filtered = sales.filter((o) => o.status === 'delivered');

  function handleStatusChange(orderId: string, status: OrderStatus) {
    updateStatusMutation.mutate({ orderId, status });
  }

  async function handleOpenShipmentModal(order: Order) {
    setActiveOrderForShipment(order);
    setLoadingShipments(true);
    try {
      const list = await getShipmentsForOrder(Number(order.id));
      // Filter shipments that belong to this seller
      const mine = (list || []).filter((s) => String(s.sellerId) === String(user!.id));
      setOrderShipments(mine.length > 0 ? mine : list || []);
    } catch {
      setOrderShipments([]);
    } finally {
      setLoadingShipments(false);
    }
  }

  async function handleSaveProfile() {
    setProfileLoading(true);
    try {
      await saveMyDeliveryProfile(profileForm);
      setDeliveryNotSetUp(false);
      showToast('Delivery configuration saved successfully!', 'success');
      setProfileModalOpen(false);
    } catch (e: any) {
      showToast(e.message || 'Failed to save delivery profile', 'error');
    } finally {
      setProfileLoading(false);
    }
  }

  async function handleAdvanceShipmentStatus() {
    if (!selectedShipment) return;
    setSubmittingStatus(true);
    try {
      if (nextStatus === 'DELIVERED') {
        if (!deliveryOtpInput.trim() && !receiptUrlInput.trim()) {
          showToast('Provide either the buyer delivery OTP or signed receipt image URL', 'warning');
          setSubmittingStatus(false);
          return;
        }

        if (deliveryOtpInput.trim()) {
          await confirmDelivery(selectedShipment.id, {
            proofType: 'DELIVERY_OTP',
            deliveryOtp: deliveryOtpInput.trim(),
            note: statusNote.trim() || undefined,
          });
        } else {
          await confirmDelivery(selectedShipment.id, {
            proofType: 'SIGNED_RECEIPT',
            receiptImageUrl: receiptUrlInput.trim(),
            note: statusNote.trim() || undefined,
          });
        }
      } else {
        await updateSellerShipmentStatus(selectedShipment.id, {
          status: nextStatus,
          note: statusNote.trim() || undefined,
          location: statusLocation.trim() || undefined,
          carrierName: carrierName.trim() || undefined,
          carrierPhone: carrierPhone.trim() || undefined,
          trackingRef: trackingRef.trim() || undefined,
        });
      }

      showToast('Shipment status updated!', 'success');
      setAdvanceModalOpen(false);
      resetAdvanceForm();
      if (activeOrderForShipment) {
        handleOpenShipmentModal(activeOrderForShipment);
      }
    } catch (e: any) {
      showToast(e.message || 'Failed to update shipment status', 'error');
    } finally {
      setSubmittingStatus(false);
    }
  }

  function resetAdvanceForm() {
    setNextStatus('READY_FOR_PICKUP');
    setStatusNote('');
    setStatusLocation('');
    setDeliveryOtpInput('');
    setReceiptUrlInput('');
    setCarrierName('');
    setCarrierPhone('');
    setTrackingRef('');
    setSelectedShipment(null);
  }

  const field = (id: string) => ({ id, name: id });

  return (
    <AccountLayout
      eyebrow="What you've sold"
      title={title}
      description={subtitle}
      actions={!isServiceProvider && (
        <button type="button" onClick={() => setProfileModalOpen(true)} className="btn-outline">
          <i className="fa-solid fa-truck-ramp-box" aria-hidden="true"></i> Delivery settings
        </button>
      )}
    >
      {payoutAccount && !payoutAccount.readiness.ready && (
        <Notice tone="warning" icon="fa-building-columns" title="AgroBaba can’t pay you yet"
          action={<Link to="/account/payout-account" className="btn-secondary btn-sm">Set up payout account</Link>}>
          {sellerPayoutHint(payoutAccount.readiness)}
        </Notice>
      )}

      {deliveryNotSetUp && !isServiceProvider && (
        <Notice tone="warning" icon="fa-truck-ramp-box" title="Delivery isn’t set up"
          action={<button type="button" className="btn-secondary btn-sm" onClick={() => setProfileModalOpen(true)}>Set up delivery</button>}>
          Until you do, you deliver only within your own state, and buyers elsewhere must choose AgroBaba delivery.
        </Notice>
      )}

      {loading ? (
        <RowsSkeleton rows={4} label="Loading your sales…" />
      ) : (
        <>
          <StatGrid stats={keyStats} label="Money and orders at a glance" />
          <details className="sales-more">
            <summary>All money figures</summary>
            <StatGrid stats={moreStats} label="Money breakdown" />
          </details>
          <Notice tone="info" icon="fa-shield-halved" title="How your money works">
            <p>
              Money counts only after the buyer’s payment is verified. AgroBaba holds it until the buyer confirms delivery
              and the payment has settled, then it becomes available for payout and is sent to your bank account.
              {earnings && <> Amounts are after AgroBaba’s {earnings.platformFeePercent}% commission on the sale.</>} Unpaid orders are not earnings.
            </p>
            {earnings && (earnings.refunded > 0 || earnings.underReview > 0) && (
              <p>
                {earnings.refunded > 0 && <>Refunded so far: <strong>{formatPrice(earnings.refunded)}</strong>. </>}
                {earnings.underReview > 0 && <>Under review by AgroBaba: <strong>{formatPrice(earnings.underReview)}</strong>.</>}
              </p>
            )}
            {!earnings && <p>Money figures are unavailable right now. Try again shortly.</p>}
          </Notice>

          <section className="acct-section" aria-labelledby="sales-list">
            <h2 id="sales-list">Orders for your listings</h2>
            <FilterTabs
              label="Show orders"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'All', count: sales.length },
                { value: 'delivered', label: 'Delivered', count: delivered },
              ]}
            />

            {filtered.length === 0 ? (
              <EmptyState
                icon="fa-coins"
                title={filter === 'all' ? 'No orders yet' : 'No delivered orders yet'}
                action={filter === 'all' ? <Link to="/account/post-listing" className="btn-primary">Post a listing</Link> : undefined}
              >
                {filter === 'all' ? 'When buyers order your listings, they show here.' : 'Orders show here once they’re delivered.'}
              </EmptyState>
            ) : (
              <ul className="ds-records">
                {filtered.map((order) => {
                  const vo = order.vendorOrders?.[0];
                  const earning = earningByOrder.get(order.id);
                  const stage = vo?.fulfilmentStage ? describeStage(vo, 'seller') : null;
                  const st = orderStatus(order.status);
                  const statusId = `sale-status-${order.id}`;
                  return (
                    <li key={order.id} className="ds-record">
                      <div className="ds-record-top">
                        <div className="ds-record-main">
                          <p className="ds-record-title"><span className="ds-record-ref">{vo?.vendorOrderNumber ?? order.invoiceNumber}</span></p>
                          <p className="ds-record-sub">{formatDate(order.createdAt)}</p>
                        </div>
                        <p className="ds-record-amount">
                          {formatPrice(myOrderValue(order))}
                          <small>your items</small>
                        </p>
                      </div>

                      <div className="ds-record-chips">
                        <StatusBadge tone={st.tone} label={st.label} />
                        {earning && (
                          <span className={`financial-chip fs-${earning.financialStatus.toLowerCase()}`}>{financialStatusLabel(earning)}</span>
                        )}
                      </div>

                      {stage?.label && (
                        <p className="ds-record-note"><strong>{stage.label}</strong>{stage.detail ? ` · ${stage.detail}` : ''}</p>
                      )}

                      {/* The server only sends buyer details once the payment is verified. */}
                      <div className="sales-buyer">
                        <p className="sales-buyer-name">
                          <i className="fa-solid fa-user" aria-hidden="true"></i> {order.buyerName || 'Buyer'}
                        </p>
                        <p className="ds-record-sub">{order.buyerAddress || 'Buyer and delivery details appear once the payment is confirmed.'}</p>
                        <p className="ds-record-sub">
                          {myDeliveryPaid(order) > 0
                            ? <>Delivery fee paid online: {formatPrice(myDeliveryPaid(order))}</>
                            : 'Delivery fee: paid on delivery'}
                        </p>
                      </div>

                      <div className="ds-record-actions sales-actions">
                        {order.status !== 'cancelled' && order.status !== 'delivered' && (
                          <div className="sales-status">
                            <label htmlFor={statusId}>Order status</label>
                            <select
                              id={statusId}
                              value={order.status}
                              onChange={(e) => handleStatusChange(order.id, e.target.value as OrderStatus)}
                            >
                              <option value="pending" disabled>Pending</option>
                              <option value="confirmed">Confirmed</option>
                              <option value="shipped">Shipped</option>
                              <option value="delivered">Delivered</option>
                            </select>
                          </div>
                        )}
                        <button type="button" onClick={() => handleOpenShipmentModal(order)} className="btn-outline btn-sm">
                          <i className="fa-solid fa-truck-fast" aria-hidden="true"></i> Delivery and shipping
                        </button>
                        <SellerPartActions order={order} />
                        {/* A seller may cancel only an unpaid order that contains nothing but their
                            own items (e.g. out of stock); mixed orders go to the buyer/support. */}
                        {order.status === 'pending' && order.paymentStatus !== 'SUCCESS'
                          && order.items.every((it) => String(it.sellerId) === String(user!.id)) && (
                          <CancelOrderButton orderId={order.id} invoiceNumber={order.invoiceNumber} compact />
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}

      {/* Delivery settings */}
      <Dialog
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        busy={profileLoading}
        title="Delivery settings"
        description="Where you deliver, what you charge, and where transporters collect from."
        footer={(
          <>
            <button type="button" onClick={() => setProfileModalOpen(false)} className="btn-outline" disabled={profileLoading}>Cancel</button>
            <button type="button" onClick={handleSaveProfile} disabled={profileLoading} className="btn-primary">
              {profileLoading ? 'Saving…' : 'Save delivery settings'}
            </button>
          </>
        )}
      >
        <label className="acct-check sales-provides" htmlFor="dp-provides">
          <input
            id="dp-provides" type="checkbox"
            checked={profileForm.providesDelivery ?? true}
            onChange={(e) => setProfileForm({ ...profileForm, providesDelivery: e.target.checked })}
          />
          <span>I deliver orders for my listings myself</span>
        </label>
        <div className="form-group">
          <label htmlFor="dp-coverage">Where you deliver</label>
          <select
            {...field('dp-coverage')}
            value={profileForm.deliveryCoverage || 'LOCAL_ONLY'}
            onChange={(e) => setProfileForm({ ...profileForm, deliveryCoverage: e.target.value as SellerDeliveryProfile['deliveryCoverage'] })}
          >
            <option value="LOCAL_ONLY">My own state only</option>
            <option value="SELECT_STATES">States I choose</option>
            <option value="NATIONWIDE">Nationwide</option>
          </select>
        </div>
        {profileForm.deliveryCoverage === 'SELECT_STATES' && (
          <div className="form-group">
            <label htmlFor="dp-states">States you deliver to</label>
            <input
              {...field('dp-states')} type="text" placeholder="e.g. Lagos, Ogun, Oyo, Osun" aria-describedby="dp-states-help"
              value={profileForm.coveredStates || ''}
              onChange={(e) => setProfileForm({ ...profileForm, coveredStates: e.target.value })}
            />
            <p className="form-help" id="dp-states-help">Separate states with commas.</p>
          </div>
        )}
        <div className="acct-grid-2">
          <div className="form-group">
            <label htmlFor="dp-fee">Delivery fee (₦)</label>
            <input
              {...field('dp-fee')} type="number" min="0" inputMode="numeric"
              value={profileForm.baseFee ?? ''}
              onChange={(e) => setProfileForm({ ...profileForm, baseFee: Number(e.target.value) })}
            />
          </div>
          <div className="form-group">
            <label htmlFor="dp-free">Free delivery from (₦) <span className="label-optional">(optional)</span></label>
            <input
              {...field('dp-free')} type="number" min="0" inputMode="numeric"
              value={profileForm.freeDeliveryThreshold ?? ''}
              onChange={(e) => setProfileForm({ ...profileForm, freeDeliveryThreshold: e.target.value ? Number(e.target.value) : undefined })}
            />
          </div>
        </div>
        <div className="acct-grid-2">
          <div className="form-group">
            <label htmlFor="dp-min">Delivery time from (days)</label>
            <input
              {...field('dp-min')} type="number" min="1" inputMode="numeric"
              value={profileForm.estimatedDaysMin ?? 1}
              onChange={(e) => setProfileForm({ ...profileForm, estimatedDaysMin: Number(e.target.value) })}
            />
          </div>
          <div className="form-group">
            <label htmlFor="dp-max">to (days)</label>
            <input
              {...field('dp-max')} type="number" min="1" inputMode="numeric"
              value={profileForm.estimatedDaysMax ?? 3}
              onChange={(e) => setProfileForm({ ...profileForm, estimatedDaysMax: Number(e.target.value) })}
            />
          </div>
        </div>
        <div className="form-group">
          <label htmlFor="dp-pickup">Pickup address <span className="label-optional">(farm or warehouse)</span></label>
          <textarea
            {...field('dp-pickup')} rows={2} placeholder="Where transporters can collect packed goods"
            value={profileForm.pickupAddress || ''}
            onChange={(e) => setProfileForm({ ...profileForm, pickupAddress: e.target.value })}
          />
        </div>
        <div className="form-group">
          <label htmlFor="dp-notes">Delivery notes <span className="label-optional">(optional)</span></label>
          <textarea
            {...field('dp-notes')} rows={2} placeholder="e.g. Orders after 2 pm are sent the next morning"
            value={profileForm.notes || ''}
            onChange={(e) => setProfileForm({ ...profileForm, notes: e.target.value })}
          />
        </div>
      </Dialog>

      {/* Delivery and shipping for one order */}
      <Dialog
        open={Boolean(activeOrderForShipment) && !advanceModalOpen}
        onClose={() => setActiveOrderForShipment(null)}
        size="lg"
        title={activeOrderForShipment ? <>Delivery for <span className="ds-record-ref">{activeOrderForShipment.vendorOrders?.[0]?.vendorOrderNumber ?? activeOrderForShipment.invoiceNumber}</span></> : ''}
        description={activeOrderForShipment
          ? <>Buyer: <strong>{activeOrderForShipment.buyerName || 'Buyer'}</strong> · {activeOrderForShipment.buyerAddress || 'Details appear once the payment is confirmed'}</>
          : undefined}
      >
        {loadingShipments ? (
          <p className="ds-record-sub">Loading delivery details…</p>
        ) : orderShipments.length === 0 ? (
          <p className="ds-record-sub">No package has been created for this order yet.</p>
        ) : (
          orderShipments.map((shp) => {
            const ss = shipmentStatus(shp.status);
            return (
              <div key={shp.id} className="ds-panel">
                <div className="ds-record-top">
                  <div className="ds-record-main">
                    <p className="ds-record-title"><span className="ds-record-ref">{shp.trackingNumber}</span></p>
                    <p className="ds-record-sub">{shp.fulfillmentType === 'AGROBABA_MANAGED' ? 'AgroBaba delivers' : 'You deliver'}</p>
                  </div>
                  <StatusBadge tone={ss.tone} label={ss.label} />
                </div>

                {shp.transporterName && (
                  <p className="ds-record-note"><i className="fa-solid fa-truck" aria-hidden="true"></i> Transporter: <strong>{shp.transporterName}</strong> ({shp.transporterPhone})</p>
                )}

                {shp.status !== 'DELIVERED' && (
                  <div className="ds-record-actions">
                    {shp.status === 'AWAITING_SELLER_PREPARATION' && (
                      <button type="button" className="btn-primary btn-sm"
                        onClick={() => { setSelectedShipment(shp); setNextStatus('READY_FOR_PICKUP'); setAdvanceModalOpen(true); }}>
                        Mark ready for pickup
                      </button>
                    )}
                    {shp.fulfillmentType === 'SELLER_MANAGED' && shp.status === 'READY_FOR_PICKUP' && (
                      <button type="button" className="btn-primary btn-sm"
                        onClick={() => { setSelectedShipment(shp); setNextStatus('IN_TRANSIT'); setAdvanceModalOpen(true); }}>
                        Mark as sent
                      </button>
                    )}
                    <button type="button" className="btn-outline btn-sm"
                      onClick={() => { setSelectedShipment(shp); setNextStatus('DELIVERED'); setAdvanceModalOpen(true); }}>
                      Record delivery
                    </button>
                    <button type="button" className="btn-outline btn-sm acct-btn-danger"
                      onClick={() => { setSelectedShipment(shp); setNextStatus('DELIVERY_EXCEPTION'); setAdvanceModalOpen(true); }}>
                      Report a delivery problem
                    </button>
                  </div>
                )}

                {shp.events && shp.events.length > 0 && (
                  <ol className="ds-timeline" aria-label="Recent progress">
                    {shp.events.slice(-4).reverse().map((e, idx) => (
                      <li key={idx}><time dateTime={e.createdAt}>{formatDate(e.createdAt)}</time><strong>{e.title}</strong>{e.description ? ` · ${e.description}` : ''}</li>
                    ))}
                  </ol>
                )}
              </div>
            );
          })
        )}
      </Dialog>

      {/* Update one package */}
      <Dialog
        open={advanceModalOpen && Boolean(selectedShipment)}
        onClose={() => setAdvanceModalOpen(false)}
        busy={submittingStatus}
        title={selectedShipment ? <>Update package <span className="ds-record-ref">{selectedShipment.trackingNumber}</span></> : ''}
        footer={(
          <>
            <button type="button" onClick={() => setAdvanceModalOpen(false)} className="btn-outline" disabled={submittingStatus}>Cancel</button>
            <button type="button" onClick={handleAdvanceShipmentStatus} disabled={submittingStatus} className="btn-primary">
              {submittingStatus ? 'Saving…' : 'Save update'}
            </button>
          </>
        )}
      >
        <div className="form-group">
          <label htmlFor="sh-status">New status</label>
          <select {...field('sh-status')} value={nextStatus} onChange={(e) => setNextStatus(e.target.value as ShipmentStatus)}>
            <option value="READY_FOR_PICKUP">Ready for pickup</option>
            <option value="IN_TRANSIT">Sent (on the way)</option>
            <option value="DELIVERED">Delivered (needs proof)</option>
            <option value="DELIVERY_EXCEPTION">Delivery problem or delay</option>
          </select>
        </div>

        {nextStatus === 'IN_TRANSIT' && selectedShipment?.fulfillmentType !== 'AGROBABA_MANAGED' && (
          <fieldset className="ds-panel sales-fieldset">
            <legend>Who is delivering it?</legend>
            <p className="form-help">Required: the rider, driver or courier (or “Myself”), plus a phone number or tracking reference.</p>
            <div className="form-group">
              <label htmlFor="sh-carrier">Name</label>
              <input {...field('sh-carrier')} type="text" maxLength={120} placeholder="e.g. Musa (rider), GIG Logistics, Myself"
                value={carrierName} onChange={(e) => setCarrierName(e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="sh-phone">Phone number</label>
              <input {...field('sh-phone')} type="tel" inputMode="tel" maxLength={30}
                value={carrierPhone} onChange={(e) => setCarrierPhone(e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="sh-ref">Tracking or waybill number <span className="label-optional">(if no phone)</span></label>
              <input {...field('sh-ref')} type="text" maxLength={120}
                value={trackingRef} onChange={(e) => setTrackingRef(e.target.value)} />
            </div>
          </fieldset>
        )}

        {nextStatus === 'DELIVERED' && (
          <fieldset className="ds-panel sales-fieldset">
            <legend>Proof of delivery</legend>
            <p className="form-help">Enter the buyer’s 6-digit delivery code, or a link to a photo of the signed receipt.</p>
            <div className="form-group">
              <label htmlFor="sh-otp">Buyer’s delivery code</label>
              <input {...field('sh-otp')} type="text" inputMode="numeric" maxLength={6} autoComplete="one-time-code" className="sales-otp"
                value={deliveryOtpInput} onChange={(e) => setDeliveryOtpInput(e.target.value)} />
            </div>
            <p className="sales-or" aria-hidden="true">or</p>
            <div className="form-group">
              <label htmlFor="sh-receipt">Signed receipt photo link</label>
              <input {...field('sh-receipt')} type="url" placeholder="https://…"
                value={receiptUrlInput} onChange={(e) => setReceiptUrlInput(e.target.value)} />
            </div>
          </fieldset>
        )}

        <div className="form-group">
          <label htmlFor="sh-location">Location <span className="label-optional">(optional)</span></label>
          <input {...field('sh-location')} type="text" placeholder="e.g. Ibadan depot, Mile 12 market"
            value={statusLocation} onChange={(e) => setStatusLocation(e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="sh-note">Note <span className="label-optional">(optional)</span></label>
          <textarea {...field('sh-note')} rows={2} placeholder="Packaging, driver details, anything the buyer should know"
            value={statusNote} onChange={(e) => setStatusNote(e.target.value)} />
        </div>
      </Dialog>
    </AccountLayout>
  );
}
