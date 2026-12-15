import { useEffect, useState, type FormEvent } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { NotificationBell } from './NotificationBell';
import { ConfirmDialog } from '../ConfirmDialog';
import { useQuery } from '@tanstack/react-query';
import { canOpen, getAdminMe, PAGE_PERMISSION } from '../../lib/adminAccess';
import { EmptyState } from '../ui/EmptyState';

interface NavItem {
  to: string;
  icon: string;
  label: string;
  isActive: (pathname: string, search: string) => boolean;
}

/** Grouped by job (redesign Batch 1). Same 25 routes and permission checks as before. */
const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Overview & people',
    items: [
      { to: '/admin', icon: 'fa-gauge', label: 'Overview', isActive: (p) => p === '/admin' },
      { to: '/admin/users', icon: 'fa-users', label: 'Users', isActive: (p) => p.startsWith('/admin/users') },
      { to: '/admin/team', icon: 'fa-people-group', label: 'Admin team', isActive: (p) => p === '/admin/team' },
      { to: '/admin/activity', icon: 'fa-clock-rotate-left', label: 'Admin activity', isActive: (p) => p === '/admin/activity' },
      { to: '/admin/emails', icon: 'fa-envelope', label: 'Email logs', isActive: (p) => p.startsWith('/admin/emails') },
    ],
  },
  {
    title: 'Listings & requests',
    items: [
      { to: '/admin/products', icon: 'fa-boxes-stacked', label: 'Products', isActive: (p) => p.startsWith('/admin/products') },
      { to: '/admin/categories', icon: 'fa-folder-tree', label: 'Categories', isActive: (p) => p === '/admin/categories' },
      { to: '/admin/demands', icon: 'fa-bullhorn', label: 'Buyer demands', isActive: (p) => p.startsWith('/admin/demands') },
      { to: '/admin/personalization', icon: 'fa-brain', label: 'Personalization', isActive: (p) => p === '/admin/personalization' },
      { to: '/admin/tickets', icon: 'fa-headset', label: 'Support tickets', isActive: (p) => p === '/admin/tickets' },
    ],
  },
  {
    title: 'Orders & delivery',
    items: [
      { to: '/admin/orders', icon: 'fa-receipt', label: 'Orders', isActive: (p) => p === '/admin/orders' },
      { to: '/admin/logistics', icon: 'fa-truck-ramp-box', label: 'Logistics and transport', isActive: (p) => p.startsWith('/admin/logistics') },
      { to: '/admin/inspection', icon: 'fa-magnifying-glass-chart', label: 'Inspection periods', isActive: (p) => p === '/admin/inspection' },
      { to: '/admin/disputes', icon: 'fa-scale-balanced', label: 'Disputes', isActive: (p) => p === '/admin/disputes' },
      { to: '/admin/verifications', icon: 'fa-id-card', label: 'Verifications', isActive: (p) => p === '/admin/verifications' },
      { to: '/admin/brands', icon: 'fa-building-flag', label: 'Brand partnerships', isActive: (p) => p === '/admin/brands' || p.startsWith('/admin/brands/') },
      { to: '/admin/brand-complaints', icon: 'fa-flag', label: 'Brand complaints', isActive: (p) => p.startsWith('/admin/brand-complaints') },
    ],
  },
  {
    title: 'Money',
    items: [
      { to: '/admin/finance', icon: 'fa-chart-pie', label: 'Finance', isActive: (p) => p === '/admin/finance' },
      { to: '/admin/payments', icon: 'fa-credit-card', label: 'Payments', isActive: (p) => p === '/admin/payments' },
      { to: '/admin/transactions', icon: 'fa-handshake', label: 'Bookings and quotes', isActive: (p) => p === '/admin/transactions' },
      { to: '/admin/payouts', icon: 'fa-money-bill-transfer', label: 'Payouts', isActive: (p) => p === '/admin/payouts' },
      { to: '/admin/ledger', icon: 'fa-book', label: 'Ledger', isActive: (p) => p === '/admin/ledger' },
      { to: '/admin/reconciliation', icon: 'fa-scale-unbalanced', label: 'Reconciliation', isActive: (p) => p === '/admin/reconciliation' },
      { to: '/admin/approvals', icon: 'fa-user-check', label: 'Approvals', isActive: (p) => p === '/admin/approvals' },
    ],
  },
  {
    title: 'Promotions',
    items: [
      { to: '/admin/flash-sales', icon: 'fa-fire', label: 'Flash sales', isActive: (p) => p === '/admin/flash-sales' },
      { to: '/admin/coupons', icon: 'fa-tag', label: 'Coupons', isActive: (p) => p === '/admin/coupons' },
      { to: '/admin/influencers', icon: 'fa-bullhorn', label: 'Influencers', isActive: (p) => p === '/admin/influencers' },
    ],
  },
];

/** Best-effort admin search - order invoice numbers are the most common lookup, so route there
 *  with the query prefilled. Orders/Verifications each own their own in-page search beyond this. */
function AdminSearch() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    navigate(`/admin/orders?search=${encodeURIComponent(q.trim())}`);
  }

  return (
    <form onSubmit={submit} className="admin-topbar-search" role="search">
      <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
      <input
        type="search"
        aria-label="Search orders by invoice, buyer or seller"
        placeholder="Search orders by invoice, buyer, seller…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
    </form>
  );
}

export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [logoutOpen, setLogoutOpen] = useState(false);
  // Phones/tablets (<= 900px): the sidebar becomes a drawer opened from the top bar.
  const [navOpen, setNavOpen] = useState(false);
  useEffect(() => { setNavOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setNavOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [navOpen]);
  // Batch 8: the admin's role decides which pages show (the backend enforces it on every request).
  const { data: me } = useQuery({ queryKey: ['admin', 'me'], queryFn: getAdminMe, staleTime: 60_000 });
  const section = '/' + location.pathname.split('/').filter(Boolean).slice(0, 2).join('/');
  const known = section in PAGE_PERMISSION;
  const blocked = !!me && known && !canOpen(me, section);

  function handleLogout() {
    setLogoutOpen(false);
    logout();
    navigate('/portal-77x-admin');
  }

  return (
    <div className={`admin-shell ${navOpen ? 'nav-open' : ''}`}>
      <a href="#admin-main" className="skip-link">Skip to main content</a>
      {navOpen && <button type="button" className="admin-nav-backdrop" aria-label="Close menu" onClick={() => setNavOpen(false)} />}
      <aside className="admin-sidebar" id="admin-sidebar" aria-label="Admin navigation">
        <Link to="/admin" className="admin-sidebar-brand" aria-label="AgroBaba admin home">
          <img src="/agrobaba-logo.png" alt="AgroBaba" className="admin-brand-logo-img" />
          <span className="admin-sidebar-brand-tag">Admin</span>
        </Link>
        <nav className="admin-sidebar-nav">
          {NAV_GROUPS.map((group) => {
            const visible = group.items.filter((item) => !me || canOpen(me, item.to));
            if (visible.length === 0) return null;
            return (
              <div className="admin-nav-group" key={group.title}>
                <p className="admin-nav-group-title">{group.title}</p>
                {visible.map((item) => {
                  const active = item.isActive(location.pathname, location.search);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={`admin-nav-link ${active ? 'active' : ''}`}
                      aria-current={active ? 'page' : undefined}
                    >
                      <i className={`fa-solid ${item.icon}`} aria-hidden="true"></i>
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>
        <div className="admin-sidebar-footer">
          <Link to="/" className="admin-nav-link">
            <i className="fa-solid fa-arrow-left" aria-hidden="true"></i> Back to marketplace
          </Link>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <button
            type="button"
            className="admin-menu-btn"
            aria-label={navOpen ? 'Close admin menu' : 'Open admin menu'}
            aria-expanded={navOpen}
            aria-controls="admin-sidebar"
            onClick={() => setNavOpen((o) => !o)}
          >
            <i className={`fa-solid ${navOpen ? 'fa-xmark' : 'fa-bars'}`} aria-hidden="true"></i>
          </button>
          <AdminSearch />
          <div className="admin-topbar-actions">
            <span className={`admin-env-badge ${import.meta.env.DEV ? 'is-dev' : 'is-prod'}`}>
              <i className="fa-solid fa-circle"></i> <span className="admin-topbar-label">{import.meta.env.DEV ? 'Development' : 'Production'}</span>
            </span>
            <NotificationBell />
            <div className="admin-topbar-user">
              <i className="fa-solid fa-user-shield"></i>
              <span className="admin-topbar-label">{user?.name || 'Admin'}{me?.roleLabel ? ` · ${me.roleLabel}` : ''}</span>
            </div>
            <button className="btn-outline btn-sm btn-inline" aria-label="Logout" onClick={() => setLogoutOpen(true)}>
              <i className="fa-solid fa-right-from-bracket"></i> <span className="admin-topbar-label">Logout</span>
            </button>
          </div>
        </header>

        <main className="admin-content" id="admin-main" tabIndex={-1}>
          {blocked ? (
            <EmptyState icon="fa-lock" title="This page isn’t available for your role">
              Your role ({me?.roleLabel ?? 'no admin role'}) can’t open this page. Ask a super administrator if you need it.
            </EmptyState>
          ) : <Outlet />}
        </main>
      </div>

      <ConfirmDialog
        open={logoutOpen}
        title="Log out?"
        message="Are you sure you want to log out of the admin console?"
        confirmLabel="Log out"
        onConfirm={handleLogout}
        onCancel={() => setLogoutOpen(false)}
      />
    </div>
  );
}
