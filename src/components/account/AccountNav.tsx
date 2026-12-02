import { NavLink } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useMessagesBadge } from '../../contexts/MessagesContext';
import { badgeCount } from '../../lib/format';
import type { Role } from '../../types';

interface NavItem { href: string; icon: string; label: string; badge?: number; danger?: boolean; end?: boolean }
interface NavGroup { title: string; items: NavItem[] }

const POST_LABEL: Record<Role, string> = {
  farmer: 'Post produce', 'agro-dealer': 'Post a product', 'service-provider': 'Post a service', buyer: '', admin: 'Post a listing',
};

/** The account menu, grouped by job. Same destinations as the old flat list, per role. */
function accountNavGroups(role: Role, unread: number): NavGroup[] {
  const seller = role !== 'buyer';
  const sells = role === 'farmer' || role === 'agro-dealer' || role === 'admin';
  const groups: NavGroup[] = [];

  if (seller) {
    groups.push({
      title: 'Selling',
      items: [
        { href: '/account/post-listing', icon: 'fa-circle-plus', label: POST_LABEL[role] },
        { href: '/account/my-listings', icon: 'fa-list', label: role === 'service-provider' ? 'My services' : 'My listings' },
        ...(sells ? [{ href: '/account/my-sales', icon: 'fa-coins', label: 'My sales' }] : []),
        ...(sells ? [{ href: '/account/quotes/received', icon: 'fa-file-invoice-dollar', label: 'Quote requests' }] : []),
        ...(role !== 'admin' ? [
          { href: '/account/payout-account', icon: 'fa-building-columns', label: 'Payout account' },
          { href: '/account/verify', icon: 'fa-user-check', label: 'Verify account' },
        ] : []),
      ],
    });
  } else {
    groups.push({
      title: 'Selling',
      items: [{ href: '/account/become-seller', icon: 'fa-store', label: 'Start selling' }],
    });
  }

  groups.push({
    title: 'Buying',
    items: [
      { href: '/account/my-orders', icon: 'fa-box', label: 'My orders' },
      { href: '/account/my-bookings', icon: 'fa-calendar-check', label: role === 'service-provider' ? 'Bookings' : 'My bookings' },
      // Sellers can buy too (and buyers who switched to selling keep their old requests).
      ...(role !== 'admin' ? [{ href: '/account/quotes', icon: 'fa-file-invoice-dollar', label: 'My quote requests' }] : []),
      // Sellers buy too, so cart and marketplace show for every non-admin account.
      ...(role !== 'admin' ? [
        { href: '/cart', icon: 'fa-cart-shopping', label: 'My cart' },
        { href: '/shop', icon: 'fa-store', label: 'Browse the marketplace' },
      ] : []),
      { href: '/account/disputes', icon: 'fa-scale-balanced', label: 'Disputes' },
    ],
  });

  groups.push({
    title: 'Demand Board',
    items: [
      ...(seller ? [{ href: '/demands', icon: 'fa-clipboard-list', label: 'Browse demands', end: true }] : []),
      { href: '/demands/new', icon: 'fa-pen-to-square', label: 'Post a demand' },
      { href: '/demands/mine', icon: 'fa-clipboard-check', label: 'My demands' },
    ],
  });

  if (role === 'admin') {
    groups.push({
      title: 'Admin',
      items: [
        { href: '/admin/orders', icon: 'fa-receipt', label: 'Review orders' },
        { href: '/admin/flash-sales', icon: 'fa-fire', label: 'Flash sales' },
        { href: '/admin/coupons', icon: 'fa-tag', label: 'Coupons' },
        { href: '/admin/verifications', icon: 'fa-user-check', label: 'Review verifications' },
      ],
    });
  }

  groups.push({
    title: 'Account',
    items: [
      { href: '/account', icon: 'fa-user', label: 'Overview', end: true },
      { href: '/messages', icon: 'fa-comments', label: 'Messages', badge: unread },
      { href: '/account/edit', icon: 'fa-pen-to-square', label: 'Edit profile' },
      ...(role !== 'admin' ? [{ href: '/onboarding', icon: 'fa-sliders', label: 'Personalize my experience' }] : []),
      { href: '/account/change-password', icon: 'fa-lock', label: 'Change password' },
      { href: '/account/delete', icon: 'fa-trash', label: 'Delete account', danger: true },
    ],
  });
  return groups;
}

export function AccountNav({ variant = 'sidebar' }: { variant?: 'sidebar' | 'page' }) {
  const { user } = useAuth();
  const { unreadCount } = useMessagesBadge();
  if (!user) return null;
  const groups = accountNavGroups(user.role, unreadCount);
  return (
    <nav className={`acct-nav acct-nav-${variant}`} aria-label="My account">
      {groups.map((g) => (
        <div key={g.title} className="acct-nav-group">
          <h2 className="acct-nav-title">{g.title}</h2>
          <ul>
            {g.items.map((item) => (
              <li key={item.href + item.label}>
                <NavLink
                  to={item.href}
                  end={item.end ?? item.href === '/account'}
                  className={({ isActive }) => `acct-nav-link${isActive ? ' is-active' : ''}${item.danger ? ' is-danger' : ''}`}
                >
                  <i className={`fa-solid ${item.icon}`} aria-hidden="true"></i>
                  <span>{item.label}</span>
                  {item.badge ? (
                    <span className="acct-nav-badge" aria-label={`${item.badge} unread`}>{badgeCount(item.badge)}</span>
                  ) : variant === 'page' ? (
                    <i className="fa-solid fa-chevron-right acct-nav-chevron" aria-hidden="true"></i>
                  ) : null}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
