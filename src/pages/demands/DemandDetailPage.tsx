import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDemand } from '../../hooks/queries/useDemands';
import { useMyProducts } from '../../hooks/queries/useProducts';
import { respondToDemand, deleteDemand, acceptDemandResponse } from '../../lib/demands';
import { formatPrice, timeAgo, roleLabel } from '../../lib/format';
import { useAuth } from '../../contexts/AuthContext';
import { Breadcrumb } from '../../components/Breadcrumb';
import { StateCitySelect } from '../../components/StateCitySelect';
import { prefillFromUser } from '../../lib/locationSelect';
import { locationLine, type LocationSelection } from '../../lib/locations';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import type { DemandResponse } from '../../types';

const DEMAND_STATUS: Record<string, [string, string]> = {
  open: ['Open', 'chip-success'],
  matched: ['Matched', 'chip-info'],
  closed: ['Closed', 'chip-neutral'],
};

function AcceptResponseForm({ demandId, response, onAccepted, onCancel }: { demandId: string; response: DemandResponse; onAccepted: () => void; onCancel: () => void }) {
  const [quantity, setQuantity] = useState('1');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { user } = useAuth();
  const [location, setLocation] = useState<LocationSelection>(() => {
    const p = prefillFromUser(user);
    return { stateId: p.stateId ?? null, stateName: p.stateName ?? null, cityId: p.cityId ?? null, cityName: p.cityName ?? null };
  });
  const [fulfillmentType, setFulfillmentType] = useState<'SELLER_MANAGED' | 'AGROBABA_MANAGED'>('SELLER_MANAGED');
  const f = `accept-${response.id}`;

  async function handleAccept(e: FormEvent) {
    e.preventDefault();
    if (!address.trim() || !phone.trim() || !location.stateId) return;
    setSubmitting(true);
    const fullAddress = [address.trim(), locationLine(location.cityName, location.stateName)].filter(Boolean).join(', ');
    const order = await acceptDemandResponse(demandId, response.id, {
      quantity, address: fullAddress, phone, deliveryStateId: location.stateId, fulfillmentType,
    });
    setSubmitting(false);
    if (order) onAccepted();
  }

  return (
    <form onSubmit={handleAccept} className="ds-panel dm-accept" aria-label={`Accept the response from ${response.responderName}`}>
      <p className="dm-accept-intro">Accepting creates an order for this listing. You then pay for it from My orders.</p>
      <div className="form-group">
        <label htmlFor={`${f}-qty`}>Quantity</label>
        <input id={`${f}-qty`} type="number" inputMode="numeric" min="1" required value={quantity} onChange={(e) => setQuantity(e.target.value)} />
      </div>
      <div className="form-group">
        <label htmlFor={`${f}-address`}>Delivery address</label>
        <input id={`${f}-address`} type="text" required autoComplete="street-address" placeholder="Street, area, landmark" value={address} onChange={(e) => setAddress(e.target.value)} />
      </div>
      <StateCitySelect idPrefix={f} initial={prefillFromUser(user)} onChange={setLocation} required fieldClassName="form-group" stateLabel="Delivery state" />
      <div className="form-group">
        <label htmlFor={`${f}-method`}>Delivery</label>
        <select id={`${f}-method`} value={fulfillmentType} onChange={(e) => setFulfillmentType(e.target.value as 'SELLER_MANAGED' | 'AGROBABA_MANAGED')}>
          <option value="SELLER_MANAGED">The seller delivers</option>
          <option value="AGROBABA_MANAGED">AgroBaba arranges delivery</option>
        </select>
      </div>
      <div className="form-group">
        <label htmlFor={`${f}-phone`}>Phone number</label>
        <input id={`${f}-phone`} type="tel" inputMode="tel" autoComplete="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} />
      </div>
      <div className="acct-form-actions">
        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? 'Placing order…' : 'Accept and place order'}
        </button>
        <button type="button" className="btn-outline" onClick={onCancel} disabled={submitting}>Cancel</button>
      </div>
    </form>
  );
}

function ResponseCard({ demandId, response, canAccept, onAccepted }: { demandId: string; response: DemandResponse; canAccept: boolean; onAccepted: () => void }) {
  const [accepting, setAccepting] = useState(false);

  return (
    <li className="ds-record dm-response">
      <div className="ds-record-top">
        <div className="ds-record-main">
          <p className="ds-record-title">{response.responderName}</p>
          <p className="ds-record-sub">{roleLabel(response.responderRole)} · {timeAgo(response.createdAt)}</p>
        </div>
        {response.productPrice != null && <p className="ds-record-amount">{formatPrice(response.productPrice)}</p>}
      </div>
      {response.productName && (
        <p className="ds-record-note">
          <i className="fa-solid fa-tag" aria-hidden="true"></i>{' '}
          Offers: {response.productId ? <Link to={`/shop/product/${response.productId}`}>{response.productName}</Link> : response.productName}
        </p>
      )}
      <p className="dm-response-msg">{response.message}</p>

      {response.accepted ? (
        <p className="dm-accepted">
          <i className="fa-solid fa-circle-check" aria-hidden="true"></i> Accepted: order placed. <Link to="/account/my-orders">Go to my orders</Link>
        </p>
      ) : canAccept ? (
        accepting ? (
          <AcceptResponseForm demandId={demandId} response={response} onAccepted={onAccepted} onCancel={() => setAccepting(false)} />
        ) : (
          <div className="ds-record-actions">
            <button type="button" className="btn-primary btn-sm" onClick={() => setAccepting(true)}>
              Accept and order<span className="visually-hidden"> from {response.responderName}</span>
            </button>
          </div>
        )
      ) : null}
    </li>
  );
}

export default function DemandDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [price, setPrice] = useState('');
  const [message, setMessage] = useState('');
  const [productId, setProductId] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const { data: demand, isLoading: loading, refetch, isFetching } = useDemand(id);
  const { data: myProductsAll = [] } = useMyProducts();
  const myProducts = myProductsAll.filter((p) => p.status === 'active');

  if (loading && !demand) {
    return (
      <div className="section dm-page">
        <div className="container" role="status" aria-live="polite">
          <span className="visually-hidden">Loading demand…</span>
          <div className="svc-layout" aria-hidden="true">
            <div className="svc-main">
              <Skeleton width="30%" height={22} radius={999} />
              <Skeleton width="80%" height={30} />
              <Skeleton width="100%" height={90} radius={12} />
            </div>
            <div className="svc-side"><Skeleton width="100%" height={240} radius={12} /></div>
          </div>
        </div>
      </div>
    );
  }

  if (!demand) {
    return (
      <div className="section dm-page">
        <div className="container">
          <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Demand Board', href: '/demands' }, { label: 'Demand' }]} />
          <EmptyState
            icon="fa-clipboard-list"
            title="This demand isn’t available"
            action={(
              <div className="shop-empty-buttons">
                <button type="button" className="btn-outline" onClick={() => void refetch()} disabled={isFetching}>{isFetching ? 'Trying again…' : 'Try again'}</button>
                <Link to="/demands" className="btn-primary">Back to the Demand Board</Link>
              </div>
            )}
          >
            It may have been removed, or it couldn’t load. Check your connection and try again.
          </EmptyState>
        </div>
      </div>
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!message || !productId) return;
    const ok = await respondToDemand(demand!.id, { message, price, productId });
    if (ok) {
      setPrice('');
      setMessage('');
      setProductId('');
      navigate('/messages');
    }
  }

  async function handleDelete() {
    if (!demand) return;
    setDeleting(true);
    const ok = await deleteDemand(demand.id);
    setDeleting(false);
    if (ok) navigate('/demands');
  }

  const responses = demand.responses ?? [];
  const isMine = Boolean(user && String(user.id) === String(demand.buyerId));
  const st = DEMAND_STATUS[demand.status] ?? [demand.status, 'chip-neutral'];

  let side;
  if (!user) {
    side = (
      <>
        <h2 className="pd-form-title">Can you supply this?</h2>
        <p className="pd-form-intro">Sign in as a farmer, agro-dealer or service provider to respond with one of your listings.</p>
        <div className="svc-guest-actions">
          <Link to="/login" className="btn-primary">Sign in</Link>
          <Link to="/register" className="btn-outline">Create an account</Link>
        </div>
      </>
    );
  } else if (isMine) {
    side = (
      <>
        <h2 className="pd-form-title">Responses ({responses.length})</h2>
        {responses.length === 0 ? (
          <p className="pd-form-intro">This is your demand. Sellers’ responses show here as they come in, and in your Messages.</p>
        ) : (
          <ul className="ds-records">
            {responses.map((r) => (
              <ResponseCard key={r.id} demandId={demand.id} response={r} canAccept={demand.status === 'open'} onAccepted={() => { void refetch(); }} />
            ))}
          </ul>
        )}
      </>
    );
  } else if (user.role === 'buyer') {
    side = (
      <>
        <h2 className="pd-form-title">Only sellers can respond</h2>
        <p className="pd-form-intro">Farmers, agro-dealers and service providers respond to demands. You can post your own demand instead.</p>
        <Link to="/demands/new" className="btn-primary w-100">Post a demand</Link>
      </>
    );
  } else if (myProducts.length === 0) {
    side = (
      <>
        <h2 className="pd-form-title">Respond to this demand</h2>
        <p className="pd-form-intro">You respond by offering one of your live listings. Post one first, then come back.</p>
        <Link to="/account/post-listing" className="btn-primary w-100">Post a listing</Link>
      </>
    );
  } else {
    side = (
      <>
        <h2 className="pd-form-title">Respond to this demand</h2>
        <p className="pd-form-intro">Offer one of your listings. The buyer gets your message in a conversation with you.</p>
        <form className="pd-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="respond-product">Your listing</label>
            <select id="respond-product" required value={productId} onChange={(e) => setProductId(e.target.value)}>
              <option value="">Choose a listing…</option>
              {myProducts.map((p) => (
                <option key={p.id} value={p.id}>{p.name} · {p.negotiated ? 'price on request' : formatPrice(p.price ?? 0)}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="respond-price">Your price for this demand (₦) <span className="label-optional">(optional)</span></label>
            <input type="number" id="respond-price" inputMode="numeric" min="0" value={price} onChange={(e) => setPrice(e.target.value)} />
          </div>
          <div className="form-group">
            <label htmlFor="respond-message">Message to the buyer</label>
            <textarea
              id="respond-message" required rows={4} aria-describedby="respond-message-help"
              placeholder="Your quality, how much you can supply, and when you can deliver"
              value={message} onChange={(e) => setMessage(e.target.value)}
            />
            <p className="form-help" id="respond-message-help">Don’t include phone numbers or emails: messages with contact details can’t be sent.</p>
          </div>
          <button type="submit" className="btn-primary w-100">
            <i className="fa-solid fa-paper-plane" aria-hidden="true"></i> Send response
          </button>
        </form>
      </>
    );
  }

  return (
    <div className="section dm-page">
      <div className="container">
        <Breadcrumb items={[
          { label: 'Home', href: '/' },
          { label: 'Demand Board', href: '/demands' },
          { label: demand.title.length > 40 ? demand.title.slice(0, 40) + '…' : demand.title },
        ]} />

        <div className="svc-layout">
          <div className="svc-main">
            <header className="svc-head">
              <p className="pd-kicker">
                <span className={`chip ${st[1]}`}>{st[0]}</span>
                <span className="pd-kicker-cat">{demand.category}</span>
              </p>
              <h1 className="pd-title">{demand.title}</h1>
              <p className="pd-meta">
                {demand.buyerRole && <span><i className="fa-solid fa-user" aria-hidden="true"></i> Posted by a {roleLabel(demand.buyerRole).toLowerCase()}</span>}
                <span><i className="fa-solid fa-location-dot" aria-hidden="true"></i> {demand.location}</span>
                <span><i className="fa-regular fa-clock" aria-hidden="true"></i> {timeAgo(demand.createdAt)}</span>
                <span><i className="fa-solid fa-reply" aria-hidden="true"></i> {responses.length} response{responses.length !== 1 ? 's' : ''}</span>
              </p>
            </header>

            <dl className="ds-stats ds-stats-3 dm-figures">
              <div className="ds-stat is-wait"><dt>Budget</dt><dd>{formatPrice(demand.budget)}</dd></div>
              <div className="ds-stat"><dt>Quantity</dt><dd>{demand.quantity}</dd></div>
              {demand.deadline && <div className="ds-stat"><dt>Needed by</dt><dd>{new Date(demand.deadline).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}</dd></div>}
            </dl>

            <section className="pd-section" aria-labelledby="dm-details">
              <h2 id="dm-details">Details</h2>
              <p className="pd-description">{demand.description || 'No extra details.'}</p>
            </section>

            {user?.role === 'admin' && (
              <div>
                <button type="button" onClick={() => setDeleteOpen(true)} className="btn-outline acct-btn-danger">
                  <i className="fa-solid fa-trash" aria-hidden="true"></i> Delete demand (admin)
                </button>
              </div>
            )}
          </div>

          <div className="svc-side">
            <section className="svc-book" aria-label={isMine ? 'Responses' : 'Respond'}>{side}</section>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete this demand?"
        message={`"${demand?.title}" will be permanently removed along with its responses. This cannot be undone.`}
        confirmLabel="Delete demand"
        destructive
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
