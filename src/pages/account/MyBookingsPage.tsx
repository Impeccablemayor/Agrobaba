import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useMyBookings, useProviderBookings } from '../../hooks/queries/useBookings';
import { formatDate, formatPrice } from '../../lib/format';
import { bookingStatus } from '../../lib/statusLabels';
import { AccountLayout } from '../../components/account/AccountLayout';
import { EmptyState } from '../../components/ui/EmptyState';
import { RowsSkeleton } from '../../components/ui/Skeleton';
import { StatusBadge } from '../../components/ui/StatusBadge';
import type { ServiceBooking } from '../../types';

function BookingCard({ booking, otherParty, otherPartyRole, onOpen }: {
  booking: ServiceBooking; otherParty: string; otherPartyRole: string; onOpen: () => void;
}) {
  const s = bookingStatus(booking.status);
  return (
    <li className="ds-record">
      <div className="ds-record-top">
        <div className="ds-record-main">
          <p className="ds-record-title">{booking.serviceName}</p>
          <p className="ds-record-sub">{otherPartyRole}: {otherParty} · Preferred date {formatDate(booking.scheduledDate)}</p>
        </div>
        <p className="ds-record-amount">
          {booking.quotedAmount != null ? formatPrice(booking.quotedAmount) : '—'}
          <small>{booking.quotedAmount != null ? 'quoted' : 'no price yet'}</small>
        </p>
      </div>
      <div className="ds-record-chips"><StatusBadge tone={s.tone} label={s.label} /></div>
      <div className="ds-record-actions">
        <button type="button" className="btn-outline btn-sm" onClick={onOpen}>
          <i className="fa-regular fa-comments" aria-hidden="true"></i> Open conversation<span className="visually-hidden"> about {booking.serviceName}</span>
        </button>
      </div>
    </li>
  );
}

export default function MyBookingsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isProvider = user?.role === 'service-provider' || user?.role === 'admin';
  const { data: myBookings = [], isLoading: loadingMine } = useMyBookings();
  const { data: providerBookings = [], isLoading: loadingProvider } = useProviderBookings();
  const loading = loadingMine || (isProvider && loadingProvider);

  if (!user) return null;

  function openChat(booking: ServiceBooking, partnerId: string, partnerName: string) {
    navigate(`/messages/${partnerId}?partnerName=${encodeURIComponent(partnerName)}&bookingId=${booking.id}`);
  }

  const requests = isProvider && (
    <section className="acct-section" aria-labelledby="bk-received">
      <h2 id="bk-received">Requests for my services</h2>
      {providerBookings.length === 0 ? (
        <EmptyState compact icon="fa-inbox" title="No booking requests yet">
          When customers request one of your services, it shows here and in Messages.
        </EmptyState>
      ) : (
        <ul className="ds-records">
          {providerBookings.map((b) => (
            <BookingCard key={b.id} booking={b} otherParty={b.customerName} otherPartyRole="Customer" onOpen={() => openChat(b, b.customerId, b.customerName)} />
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <AccountLayout
      title={isProvider ? 'Bookings' : 'My bookings'}
      description={isProvider
        ? 'Requests for your services, and services you’ve booked from others. You agree the details in Messages.'
        : 'Services you’ve asked to book. You agree the details and price with the provider in Messages.'}
    >
      {loading ? (
        <RowsSkeleton rows={3} label="Loading your bookings…" />
      ) : (
        <>
          {requests}
          <section className={isProvider ? 'acct-section' : undefined} aria-labelledby="bk-mine">
            <h2 id="bk-mine" className={isProvider ? undefined : 'visually-hidden'}>Services I’ve booked</h2>
            {myBookings.length === 0 ? (
              <EmptyState
                compact={isProvider}
                icon="fa-calendar-check"
                title="No bookings yet"
                action={<Link to="/shop" className="btn-primary">Find a service</Link>}
              >
                Book tractor hire, vet visits, land clearing and more from the shop.
              </EmptyState>
            ) : (
              <ul className="ds-records">
                {myBookings.map((b) => (
                  <BookingCard key={b.id} booking={b} otherParty={b.providerName} otherPartyRole="Provider" onOpen={() => openChat(b, b.providerId, b.providerName)} />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </AccountLayout>
  );
}
