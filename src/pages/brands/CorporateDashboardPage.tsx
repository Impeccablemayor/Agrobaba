import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { brandsApi, splitCategories, type BrandDetail, type BrandStorefrontUpdateRequest } from '../../lib/brands';
import { Breadcrumb } from '../../components/Breadcrumb';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { showToast } from '../../lib/toastBus';
import { api } from '../../lib/api';
import { BrandLogoPicker } from '../../components/brands/BrandLogoPicker';
import type { Product } from '../../types';

/** Post-approval brand owner's management dashboard: edit storefront fields and link your own
 *  products to the brand. Framework §10. */
export default function CorporateDashboardPage() {
  const [brand, setBrand] = useState<BrandDetail | null>(null);
  const [status, setStatus] = useState<'loading' | 'ok' | 'none' | 'error'>('loading');

  useEffect(() => {
    const ac = new AbortController();
    brandsApi.myBrand()
      .then((data) => {
        if (ac.signal.aborted) return;
        if (data) { setBrand(data); setStatus('ok'); }
        else setStatus('none');
      })
      .catch(() => !ac.signal.aborted && setStatus('error'));
    return () => ac.abort();
  }, []);

  if (status === 'loading') {
    return (
      <section className="section corporate-dashboard">
        <div className="container"><Skeleton height={300} /></div>
      </section>
    );
  }

  if (status === 'none') {
    return (
      <section className="section corporate-dashboard">
        <div className="container">
          <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Corporate', href: '/corporate' }, { label: 'Dashboard' }]} />
          <EmptyState
            icon="fa-building"
            title="You don't have an approved brand yet"
            action={<Link to="/corporate/apply" className="btn-primary">Apply as a corporate brand</Link>}
          >
            Once your corporate brand application is approved, you can manage the storefront from here.
          </EmptyState>
        </div>
      </section>
    );
  }

  if (!brand) {
    return (
      <section className="section corporate-dashboard">
        <div className="container"><EmptyState icon="fa-triangle-exclamation" title="Could not load your brand">
          Please refresh and try again.
        </EmptyState></div>
      </section>
    );
  }

  return (
    <section className="section corporate-dashboard">
      <div className="container">
        <Breadcrumb items={[
          { label: 'Home', href: '/' },
          { label: 'Corporate', href: '/corporate' },
          { label: brand.name },
        ]} />

        <header className="dashboard-head">
          <div>
            <h1>{brand.name}</h1>
            <p className="dashboard-sub">
              Public slug: <code>{brand.slug}</code>
              {' · '}
              <Link to={`/brands/${brand.slug}`}>View public storefront</Link>
            </p>
          </div>
        </header>

        <StorefrontForm brand={brand} onSaved={setBrand} />
        <LinkedProducts brand={brand} onChanged={setBrand} />
      </div>
    </section>
  );
}

function StorefrontForm({ brand, onSaved }: { brand: BrandDetail; onSaved: (b: BrandDetail) => void }) {
  const [form, setForm] = useState<BrandStorefrontUpdateRequest>({
    tagline: brand.tagline ?? '',
    description: brand.description ?? '',
    logoUrl: brand.logoUrl ?? '',
    coverImageUrl: brand.coverImageUrl ?? '',
    websiteUrl: brand.websiteUrl ?? '',
    contactEmail: brand.contactEmail ?? '',
    contactPhone: '',
    categories: brand.categories ?? '',
  });
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await brandsApi.updateMyBrand({
        tagline: form.tagline || null,
        description: form.description || null,
        logoUrl: form.logoUrl || null,
        coverImageUrl: form.coverImageUrl || null,
        websiteUrl: form.websiteUrl || null,
        contactEmail: form.contactEmail || null,
        contactPhone: form.contactPhone || null,
        categories: form.categories || null,
      });
      onSaved(saved);
      // Replace the prepared data URL with the hosted URL so a second save doesn't re-upload it.
      setForm((prev) => ({ ...prev, logoUrl: saved.logoUrl ?? null }));
      showToast('Storefront updated.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save.';
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="dashboard-form" onSubmit={handleSubmit}>
      <h2>Storefront details</h2>
      <p className="dashboard-form-note">
        The brand name and legal name are locked to the approved application. Everything below can be edited.
      </p>
      <label>
        <span>Tagline</span>
        <input maxLength={300} value={form.tagline ?? ''} onChange={(e) => setForm({ ...form, tagline: e.target.value })} />
      </label>
      <label>
        <span>Description</span>
        <textarea rows={4} maxLength={10000} value={form.description ?? ''}
          onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </label>
      <BrandLogoPicker
        value={form.logoUrl ?? null}
        onChange={(logoUrl) => setForm({ ...form, logoUrl })}
        brandName={brand.name}
      />
      <label>
        <span>Cover image URL</span>
        <input type="url" maxLength={2000} value={form.coverImageUrl ?? ''}
          onChange={(e) => setForm({ ...form, coverImageUrl: e.target.value })} />
      </label>
      <label>
        <span>Website</span>
        <input type="url" maxLength={500} value={form.websiteUrl ?? ''}
          onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })} />
      </label>
      <label>
        <span>Contact email</span>
        <input type="email" maxLength={200} value={form.contactEmail ?? ''}
          onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} />
      </label>
      <label>
        <span>Contact phone</span>
        <input maxLength={50} value={form.contactPhone ?? ''}
          onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} />
      </label>
      <label>
        <span>Categories (comma-separated)</span>
        <input maxLength={500} placeholder="aquaculture, feed, animal health" value={form.categories ?? ''}
          onChange={(e) => setForm({ ...form, categories: e.target.value })} />
      </label>
      <div className="dashboard-actions">
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save storefront'}
        </button>
      </div>
      {splitCategories(brand.categories).length > 0 && (
        <p className="dashboard-form-note">
          Current categories: {splitCategories(brand.categories).join(', ')}
        </p>
      )}
    </form>
  );
}

function LinkedProducts({ brand, onChanged }: { brand: BrandDetail; onChanged: (b: BrandDetail) => void }) {
  const [myProducts, setMyProducts] = useState<Product[] | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    api.get<Product[]>('/api/products/me').then((data) => {
      if (!ac.signal.aborted) setMyProducts(Array.isArray(data) ? data : []);
    }).catch(() => !ac.signal.aborted && setMyProducts([]));
    return () => ac.abort();
  }, []);

  const linkedIds = new Set(brand.brandProducts.map((p) => String(p.id)));
  const linkable = (myProducts ?? []).filter((p) => !linkedIds.has(String(p.id)));

  async function doAction(productId: number | string, action: 'attach' | 'detach') {
    const id = typeof productId === 'number' ? productId : Number(productId);
    setBusyId(id);
    try {
      const updated = action === 'attach'
        ? await brandsApi.attachProduct(id)
        : await brandsApi.detachProduct(id);
      onChanged(updated);
      showToast(action === 'attach' ? 'Linked to your brand.' : 'Removed from your brand.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update the link.';
      showToast(msg, 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="dashboard-section">
      <h2>Products in your brand storefront</h2>
      {brand.brandProducts.length === 0 ? (
        <p className="dashboard-form-note">No products linked to your brand yet.</p>
      ) : (
        <ul className="dashboard-product-list">
          {brand.brandProducts.map((p) => (
            <li key={p.id}>
              <span className="dashboard-product-name">{p.name}</span>
              <button type="button" className="btn-outline btn-sm"
                disabled={busyId === Number(p.id)}
                onClick={() => doAction(p.id, 'detach')}>
                Remove from brand
              </button>
            </li>
          ))}
        </ul>
      )}

      <h2 style={{ marginTop: 28 }}>Link one of your own products</h2>
      {myProducts === null ? (
        <Skeleton height={80} />
      ) : linkable.length === 0 ? (
        <p className="dashboard-form-note">You don't have any unlinked products to add.</p>
      ) : (
        <ul className="dashboard-product-list">
          {linkable.map((p) => (
            <li key={p.id}>
              <span className="dashboard-product-name">{p.name}</span>
              <button type="button" className="btn-primary btn-sm"
                disabled={busyId === Number(p.id)}
                onClick={() => doAction(p.id, 'attach')}>
                Link to brand
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
