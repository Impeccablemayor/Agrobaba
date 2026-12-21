import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { brandsApi, splitCategories, type BrandSummary } from '../../lib/brands';
import { Breadcrumb } from '../../components/Breadcrumb';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { OptimizedImage } from '../../components/common/OptimizedImage';
import { buildOptimizedImageUrl } from '../../lib/cloudinary';
import { showToast } from '../../lib/toastBus';

/** Public directory of verified corporate brands.
 *  See AgroBaba_Corporate_Brand_Partnership_Programme.pdf §3. */
export default function BrandsDirectoryPage() {
  const [brands, setBrands] = useState<BrandSummary[] | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    brandsApi.listPublic()
      .then((data) => setBrands(data))
      .catch((e) => {
        if (ac.signal.aborted) return;
        setError('We could not load the brand directory. Please try again.');
        showToast('Could not load brands.', 'error');
        console.error(e);
      })
      .finally(() => !ac.signal.aborted && setLoading(false));
    return () => ac.abort();
  }, []);

  const q = query.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!brands) return [];
    if (!q) return brands;
    return brands.filter((b) =>
      b.name.toLowerCase().includes(q)
      || (b.categories || '').toLowerCase().includes(q)
      || (b.tagline || '').toLowerCase().includes(q),
    );
  }, [brands, q]);

  return (
    <section className="section brands-page">
      <div className="container">
        <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Brands' }]} />
        <header className="brands-hero">
          <h1>Agricultural brands on AgroBaba</h1>
          <p className="brands-hero-sub">
            Discover verified companies — feed, seed, animal health, machinery and more — with official
            storefronts on AgroBaba. Browse their full product ranges and campaigns in one place.
          </p>
          <div className="brands-actions">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search brands by name or category"
              aria-label="Search brands"
              className="brands-search"
            />
            <Link to="/corporate" className="btn-outline">
              <i className="fa-solid fa-building" aria-hidden="true"></i> For companies
            </Link>
          </div>
        </header>

        {loading ? (
          <div className="brands-grid">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} height={180} />)}
          </div>
        ) : error ? (
          <EmptyState icon="fa-circle-exclamation" title="Something went wrong">{error}</EmptyState>
        ) : filtered.length === 0 ? (
          <EmptyState icon="fa-building" title={brands && brands.length === 0 ? 'No brands yet' : 'No brands match your search'}>
            {brands && brands.length === 0
              ? 'The Corporate Brand Partnership Programme is just getting started. Check back soon, or apply as a company.'
              : 'Try a different brand name or category.'}
          </EmptyState>
        ) : (
          <ul className="brands-grid" role="list">
            {filtered.map((b) => <BrandCard key={b.id} brand={b} />)}
          </ul>
        )}
      </div>
    </section>
  );
}

function BrandCard({ brand }: { brand: BrandSummary }) {
  const cats = splitCategories(brand.categories).slice(0, 3);
  const coverUrl = brand.coverImageUrl
    ? buildOptimizedImageUrl(brand.coverImageUrl, { width: 640, quality: 'auto', format: 'auto' })
    : null;
  return (
    <li className="brand-card">
      <Link to={`/brands/${brand.slug}`} className="brand-card-link" aria-label={`Open ${brand.name} storefront`}>
        <div className="brand-card-cover" style={coverUrl ? { backgroundImage: `url(${coverUrl})` } : undefined}>
          <OptimizedImage
            src={brand.logoUrl}
            alt=""
            className="brand-card-logo"
            wrapperClassName="brand-card-logo brand-card-logo-placeholder"
            targetWidth={96}
            targetHeight={96}
            crop="limit"
            fallbackIcon="fa-building"
            loading="lazy"
          />
          {brand.featured && <span className="brand-card-featured">Featured</span>}
        </div>
        <div className="brand-card-body">
          <div className="brand-card-head">
            <h3 className="brand-card-name">{brand.name}</h3>
            {brand.verified && (
              <span className="brand-card-verified" title="Verified brand">
                <i className="fa-solid fa-circle-check" aria-hidden="true"></i>
                <span className="visually-hidden">Verified</span>
              </span>
            )}
          </div>
          {brand.tagline && <p className="brand-card-tagline">{brand.tagline}</p>}
          {cats.length > 0 && (
            <ul className="brand-card-cats" aria-label="Categories">
              {cats.map((c) => <li key={c} className="brand-card-cat">{c}</li>)}
            </ul>
          )}
        </div>
      </Link>
    </li>
  );
}
