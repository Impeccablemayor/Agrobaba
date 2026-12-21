import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { brandsApi, splitCategories, type BrandDetail } from '../../lib/brands';
import { Breadcrumb } from '../../components/Breadcrumb';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { ProductCard } from '../../components/ProductCard';
import { OptimizedImage } from '../../components/common/OptimizedImage';
import { buildOptimizedImageUrl } from '../../lib/cloudinary';
import { ReportBrandModal } from '../../components/brands/ReportBrandModal';

type CatalogueTab = 'brand' | 'resellers';

/** Individual verified brand storefront. See proposal §3.
 *  We render the brand's active product catalogue — the seller fulfilling each order is still
 *  shown on each product card and detail page so brand ≠ seller is preserved (proposal §8). */
export default function BrandStorefrontPage() {
  const { slug } = useParams<{ slug: string }>();
  const [brand, setBrand] = useState<BrandDetail | null>(null);
  const [status, setStatus] = useState<'loading' | 'ok' | 'not-found' | 'error'>('loading');
  const [tab, setTab] = useState<CatalogueTab>('brand');
  const [reporting, setReporting] = useState(false);

  useEffect(() => {
    if (!slug) return;
    setStatus('loading');
    const ac = new AbortController();
    brandsApi.getBySlug(slug)
      .then((data) => { if (!ac.signal.aborted) { setBrand(data); setStatus('ok'); } })
      .catch((err: unknown) => {
        if (ac.signal.aborted) return;
        const msg = err instanceof Error ? err.message : String(err);
        setStatus(msg.toLowerCase().includes('not found') ? 'not-found' : 'error');
      });
    return () => ac.abort();
  }, [slug]);

  if (status === 'loading') {
    return (
      <section className="section brand-storefront">
        <div className="container">
          <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Brands', href: '/brands' }, { label: 'Loading…' }]} />
          <Skeleton height={240} />
          <div style={{ marginTop: 24 }}><Skeleton height={120} /></div>
        </div>
      </section>
    );
  }

  if (status === 'not-found' || !brand) {
    return (
      <section className="section brand-storefront">
        <div className="container">
          <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Brands', href: '/brands' }, { label: 'Not found' }]} />
          <EmptyState
            icon="fa-building-circle-xmark"
            title="This brand is not available"
            action={<Link to="/brands" className="btn-primary">Back to brand directory</Link>}
          >
            The brand you were looking for may not exist, or its storefront is not currently active.
          </EmptyState>
        </div>
      </section>
    );
  }

  const categories = splitCategories(brand.categories);
  const coverUrl = brand.coverImageUrl
    ? buildOptimizedImageUrl(brand.coverImageUrl, { width: 1600, quality: 'auto', format: 'auto' })
    : null;

  return (
    <section className="section brand-storefront">
      <div className="container">
        <Breadcrumb items={[
          { label: 'Home', href: '/' },
          { label: 'Brands', href: '/brands' },
          { label: brand.name },
        ]} />

        <header className="brand-header" style={coverUrl ? { backgroundImage: `url(${coverUrl})` } : undefined}>
          <div className="brand-header-inner">
            <OptimizedImage
              src={brand.logoUrl}
              alt={brand.name}
              className="brand-header-logo"
              wrapperClassName="brand-header-logo brand-header-logo-placeholder"
              targetWidth={176}
              targetHeight={176}
              crop="limit"
              fallbackIcon="fa-building"
            />
            <div className="brand-header-text">
              <h1>
                {brand.name}
                {brand.verified && (
                  <span className="brand-verified-badge" title="Verified official brand">
                    <i className="fa-solid fa-circle-check" aria-hidden="true"></i> Verified
                  </span>
                )}
              </h1>
              {brand.tagline && <p className="brand-tagline">{brand.tagline}</p>}
              {categories.length > 0 && (
                <ul className="brand-header-cats" aria-label="Brand categories">
                  {categories.map((c) => <li key={c} className="brand-header-cat">{c}</li>)}
                </ul>
              )}
            </div>
          </div>
        </header>

        <div className="brand-body">
          <aside className="brand-sidebar">
            <h2>About the brand</h2>
            {brand.description
              ? <p className="brand-description">{brand.description}</p>
              : <p className="brand-description brand-description-muted">No description provided.</p>}
            <dl className="brand-meta">
              {brand.legalName && (
                <div><dt>Legal name</dt><dd>{brand.legalName}</dd></div>
              )}
              {brand.websiteUrl && (
                <div>
                  <dt>Website</dt>
                  <dd><a href={brand.websiteUrl} target="_blank" rel="noopener noreferrer nofollow">{brand.websiteUrl.replace(/^https?:\/\//, '')}</a></dd>
                </div>
              )}
              {brand.contactEmail && (
                <div><dt>Contact</dt><dd><a href={`mailto:${brand.contactEmail}`}>{brand.contactEmail}</a></dd></div>
              )}
            </dl>
            <p className="brand-disclaimer">
              Independent AgroBaba sellers may also stock {brand.name} products at different prices.
              Each product shows the seller fulfilling the order.
            </p>
            <button type="button" className="brand-report-link" onClick={() => setReporting(true)}>
              <i className="fa-solid fa-flag" aria-hidden="true"></i> Report this brand
            </button>
          </aside>

          <div className="brand-catalogue">
            <h2>Catalogue</h2>
            <div className="brand-catalogue-tabs" role="tablist" aria-label="Catalogue source">
              <button
                role="tab"
                aria-selected={tab === 'brand'}
                className={`brand-catalogue-tab ${tab === 'brand' ? 'active' : ''}`}
                onClick={() => setTab('brand')}
              >
                <i className="fa-solid fa-building" aria-hidden="true"></i> Sold by {brand.name} ({brand.brandProducts.length})
              </button>
              <button
                role="tab"
                aria-selected={tab === 'resellers'}
                className={`brand-catalogue-tab ${tab === 'resellers' ? 'active' : ''}`}
                onClick={() => setTab('resellers')}
              >
                <i className="fa-solid fa-store" aria-hidden="true"></i> From independent sellers ({brand.resellerProducts.length})
              </button>
            </div>

            {tab === 'brand' ? (
              <BrandTabPane brand={brand} />
            ) : (
              <ResellerTabPane brand={brand} />
            )}
          </div>
        </div>
      </div>
      {reporting && (
        <ReportBrandModal
          targetType="BRAND"
          targetId={brand.id}
          targetLabel={brand.name}
          onClose={() => setReporting(false)}
        />
      )}
    </section>
  );
}

function BrandTabPane({ brand }: { brand: BrandDetail }) {
  if (brand.brandProducts.length === 0) {
    return (
      <EmptyState icon="fa-boxes-stacked" title="Nothing listed by the brand yet">
        {brand.name} hasn't published any products from their own storefront. Check the independent-seller tab for
        alternative stockists.
      </EmptyState>
    );
  }
  return (
    <>
      <p className="brand-catalogue-note">
        These products are listed and fulfilled by {brand.name} directly.
      </p>
      <div className="brand-product-grid">
        {brand.brandProducts.map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
    </>
  );
}

function ResellerTabPane({ brand }: { brand: BrandDetail }) {
  if (brand.resellerProducts.length === 0) {
    return (
      <EmptyState icon="fa-store" title="No independent sellers listed">
        No independent AgroBaba sellers currently stock {brand.name} products.
      </EmptyState>
    );
  }
  return (
    <>
      <p className="brand-catalogue-note">
        These products carry the {brand.name} tag but are listed, priced and fulfilled by independent AgroBaba sellers.
        The seller is shown on each product card.
      </p>
      <div className="brand-product-grid">
        {brand.resellerProducts.map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
    </>
  );
}
