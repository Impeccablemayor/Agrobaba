import { Link } from 'react-router-dom';
import { formatPrice, timeAgo } from '../../lib/format';
import { formatUnitQuantity } from '../../lib/units';
import { AccountLayout } from '../../components/account/AccountLayout';
import { StatGrid } from '../../components/ui/StatGrid';
import { EmptyState } from '../../components/ui/EmptyState';
import { RowsSkeleton } from '../../components/ui/Skeleton';
import { StatusBadge, type StatusTone } from '../../components/ui/StatusBadge';
import type { QuoteRequest } from '../../types';

/** Quote status words per side: what the buyer is waiting for vs what the seller must do. */
const STATUS: Record<'buyer' | 'seller', Record<string, [string, StatusTone]>> = {
  buyer: {
    pending: ['Waiting for an offer', 'pending'], offer_sent: ['Offer to review', 'info'], accepted: ['Accepted', 'success'],
    rejected: ['You declined', 'neutral'], cancelled: ['Cancelled', 'neutral'],
  },
  seller: {
    pending: ['Needs your offer', 'pending'], offer_sent: ['Offer sent', 'info'], accepted: ['Accepted', 'success'],
    rejected: ['Declined: send a new offer', 'pending'], cancelled: ['Cancelled', 'neutral'],
  },
};

/** Shared list for "My quote requests" (buyer) and "Quote requests" (seller). */
export function QuoteList({ viewer, quotes, loading }: { viewer: 'buyer' | 'seller'; quotes: QuoteRequest[]; loading: boolean }) {
  const isBuyer = viewer === 'buyer';
  const waiting = isBuyer
    ? quotes.filter((q) => q.status === 'pending' || q.status === 'offer_sent').length
    : quotes.filter((q) => q.status === 'pending' || q.status === 'rejected').length;
  const accepted = quotes.filter((q) => q.status === 'accepted').length;

  return (
    <AccountLayout
      title={isBuyer ? 'My quote requests' : 'Quote requests'}
      description={isBuyer
        ? 'Prices you asked sellers for on listings with “price on request”.'
        : 'Buyers asking for your price on listings with “price on request”.'}
    >
      {loading ? (
        <RowsSkeleton rows={3} label="Loading quote requests…" />
      ) : (
        <>
          <StatGrid
            columns={3}
            label="Quote figures"
            stats={[
              { icon: 'fa-file-invoice-dollar', label: 'All requests', value: quotes.length },
              { icon: 'fa-hourglass-half', label: isBuyer ? 'In progress' : 'Need your offer', value: waiting, tone: !isBuyer && waiting > 0 ? 'wait' : 'default' },
              { icon: 'fa-circle-check', label: 'Accepted', value: accepted, tone: 'good' },
            ]}
          />
          {quotes.length === 0 ? (
            <EmptyState
              icon="fa-file-invoice-dollar"
              title={isBuyer ? 'No quote requests yet' : 'No quote requests yet'}
              action={isBuyer
                ? <Link to="/shop" className="btn-primary">Browse the marketplace</Link>
                : <Link to="/account/post-listing" className="btn-outline">Post a listing</Link>}
            >
              {isBuyer
                ? 'On listings marked “price on request”, use Request a quote to ask the seller for a price.'
                : 'When buyers ask for a price on your “price on request” listings, the requests show here.'}
            </EmptyState>
          ) : (
            <ul className="ds-records">
              {quotes.map((q) => {
                const latest = q.offers.length > 0 ? q.offers[q.offers.length - 1] : null;
                const [label, tone] = STATUS[viewer][q.status] ?? [q.status, 'neutral' as StatusTone];
                const needsAction = isBuyer ? q.status === 'offer_sent' : q.status === 'pending' || q.status === 'rejected';
                return (
                  <li key={q.id} className="ds-record">
                    <div className="ds-record-top">
                      <div className="ds-record-main">
                        <p className="ds-record-title"><Link to={`/account/quotes/${q.id}`}>{q.productName}</Link></p>
                        <p className="ds-record-sub">
                          {isBuyer ? `From ${q.sellerName}` : `Buyer: ${q.buyerName}`}
                          {' · '}{q.requestedQuantity ? formatUnitQuantity(q.requestedQuantity, q.productUnit) : 'quantity not given'}
                          {' · '}{timeAgo(q.createdAt)}
                        </p>
                      </div>
                      <p className="ds-record-amount">
                        {latest ? formatPrice(latest.total) : '—'}
                        <small>{latest ? 'latest offer' : 'no offer yet'}</small>
                      </p>
                    </div>
                    <div className="ds-record-chips"><StatusBadge tone={tone} label={label} /></div>
                    <div className="ds-record-actions">
                      <Link to={`/account/quotes/${q.id}`} className={needsAction ? 'btn-primary btn-sm' : 'btn-outline btn-sm'}>
                        {needsAction ? (isBuyer ? 'Review offer' : 'Send an offer') : 'View'}<span className="visually-hidden">: {q.productName}</span>
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </AccountLayout>
  );
}
