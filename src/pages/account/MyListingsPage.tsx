import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useMyProducts } from '../../hooks/queries/useProducts';
import { useDeleteProduct } from '../../hooks/mutations/useProductMutations';
import { formatPrice } from '../../lib/format';
import { CATEGORY_ICONS } from '../../lib/constants';
import { listingTypeLabel } from '../../lib/listingLabels';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { OptimizedImage } from '../../components/common/OptimizedImage';
import { AccountLayout } from '../../components/account/AccountLayout';
import { StatGrid } from '../../components/ui/StatGrid';
import { FilterTabs } from '../../components/ui/FilterTabs';
import { EmptyState } from '../../components/ui/EmptyState';
import { RowsSkeleton } from '../../components/ui/Skeleton';
import { StatusBadge, type StatusTone } from '../../components/ui/StatusBadge';
import type { Role } from '../../types';

const LABELS: Record<Role, { title: string; sub: string; add: string }> = {
  farmer: { title: 'My listings', sub: 'Produce, livestock and other items you sell.', add: 'Post produce' },
  'agro-dealer': { title: 'My listings', sub: 'Inputs, equipment and other products you sell.', add: 'Post a product' },
  'service-provider': { title: 'My services', sub: 'The services you offer.', add: 'Post a service' },
  buyer: { title: 'My listings', sub: 'You are registered as a buyer.', add: '' },
  admin: { title: 'My listings', sub: 'Listings posted from this admin account.', add: 'Post a listing' },
};

const LISTING_STATUS: Record<string, [string, StatusTone]> = {
  active: ['Live', 'success'],
  inactive: ['Hidden', 'neutral'],
  draft: ['Draft', 'pending'],
};

type Filter = 'all' | 'active' | 'discount';

export default function MyListingsPage() {
  const { user } = useAuth();
  const [status, setStatus] = useState<Filter>('all');
  const [pendingDelete, setPendingDelete] = useState<{ id: string; name: string } | null>(null);

  const { data: products = [], isLoading: loading } = useMyProducts();
  const deleteProductMutation = useDeleteProduct();

  if (!user) return null;
  const l = LABELS[user.role];

  if (user.role === 'buyer') {
    return (
      <AccountLayout title={l.title}>
        <EmptyState
          icon="fa-clipboard-list"
          title="Buyers post demands instead of listings"
          action={<>
            <Link to="/demands/new" className="btn-primary">Post a demand</Link>
            {' '}<Link to="/account/become-seller" className="btn-outline">Start selling</Link>
          </>}
        >
          Tell sellers what you need and they’ll respond with their listings. Want to sell too? Switch this account to a farmer, agro-dealer or service provider.
        </EmptyState>
      </AccountLayout>
    );
  }

  // /api/products/me also returns archived (removed) listings - the backend keeps them for order
  // history - so a removed listing must not linger here looking like the removal failed.
  const allProducts = products.filter((p) => p.status !== 'archived');
  const active = allProducts.filter((p) => p.status === 'active').length;
  const discounted = allProducts.filter((p) => p.discount > 0).length;
  const totalSold = allProducts.reduce((s, p) => s + (p.sold || 0), 0);

  let filteredProducts = allProducts;
  if (status === 'active') filteredProducts = filteredProducts.filter((p) => p.status === 'active');
  else if (status === 'discount') filteredProducts = filteredProducts.filter((p) => p.discount > 0);

  function handleDelete() {
    if (!pendingDelete) return;
    deleteProductMutation.mutate(pendingDelete.id, {
      onSuccess: () => setPendingDelete(null),
    });
  }

  return (
    <AccountLayout
      title={l.title}
      description={l.sub}
      actions={<Link to="/account/post-listing" className="btn-primary"><i className="fa-solid fa-plus" aria-hidden="true"></i> {l.add}</Link>}
    >
      {loading ? (
        <RowsSkeleton rows={4} label="Loading your listings…" />
      ) : (
        <>
          <StatGrid
            label="Listing figures"
            stats={[
              { icon: 'fa-list', label: 'All listings', value: allProducts.length },
              { icon: 'fa-circle-check', label: 'Live', value: active, tone: 'good' },
              { icon: 'fa-tag', label: 'On discount', value: discounted },
              { icon: 'fa-chart-line', label: 'Sold so far', value: totalSold },
            ]}
          />

          <FilterTabs
            label="Show listings"
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: 'All', count: allProducts.length },
              { value: 'active', label: 'Live', count: active },
              { value: 'discount', label: 'On discount', count: discounted },
            ]}
          />

          {filteredProducts.length === 0 ? (
            <EmptyState
              icon="fa-box-open"
              title={status === 'all' ? 'No listings yet' : status === 'active' ? 'No live listings' : 'No listings on discount'}
              action={status === 'all'
                ? <Link to="/account/post-listing" className="btn-primary">{l.add}</Link>
                : <button type="button" className="btn-outline" onClick={() => setStatus('all')}>Show all listings</button>}
            >
              {status === 'all' ? 'Post your first listing so buyers can find it in the shop.' : 'Try another filter.'}
            </EmptyState>
          ) : (
            <ul className="ds-records">
              {filteredProducts.map((p) => {
                const icon = CATEGORY_ICONS[p.category] || CATEGORY_ICONS.default;
                const viewHref = p.type === 'service' ? `/shop/service/${p.id}` : `/shop/product/${p.id}`;
                const st = LISTING_STATUS[p.status] ?? [p.status, 'neutral'];
                const unit = p.unit || '';
                return (
                  <li key={p.id} className="ds-record acct-listing">
                    <div className="acct-listing-img" aria-hidden="true">
                      {p.image ? <OptimizedImage src={p.image} alt="" targetWidth={160} fallbackIcon={icon} /> : <i className={`fa-solid ${icon}`}></i>}
                    </div>
                    <div className="ds-record-main">
                      <p className="ds-record-title"><Link to={viewHref}>{p.name}</Link></p>
                      <p className="ds-record-sub">
                        {p.negotiated ? 'Price on request' : `${formatPrice(p.price ?? 0)}${unit ? ` per ${unit}` : ''}`}
                        {' · '}{listingTypeLabel(p)}
                      </p>
                      <div className="ds-record-chips">
                        <StatusBadge tone={st[1]} label={st[0]} />
                        {p.discount > 0 && <span className="chip chip-pending">{p.discount}% off</span>}
                        <span className="chip chip-neutral">
                          {p.type === 'service' ? `${(p.sold || 0).toLocaleString()} booked` : `${p.quantity.toLocaleString()} ${unit} in stock · ${(p.sold || 0).toLocaleString()} sold`}
                        </span>
                      </div>
                    </div>
                    <div className="ds-record-actions">
                      <Link to={viewHref} className="btn-outline btn-sm">View<span className="visually-hidden"> {p.name}</span></Link>
                      <Link to={`/account/listings/${p.id}/edit`} className="btn-outline btn-sm"><i className="fa-solid fa-pen" aria-hidden="true"></i> Edit<span className="visually-hidden"> {p.name}</span></Link>
                      <button type="button" onClick={() => setPendingDelete({ id: p.id, name: p.name })} className="btn-outline btn-sm acct-btn-danger">
                        Remove<span className="visually-hidden"> {p.name}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      <ConfirmDialog
        open={!!pendingDelete}
        title="Remove this listing?"
        message={`"${pendingDelete?.name}" will be taken off the marketplace and buyers will no longer see it. Existing orders, quotes and bookings for it are kept.`}
        confirmLabel="Remove listing"
        destructive
        busy={deleteProductMutation.isPending}
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </AccountLayout>
  );
}
