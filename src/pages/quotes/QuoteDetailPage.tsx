import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuote } from '../../hooks/queries/useQuotes';
import { useAcceptOffer, useCancelQuote, useRejectOffer, useSendOffer } from '../../hooks/mutations/useQuoteMutations';
import { formatPrice, timeAgo } from '../../lib/format';
import { formatUnitQuantity } from '../../lib/units';
import { useAuth } from '../../contexts/AuthContext';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { AccountLayout } from '../../components/account/AccountLayout';
import { EmptyState } from '../../components/ui/EmptyState';
import { RowsSkeleton } from '../../components/ui/Skeleton';
import { StatusBadge, type StatusTone } from '../../components/ui/StatusBadge';
import type { QuoteOffer } from '../../types';

function SendOfferForm({ quoteId, productUnit }: { quoteId: string; productUnit: string | null }) {
  const [quantity, setQuantity] = useState('');
  const [pricePerUnit, setPricePerUnit] = useState('');
  const [deliveryFee, setDeliveryFee] = useState('');
  const [additionalFees, setAdditionalFees] = useState('');
  const [notes, setNotes] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const sendOffer = useSendOffer();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!quantity || !pricePerUnit) return;
    const result = await sendOffer.mutateAsync({ quoteId, input: {
      quantity, pricePerUnit, deliveryFee, additionalFees, notes,
      expiresAt: expiresAt ? `${expiresAt}T00:00:00` : null,
    }});
    if (result) return;
  }

  return (
    <form onSubmit={handleSubmit} className="pd-form" aria-labelledby="qd-offer-title">
      <h3 id="qd-offer-title" className="ds-subhead">Send an offer</h3>
      <div className="acct-grid-2">
        <div className="form-group">
          <label htmlFor="qd-qty">Quantity{productUnit ? <span className="label-optional"> ({productUnit})</span> : null}</label>
          <input id="qd-qty" type="number" inputMode="numeric" min="1" required value={quantity} onChange={(e) => setQuantity(e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="qd-price">Price per unit (₦)</label>
          <input id="qd-price" type="number" inputMode="decimal" min="0" step="0.01" required value={pricePerUnit} onChange={(e) => setPricePerUnit(e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="qd-delivery">Delivery fee (₦) <span className="label-optional">(optional)</span></label>
          <input id="qd-delivery" type="number" inputMode="decimal" min="0" step="0.01" value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="qd-fees">Other fees (₦) <span className="label-optional">(optional)</span></label>
          <input id="qd-fees" type="number" inputMode="decimal" min="0" step="0.01" value={additionalFees} onChange={(e) => setAdditionalFees(e.target.value)} />
        </div>
      </div>
      <p className="form-help qd-fee-note">AgroBaba’s 3% commission applies to the goods and other fees, not to delivery.</p>
      <div className="form-group">
        <label htmlFor="qd-expires">Offer valid until <span className="label-optional">(optional)</span></label>
        <input id="qd-expires" type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
      </div>
      <div className="form-group">
        <label htmlFor="qd-notes">Notes for the buyer <span className="label-optional">(optional)</span></label>
        <textarea id="qd-notes" rows={2} placeholder="Terms, delivery timing, specifications" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <button type="submit" className="btn-primary w-100" disabled={sendOffer.isPending}>
        {sendOffer.isPending ? 'Sending…' : 'Send offer'}
      </button>
    </form>
  );
}

function OfferRow({ offer, isLatest }: { offer: QuoteOffer; isLatest: boolean }) {
  const expired = offer.expiresAt ? new Date(offer.expiresAt).getTime() < Date.now() : false;
  return (
    <li className={`ds-record qd-offer${isLatest ? ' is-latest' : ''}`}>
      <div className="ds-record-top">
        <div className="ds-record-main">
          <p className="ds-record-title">{formatUnitQuantity(offer.quantity, null)} × {formatPrice(offer.pricePerUnit)}</p>
          <p className="ds-record-sub">
            {isLatest ? 'Latest offer · ' : ''}{timeAgo(offer.createdAt)}
          </p>
        </div>
        <p className="ds-record-amount">{formatPrice(offer.total)}<small>total</small></p>
      </div>
      <dl className="ds-kv qd-breakdown">
        <div><dt>Goods</dt><dd>{formatPrice(offer.quantity * offer.pricePerUnit)}</dd></div>
        {offer.deliveryFee > 0 && <div><dt>Delivery</dt><dd>{formatPrice(offer.deliveryFee)}</dd></div>}
        {offer.additionalFees > 0 && <div><dt>Other fees</dt><dd>{formatPrice(offer.additionalFees)}</dd></div>}
      </dl>
      {offer.notes && <p className="dm-response-msg">{offer.notes}</p>}
      {offer.expiresAt && (
        <p className={`ds-record-note${expired ? ' qd-expired' : ''}`}>
          <i className="fa-regular fa-clock" aria-hidden="true"></i> {expired ? 'Expired' : 'Valid until'} {new Date(offer.expiresAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}
        </p>
      )}
    </li>
  );
}

export default function QuoteDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [cancelOpen, setCancelOpen] = useState(false);

  const { data: quote, isLoading: loading } = useQuote(id);
  const acceptOffer = useAcceptOffer();
  const rejectOffer = useRejectOffer();
  const cancelQuote = useCancelQuote();

  if (loading && !quote) {
    return (
      <AccountLayout title="Quote request">
        <RowsSkeleton rows={3} label="Loading quote request…" />
      </AccountLayout>
    );
  }

  if (!quote) {
    return (
      <AccountLayout title="Quote request">
        <EmptyState icon="fa-file-invoice-dollar" title="Quote request not found" action={<Link to="/account/quotes" className="btn-primary">My quote requests</Link>}>
          It may belong to another account, or it couldn’t load.
        </EmptyState>
      </AccountLayout>
    );
  }

  const isBuyer = !!user && String(user.id) === String(quote.buyerId);
  const isSeller = !!user && String(user.id) === String(quote.sellerId);
  const latestOffer = quote.offers.length > 0 ? quote.offers[quote.offers.length - 1] : null;
  const canSendOffer = isSeller && ['pending', 'offer_sent', 'rejected'].includes(quote.status);
  const canDecide = isBuyer && quote.status === 'offer_sent';
  const canCancel = (isBuyer || isSeller) && quote.status !== 'accepted' && quote.status !== 'cancelled' && quote.status !== 'rejected';

  const STATUS: Record<string, [string, StatusTone]> = {
    pending: [isSeller ? 'Needs your offer' : 'Waiting for an offer', 'pending'],
    offer_sent: [isSeller ? 'Offer sent' : 'Offer to review', 'info'],
    accepted: ['Accepted', 'success'],
    rejected: ['Offer declined', 'neutral'],
    cancelled: ['Cancelled', 'neutral'],
  };
  const [statusLabel, statusTone] = STATUS[quote.status] ?? [quote.status, 'neutral' as StatusTone];

  async function handleAccept() {
    const accepted = await acceptOffer.mutateAsync(quote!.id);
    if (accepted) navigate('/cart');
  }

  async function handleReject() {
    await rejectOffer.mutateAsync(quote!.id);
  }

  async function handleCancel() {
    if (!quote) return;
    const result = await cancelQuote.mutateAsync(quote.id);
    if (result) setCancelOpen(false);
  }

  let side;
  if (!user) {
    side = (
      <>
        <h2 className="pd-form-title">Sign in to continue</h2>
        <Link to="/login" className="btn-primary w-100">Sign in</Link>
      </>
    );
  } else if (isSeller) {
    side = (
      <>
        <h2 className="pd-form-title">Your offer</h2>
        {quote.status === 'accepted' ? (
          <p className="pd-form-intro">The buyer accepted your offer. It’s in their cart at the agreed price; you’ll see the order in My sales once they pay.</p>
        ) : quote.status === 'cancelled' ? (
          <p className="pd-form-intro">This quote request was cancelled.</p>
        ) : canSendOffer ? (
          <>
            <p className="pd-form-intro">
              {quote.status === 'rejected' ? 'The buyer declined your last offer. You can send a new one.'
                : quote.status === 'offer_sent' ? 'Waiting for the buyer. You can still send an updated offer.'
                : 'Send the buyer your price for this request.'}
            </p>
            <SendOfferForm quoteId={quote.id} productUnit={quote.productUnit} />
          </>
        ) : (
          <p className="pd-form-intro">Waiting for the buyer’s decision.</p>
        )}
      </>
    );
  } else if (isBuyer) {
    side = (
      <>
        <h2 className="pd-form-title">Your request</h2>
        {quote.status === 'accepted' ? (
          <>
            <p className="pd-form-intro">You accepted this offer. It’s in your cart at the agreed price, ready to check out.</p>
            <Link to="/cart" className="btn-primary w-100"><i className="fa-solid fa-cart-shopping" aria-hidden="true"></i> Go to cart</Link>
          </>
        ) : quote.status === 'cancelled' ? (
          <p className="pd-form-intro">This quote request was cancelled.</p>
        ) : quote.status === 'rejected' ? (
          <p className="pd-form-intro">You declined the offer. The seller may send a new one.</p>
        ) : canDecide && latestOffer ? (
          <>
            <p className="pd-form-intro">
              The latest offer is <strong>{formatPrice(latestOffer.total)}</strong> in total. Accepting adds it to your cart at this price; you then pay at checkout.
            </p>
            <div className="acct-form-actions qd-decide">
              <button type="button" onClick={handleAccept} disabled={acceptOffer.isPending} className="btn-primary">
                {acceptOffer.isPending ? 'Accepting…' : 'Accept offer'}
              </button>
              <button type="button" onClick={handleReject} disabled={rejectOffer.isPending} className="btn-outline">
                Decline
              </button>
            </div>
          </>
        ) : (
          <p className="pd-form-intro">Waiting for the seller to send an offer. You’ll get a notification.</p>
        )}
      </>
    );
  } else {
    side = <p className="pd-form-intro">You don’t have access to this quote request.</p>;
  }

  return (
    <AccountLayout
      title="Quote request"
      crumbs={[{ label: isSeller ? 'Quote requests' : 'My quote requests', href: isSeller ? '/account/quotes/received' : '/account/quotes' }]}
      hideHeader
    >
      <div className="svc-layout qd-layout">
        <div className="svc-main">
          <header className="svc-head">
            <p className="pd-kicker"><StatusBadge tone={statusTone} label={statusLabel} /></p>
            <h1 className="pd-title"><Link to={`/shop/product/${quote.productId}`} className="qd-product-link">{quote.productName}</Link></h1>
            <p className="pd-meta">
              <span>{isSeller ? `Buyer: ${quote.buyerName}` : `Seller: ${quote.sellerName}`}</span>
              <span><i className="fa-regular fa-clock" aria-hidden="true"></i> Requested {timeAgo(quote.createdAt)}</span>
            </p>
          </header>

          <dl className="ds-kv qd-request">
            <div><dt>Quantity asked for</dt><dd>{quote.requestedQuantity ? formatUnitQuantity(quote.requestedQuantity, quote.productUnit) : 'Not given'}</dd></div>
            {quote.deliveryLocation && <div><dt>Deliver to</dt><dd>{quote.deliveryLocation}</dd></div>}
          </dl>

          {quote.buyerNotes && (
            <section className="pd-section" aria-labelledby="qd-notes-title">
              <h2 id="qd-notes-title">Buyer’s notes</h2>
              <p className="pd-description">{quote.buyerNotes}</p>
            </section>
          )}

          <section className="pd-section" aria-labelledby="qd-offers-title">
            <h2 id="qd-offers-title">Offers ({quote.offers.length})</h2>
            {quote.offers.length === 0 ? (
              <p className="pd-muted">No offers yet.</p>
            ) : (
              <ul className="ds-records">
                {[...quote.offers].reverse().map((o) => <OfferRow key={o.id} offer={o} isLatest={o.id === latestOffer?.id} />)}
              </ul>
            )}
          </section>

          {canCancel && (
            <div>
              <button type="button" onClick={() => setCancelOpen(true)} disabled={cancelQuote.isPending} className="btn-outline acct-btn-danger">
                Cancel this request
              </button>
            </div>
          )}
        </div>

        <div className="svc-side">
          <section className="svc-book" aria-label={isSeller ? 'Your offer' : 'Your request'}>{side}</section>
        </div>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        title="Cancel this quote request?"
        message={isSeller
          ? 'The buyer will be told you can’t take this request. This cannot be undone.'
          : 'The seller will be told you’re no longer interested. This cannot be undone.'}
        confirmLabel="Cancel request"
        destructive
        busy={cancelQuote.isPending}
        onConfirm={handleCancel}
        onCancel={() => setCancelOpen(false)}
      />
    </AccountLayout>
  );
}
