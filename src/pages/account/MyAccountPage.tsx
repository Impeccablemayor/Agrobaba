import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useMyProducts } from '../../hooks/queries/useProducts';
import { useMyOrders, useSalesOrders, useSellerEarnings } from '../../hooks/queries/useOrders';
import { useMyDemands } from '../../hooks/queries/useDemands';
import { useMyConversations } from '../../hooks/queries/useMessages';
import { useMyVerificationStatus } from '../../hooks/queries/useVerification';
import { useProviderBookings } from '../../hooks/queries/useBookings';
import { useRecommendedProducts, useMatchingDemands } from '../../hooks/queries/useHome';
import { useMyProfileStatus } from '../../hooks/queries/usePersonalization';
import { useCart } from '../../contexts/CartContext';
import { formatDate, formatPrice, roleLabel, timeAgo } from '../../lib/format';
import type { Role } from '../../types';
import { AccountLayout } from '../../components/account/AccountLayout';
import { AccountNav } from '../../components/account/AccountNav';
import { StatGrid, type Stat } from '../../components/ui/StatGrid';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Notice } from '../../components/ui/Notice';
import { EmptyState } from '../../components/ui/EmptyState';
import { RowsSkeleton } from '../../components/ui/Skeleton';
import { orderStatus } from '../../lib/statusLabels';

const QUICK_ACTIONS: Record<Role, { href: string; icon: string; label: string; style: string }[]> = {
  farmer: [
    { href: '/account/post-listing', icon: 'fa-plus', label: 'Post produce', style: 'btn-primary' },
    { href: '/account/my-listings', icon: 'fa-list', label: 'My listings', style: 'btn-outline' },
    { href: '/demands', icon: 'fa-clipboard-list', label: 'Browse demands', style: 'btn-outline' },
    { href: '/demands/new', icon: 'fa-pen', label: 'Post a demand', style: 'btn-outline' },
    { href: '/account/my-sales', icon: 'fa-coins', label: 'My sales', style: 'btn-outline' },
  ],
  'agro-dealer': [
    { href: '/account/post-listing', icon: 'fa-plus', label: 'Post a product', style: 'btn-primary' },
    { href: '/account/my-listings', icon: 'fa-list', label: 'My listings', style: 'btn-outline' },
    { href: '/demands', icon: 'fa-clipboard-list', label: 'Browse demands', style: 'btn-outline' },
    { href: '/demands/new', icon: 'fa-pen', label: 'Post a demand', style: 'btn-outline' },
    { href: '/account/my-sales', icon: 'fa-coins', label: 'My sales', style: 'btn-outline' },
  ],
  'service-provider': [
    { href: '/account/post-listing', icon: 'fa-plus', label: 'Post a service', style: 'btn-primary' },
    { href: '/account/my-listings', icon: 'fa-list', label: 'My services', style: 'btn-outline' },
    { href: '/demands', icon: 'fa-clipboard-list', label: 'Browse demands', style: 'btn-outline' },
    { href: '/demands/new', icon: 'fa-pen', label: 'Post a demand', style: 'btn-outline' },
    { href: '/account/my-bookings', icon: 'fa-calendar-check', label: 'Bookings', style: 'btn-outline' },
  ],
  buyer: [
    { href: '/demands/new', icon: 'fa-pen', label: 'Post a demand', style: 'btn-primary' },
    { href: '/shop', icon: 'fa-store', label: 'Browse the marketplace', style: 'btn-outline' },
    { href: '/account/my-orders', icon: 'fa-box', label: 'My orders', style: 'btn-outline' },
    { href: '/cart', icon: 'fa-cart-shopping', label: 'My cart', style: 'btn-outline' },
  ],
  admin: [
    { href: '/account/post-listing', icon: 'fa-plus', label: 'Post a listing', style: 'btn-primary' },
    { href: '/demands/new', icon: 'fa-pen', label: 'Post a demand', style: 'btn-outline' },
    { href: '/admin/orders', icon: 'fa-receipt', label: 'Review orders', style: 'btn-outline' },
    { href: '/admin/flash-sales', icon: 'fa-fire', label: 'Flash sales', style: 'btn-outline' },
    { href: '/admin/coupons', icon: 'fa-tag', label: 'Coupons', style: 'btn-outline' },
    { href: '/admin/verifications', icon: 'fa-user-check', label: 'Review verifications', style: 'btn-outline' },
  ],
};

export default function MyAccountPage() {
  const { user } = useAuth();
  const { count: cartCount } = useCart();

  const productsQ = useMyProducts();
  const ordersQ = useMyOrders();
  const salesQ = useSalesOrders();
  // Paid sales come from verified payments on the backend - an order alone is not a sale.
  const earningsQ = useSellerEarnings(user?.role === 'farmer' || user?.role === 'agro-dealer');
  const demandsQ = useMyDemands();
  const convsQ = useMyConversations();
  const verificationQ = useMyVerificationStatus(Boolean(user));
  const bookingsQ = useProviderBookings(user?.role === 'service-provider');
  const recommendedQ = useRecommendedProducts();
  const matchingQ = useMatchingDemands(Boolean(user) && user?.role !== 'buyer');
  const profileQ = useMyProfileStatus(Boolean(user));

  const myProducts = productsQ.data ?? [];
  const myOrders = ordersQ.data ?? [];
  const mySales = salesQ.data ?? [];
  const myDemands = demandsQ.data ?? [];
  const myConvs = convsQ.data ?? [];
  const verification = verificationQ.data;
  const myBookings = bookingsQ.data ?? [];
  const recommended = recommendedQ.data ?? [];
  const matchingDemands = matchingQ.data ?? [];
  const personalizationProfile = profileQ.data;

  // Full-page spinner only on a genuinely cold cache - cached data renders instantly
  const loading =
    productsQ.isPending && ordersQ.isPending && salesQ.isPending &&
    demandsQ.isPending && convsQ.isPending;

  if (!user) return null;
  const isSupplier = user.role !== 'buyer';
  const unread = myConvs.reduce((s, c) => s + c.unread, 0);
  // Bookings are not paid through AgroBaba yet, so a booking's quoted amount is not verified
  // revenue - show completed jobs instead of a money figure the platform can't stand behind.
  const completedBookings = myBookings.filter((b) => b.status === 'completed').length;
  const paidSales = earningsQ.data ? earningsQ.data.paidOrderCount : '—';
  const verified = verification?.verified ?? user.verified ?? false;
  const recommendedCount = recommended.length;
  const matchingDemandsCount = matchingDemands.length;
  const profileStatus = personalizationProfile?.status ?? null;

  const stats: Record<Role, Stat[]> = {
    farmer: [
      { icon: 'fa-list', label: 'Listings', value: myProducts.length },
      { icon: 'fa-coins', label: 'Paid sales', value: paidSales },
      { icon: 'fa-box', label: 'My orders', value: myOrders.length },
      { icon: 'fa-clipboard-list', label: 'My demands', value: myDemands.length },
    ],
    'agro-dealer': [
      { icon: 'fa-list', label: 'Products', value: myProducts.length },
      { icon: 'fa-coins', label: 'Paid sales', value: paidSales },
      { icon: 'fa-box', label: 'My orders', value: myOrders.length },
      { icon: 'fa-clipboard-list', label: 'My demands', value: myDemands.length },
    ],
    'service-provider': [
      { icon: 'fa-list', label: 'Services', value: myProducts.length },
      { icon: 'fa-calendar-check', label: 'Booking requests', value: myBookings.length },
      { icon: 'fa-circle-check', label: 'Completed jobs', value: completedBookings },
      { icon: 'fa-clipboard-list', label: 'My demands', value: myDemands.length },
    ],
    buyer: [
      { icon: 'fa-box', label: 'My orders', value: myOrders.length },
      { icon: 'fa-cart-shopping', label: 'In my cart', value: cartCount },
      { icon: 'fa-clipboard-list', label: 'My demands', value: myDemands.length },
      { icon: 'fa-comments', label: 'Unread messages', value: unread },
    ],
    admin: [
      { icon: 'fa-list', label: 'My listings', value: myProducts.length },
      { icon: 'fa-box', label: 'My orders', value: myOrders.length },
      { icon: 'fa-clipboard-list', label: 'My demands', value: myDemands.length },
      { icon: 'fa-user-shield', label: 'Role', value: 'Admin' },
    ],
  };
  const actions = QUICK_ACTIONS[user.role];

  // Latest orders I placed and orders for my listings, newest first (by date, not by "3d ago" text).
  // An order is not a sale until its payment is verified, and buyer names are for paid orders only,
  // so sales show as "Order for your listings" without the buyer.
  const recentActivity = [
    ...myOrders.slice(0, 5).map((o) => ({
      key: `o${o.id}`, icon: 'fa-box', text: `You ordered · ${formatPrice(o.total)}`, ref: o.invoiceNumber,
      at: o.createdAt, status: o.status, href: '/account/my-orders',
    })),
    ...mySales.slice(0, 5).map((o) => ({
      key: `s${o.id}`, icon: 'fa-coins', text: 'Order for your listings', ref: o.vendorOrders?.[0]?.vendorOrderNumber ?? o.invoiceNumber,
      at: o.createdAt, status: o.status, href: '/account/my-sales',
    })),
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 5);

  const firstName = user.name.split(' ')[0];

  return (
    <AccountLayout title="My account" hideHeader>
      <header className="acct-welcome">
        <div>
          <p className="acct-welcome-eyebrow">Your workspace</p>
          <h1>Welcome, {firstName}</h1>
          <p>
            <span className="chip chip-info">{roleLabel(user.role)}</span>
            {verified
              ? <span className="verified-chip"><i className="fa-solid fa-circle-check" aria-hidden="true"></i> Verified</span>
              : isSupplier && <Link to="/account/verify" className="acct-welcome-link">Verify your account</Link>}
            {user.joinedAt && <span className="acct-welcome-since">Member since {formatDate(user.joinedAt)}</span>}
          </p>
        </div>
        <div className="acct-welcome-actions">
          {actions.slice(0, 2).map((a, i) => (
            <Link key={a.href} to={a.href} className={i === 0 ? 'btn-primary' : 'btn-outline'}>
              <i className={`fa-solid ${a.icon}`} aria-hidden="true"></i> {a.label}
            </Link>
          ))}
        </div>
      </header>

      {loading ? (
        <RowsSkeleton rows={3} label="Loading your account overview…" />
      ) : (
        <StatGrid stats={stats[user.role]} label="Your account at a glance" />
      )}

      {profileStatus && profileStatus !== 'completed' ? (
        <Notice tone="info" icon="fa-sliders" title="Get matches for you" action={<Link to="/onboarding" className="btn-primary btn-sm">Complete my profile</Link>}>
          Tell us what you grow, sell or buy to see listings{isSupplier ? ' and buyer demands' : ''} that match you here.
        </Notice>
      ) : (
        <div className="acct-matches">
          <Link to="/shop" className="acct-match">
            <span className="acct-match-label"><i className="fa-solid fa-seedling" aria-hidden="true"></i> Listings matching your interests</span>
            <strong>{recommendedCount > 0 ? recommendedCount : 'None yet'}</strong>
          </Link>
          {isSupplier && (
            <Link to="/demands" className="acct-match">
              <span className="acct-match-label"><i className="fa-solid fa-bullseye" aria-hidden="true"></i> Buyer demands matching what you sell</span>
              <strong>{matchingDemandsCount > 0 ? matchingDemandsCount : 'None yet'}</strong>
            </Link>
          )}
        </div>
      )}

      <section className="acct-section" aria-labelledby="acct-recent">
        <h2 id="acct-recent">Recent activity</h2>
        {recentActivity.length === 0 ? (
          <EmptyState
            compact
            icon="fa-clock-rotate-left"
            title="Nothing here yet"
            action={(
              <>
                <Link to="/shop" className="btn-secondary btn-sm">Browse the marketplace</Link>
                <Link to="/demands" className="btn-outline btn-sm">View demands</Link>
              </>
            )}
          >
            Your orders{isSupplier ? ' and the orders buyers place for your listings' : ''} will show here.
          </EmptyState>
        ) : (
          <ul className="ds-records">
            {recentActivity.map((a) => {
              const s = orderStatus(a.status);
              return (
                <li key={a.key} className="ds-record acct-activity">
                  <span className="acct-activity-icon" aria-hidden="true"><i className={`fa-solid ${a.icon}`}></i></span>
                  <div className="ds-record-main">
                    <p className="ds-record-title"><Link to={a.href}>{a.text}</Link></p>
                    <p className="ds-record-sub"><span className="ds-record-ref">{a.ref}</span> · {timeAgo(a.at)}</p>
                  </div>
                  <StatusBadge tone={s.tone} label={s.label} icon={false} />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="acct-section" aria-labelledby="acct-profile">
        <div className="acct-section-head">
          <h2 id="acct-profile">Profile</h2>
          <Link to="/account/edit" className="btn-link">Edit profile</Link>
        </div>
        <dl className="ds-kv acct-profile">
          <div><dt>Name</dt><dd>{user.name}</dd></div>
          <div><dt>Email</dt><dd>{user.email}</dd></div>
          <div><dt>Phone</dt><dd>{user.contact || '—'}</dd></div>
          <div><dt>Location</dt><dd>{[user.city, user.country].filter(Boolean).join(', ') || '—'}</dd></div>
        </dl>
      </section>

      <section className="acct-section acct-overview-menu" aria-label="Account menu">
        <AccountNav variant="page" />
      </section>
    </AccountLayout>
  );
}
