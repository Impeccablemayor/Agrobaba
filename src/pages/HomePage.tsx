import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useProductsSummary } from '../hooks/queries/useProducts';
import { useCategories } from '../hooks/queries/useCategories';
import { useDemands } from '../hooks/queries/useDemands';
import { useMatchingDemands, useRecommendedProducts } from '../hooks/queries/useHome';
import { useActiveFlashSale } from '../hooks/queries/useFlashSales';
import { useMyProfileStatus } from '../hooks/queries/usePersonalization';
import { getSectionIdByCode, getSectionNameByCode } from '../lib/categories';
import { recordEvent } from '../lib/behaviorEvents';
import { showToast } from '../lib/toastBus';
import { ProductCard } from '../components/ProductCard';
import { DemandCard } from '../components/DemandCard';
import { FlashSaleCard } from '../components/FlashSaleCard';
import { SearchSuggest } from '../components/SearchSuggest';
import type { Suggestion } from '../lib/search';
import { isFreshProduce } from '../lib/listingLabels';
import type { Product } from '../types';

/*
 * Homepage — Leaf & Loam direction (approved 2026). Homepage styles: styles/pages/home-leaf-loam.css (.hp-*);
 * shared components and tokens: design-system.css / tokens.css. Copy follows the AgroBaba marketplace
 * skill: no escrow/guarantee claims; product orders and service bookings are described separately.
 */

function useCountdown(endAt: string | null) {
  const [remaining, setRemaining] = useState(0);
  const endRef = useRef<number>(0);

  useEffect(() => {
    endRef.current = endAt ? new Date(endAt).getTime() : 0;

    function tick() {
      setRemaining(endRef.current ? Math.max(0, endRef.current - Date.now()) : 0);
    }

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [endAt]);

  const hours = String(Math.floor(remaining / (1000 * 60 * 60))).padStart(2, '0');
  const mins = String(Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60))).padStart(2, '0');
  const secs = String(Math.floor((remaining % (1000 * 60)) / 1000)).padStart(2, '0');
  return { hours, mins, secs, expired: endAt !== null && remaining === 0 };
}

/** Top-level catalogue sections (codes from the category tree; labels match the shop). */
const CATEGORY_TILES: { code: string; name: string; note: string; icon: string }[] = [
  { code: 'produce', name: 'Farm Produce', note: 'Grains, tubers, fruit, vegetables', icon: 'fa-wheat-awn' },
  { code: 'value_added', name: 'Value-Added Products', note: 'Garri, palm oil, flour, processed foods', icon: 'fa-jar' },
  { code: 'livestock', name: 'Livestock & Aquaculture', note: 'Poultry, goats, cattle, catfish, fingerlings', icon: 'fa-cow' },
  { code: 'inputs', name: 'Agro Inputs', note: 'Seeds, fertiliser, feed, agrochemicals', icon: 'fa-seedling' },
  { code: 'equipment', name: 'Farm Equipment & Machinery', note: 'Tractors, processing machines, pumps', icon: 'fa-tractor' },
  { code: 'services', name: 'Services', note: 'Vets, tractor hire, land clearing', icon: 'fa-hand-holding-medical' },
  { code: 'land', name: 'Land & Facilities', note: 'Farmland, storage, cold rooms', icon: 'fa-map-location-dot' },
];

const POPULAR_SEARCHES: { label: string; q: string }[] = [
  { label: 'Tomatoes', q: 'tomatoes' },
  { label: 'Fertilizer', q: 'fertilizer' },
  { label: 'Maize', q: 'maize' },
  { label: 'Cassava', q: 'cassava' },
  { label: 'Tractor hire', q: 'tractor' },
  { label: 'Poultry feed', q: 'poultry' },
];

function SectionHead({ title, intro, linkTo, linkLabel, icon, eyebrow }: {
  title: string; intro?: string; linkTo?: string; linkLabel?: string; icon?: string; eyebrow?: string;
}) {
  return (
    <div className="hp-section-head">
      <div>
        {eyebrow && <p className="hp-eyebrow">{eyebrow}</p>}
        <h2 className="hp-h2">
          {icon && <i className={`fa-solid ${icon}`} aria-hidden="true"></i>} {title}
        </h2>
        {intro && <p className="hp-section-intro">{intro}</p>}
      </div>
      {linkTo && linkLabel && (
        <Link to={linkTo} className="hp-see-all">
          {linkLabel} <i className="fa-solid fa-arrow-right" aria-hidden="true"></i>
        </Link>
      )}
    </div>
  );
}

export default function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [heroQuery, setHeroQuery] = useState('');
  const { data: flashSale = null } = useActiveFlashSale();
  const { data: personalizationProfile } = useMyProfileStatus(Boolean(user));
  const profileStatus = personalizationProfile?.status ?? null;
  const { hours, mins, secs, expired } = useCountdown(flashSale?.endAt || null);

  const isSupplier = !!user && user.role !== 'buyer' && user.role !== 'admin';

  // The home page shows at most 8 featured + 4 produce + 4 services (16 items). We fetch 60
  // ProductSummary cards from the paginated endpoint — no description/tags/images[] over the
  // wire, and the backend sends `Cache-Control: max-age=30, private, must-revalidate` + a weak
  // ETag, so quick re-mounts return 304. Full list stays uncapped on /shop.
  const { data: products = [] } = useProductsSummary({ limit: 60 });
  const { data: demands = [] } = useDemands({ limit: 12 });
  const { data: categories = [] } = useCategories();
  const { data: initialRecommended = [] } = useRecommendedProducts();
  const { data: matchingDemands = [] } = useMatchingDemands();

  const [dismissedProductIds, setDismissedProductIds] = useState<string[]>([]);

  const filteredRecommended = useMemo(() => {
    if (!initialRecommended || initialRecommended.length === 0) return [];
    if (dismissedProductIds.length === 0) return initialRecommended;
    const dismissedSet = new Set(dismissedProductIds);
    return initialRecommended.filter((p) => !dismissedSet.has(p.id));
  }, [initialRecommended, dismissedProductIds]);

  const featuredProducts = products.slice(0, 8);
  const recommendedIds = useMemo(() => new Set(filteredRecommended.map((p) => p.id)), [filteredRecommended]);
  const withRecommendedFirst = (candidates: Product[]) =>
    [...candidates].sort((a, b) => Number(recommendedIds.has(b.id)) - Number(recommendedIds.has(a.id)));

  // Category-based, not `type`: every farmer listing has type "produce" (it's the seller's flow),
  // which used to put livestock, fish and processed goods under "Fresh Produce".
  const produceRail = withRecommendedFirst(products.filter(isFreshProduce)).slice(0, 4);

  const servicesRail = withRecommendedFirst(products.filter((p) => p.type === 'service')).slice(0, 4);
  const previewDemands = demands.slice(0, 4);

  function handleNotInterested(productId: string) {
    recordEvent('not_interested', productId);
    setDismissedProductIds((prev) => (prev.includes(productId) ? prev : [...prev, productId]));
    showToast("Got it — you'll see less like this", 'info');
  }

  const sectionHref = (code: string) => {
    const id = getSectionIdByCode(categories, code);
    return id ? `/shop?categoryId=${encodeURIComponent(id)}` : '/shop';
  };

  const postHref = !user ? '/demands' : isSupplier ? '/account/post-listing' : '/demands/new';
  const postLabel = !user ? 'View Demand Board' : isSupplier ? 'Post a listing' : 'Post a demand';
  const postIcon = !user ? 'fa-clipboard-list' : 'fa-plus';

  function doHeroSearch(value: string = heroQuery) {
    if (!value.trim()) return;
    navigate(`/shop?search=${encodeURIComponent(value.trim())}`);
  }

  function goToProduct(item: Suggestion) {
    setHeroQuery('');
    navigate(`/shop/product/${item.value}`);
  }

  return (
    <div className="hp">
      {/* HERO — standard two-column layout (15 Dec 2026). Full-green surface with
          cream-white headline + lede. Amber search button and white primary CTA so the
          calls-to-action read on the dark green background. */}
      <section className="hp-hero" aria-labelledby="hp-hero-title">
        <div className="container hp-hero-grid">
          <div className="hp-hero-content">
            <h1 id="hp-hero-title" className="hp-h1">
              Buy and sell farm produce, inputs and services across Nigeria
            </h1>

            <p className="hp-lede">
              Farmers, agro-dealers and service providers list here. Buyers search,
              compare sellers and order, or post what they need on the Demand Board.
            </p>

            {/* Not a <form>: SearchSuggest already submits on Enter, a form would search twice. */}
            <div className="hp-search" role="search">
              <i className="fa-solid fa-magnifying-glass hp-search-icon" aria-hidden="true"></i>
              <SearchSuggest
                value={heroQuery}
                onChange={setHeroQuery}
                onSubmit={doHeroSearch}
                onSelectResult={goToProduct}
                scope="products"
                inputClassName="hp-search-input"
                ariaLabel="Search produce, livestock, inputs, equipment and services"
                placeholder="Try “catfish”, “NPK fertiliser”, “maize Kano”"
              />
              <button type="button" className="hp-search-btn" onClick={() => doHeroSearch()}>
                Search
              </button>
            </div>

            <div className="hp-popular" aria-label="Popular searches">
              <span className="hp-popular-label">Popular:</span>
              {POPULAR_SEARCHES.map((s) => (
                <Link key={s.q} to={`/shop?search=${s.q}`} className="hp-chip">{s.label}</Link>
              ))}
            </div>

            <div className="hp-hero-actions">
              <Link to="/shop" className="hp-btn hp-btn-primary">
                <i className="fa-solid fa-store" aria-hidden="true"></i> Browse the marketplace
              </Link>
              <Link to={postHref} className="hp-btn hp-btn-secondary">
                <i className={`fa-solid ${postIcon}`} aria-hidden="true"></i> {postLabel}
              </Link>
            </div>

            <p className="hp-hero-note">
              <i className="fa-solid fa-shield-halved" aria-hidden="true"></i>
              Product orders are paid through AgroBaba. Sellers are paid after delivery is confirmed.
            </p>
          </div>

          <aside className="hp-hero-media" aria-hidden="true">
            <picture>
              <source srcSet="/hero-agriculture.webp" type="image/webp" />
              <img
                src="/hero-agriculture.jpg"
                alt=""
                width={720}
                height={720}
                loading="eager"
                fetchPriority="high"
              />
            </picture>
            <span className="hp-hero-media-caption">
              <i className="fa-solid fa-wheat-awn" aria-hidden="true"></i>
              Produce, livestock, inputs, equipment and services
            </span>
          </aside>
        </div>
      </section>

      {/* TRUST STRIP: four-card grid restored at founder request (15 Dec 2026). Each promise
          is its own card: icon badge on the left, title + short line on the right. Copy
          matches what the platform actually does. */}
      <section className="hp-trust hp-trust-cards" aria-label="Why buy on AgroBaba">
        <div className="container">
          <ul className="hp-trust-grid">
            <li className="hp-trust-card">
              <span className="hp-trust-icon is-green" aria-hidden="true">
                <i className="fa-solid fa-user-check"></i>
              </span>
              <div className="hp-trust-body">
                <h3>Verified sellers</h3>
                <p>Look for the verified badge: sellers who have confirmed their identity and business.</p>
              </div>
            </li>
            <li className="hp-trust-card">
              <span className="hp-trust-icon is-brown" aria-hidden="true">
                <i className="fa-solid fa-handshake"></i>
              </span>
              <div className="hp-trust-body">
                <h3>Direct market trade</h3>
                <p>Buy straight from farmers, agro-dealers and service providers.</p>
              </div>
            </li>
            <li className="hp-trust-card">
              <span className="hp-trust-icon is-amber" aria-hidden="true">
                <i className="fa-solid fa-shield-halved"></i>
              </span>
              <div className="hp-trust-body">
                <h3>Payment protection</h3>
                <p>AgroBaba holds your payment until you confirm your order, then pays the seller.</p>
              </div>
            </li>
            <li className="hp-trust-card">
              <span className="hp-trust-icon is-green" aria-hidden="true">
                <i className="fa-solid fa-truck-fast"></i>
              </span>
              <div className="hp-trust-body">
                <h3>Delivery across states</h3>
                <p>Seller delivery or AgroBaba delivery, depending on the seller and your state.</p>
              </div>
            </li>
          </ul>
        </div>
      </section>

      {/* AMBER STRIP: the one promotional banner; points buyers to the Demand Board */}
      <section className="hp-strip" aria-label="Post a buyer demand">
        <div className="container hp-strip-inner">
          <p className="hp-strip-text">
            <i className="fa-solid fa-clipboard-list" aria-hidden="true"></i>
            <span><strong>Can&apos;t find what you need?</strong> Post it on the Demand Board and let sellers respond.</span>
          </p>
          <Link to="/demands/new" className="hp-strip-btn">
            Post a demand <i className="fa-solid fa-arrow-right" aria-hidden="true"></i>
          </Link>
        </div>
      </section>

      {/* CATEGORIES — bento layout (Phase 1, 15 Dec 2026). One oversized flagship tile on
          earth-brown surface, surrounded by five smaller tiles in distinct tints so each
          category has its own personality. Asymmetric grid, not uniform cards. */}
      <section className="hp-section hp-cat-section" aria-labelledby="hp-cat-title">
        <div className="container">
          <div className="hp-section-head">
            <div>
              <p className="hp-eyebrow">Marketplace</p>
              <h2 id="hp-cat-title" className="hp-h2">Shop by category</h2>
            </div>
            <Link to="/shop" className="hp-see-all">
              All listings <i className="fa-solid fa-arrow-right" aria-hidden="true"></i>
            </Link>
          </div>

          <ul className="hp-bento">
            {/* 1. Flagship — Farm Produce on earth-brown surface, 2x2 */}
            <li className="hp-bento-tile hp-bento-flagship">
              <Link to={sectionHref('produce')} className="hp-bento-link">
                <span className="hp-bento-eyebrow">01 · Flagship</span>
                <span className="hp-bento-name">
                  {getSectionNameByCode(categories, 'produce', CATEGORY_TILES[0].name)}
                </span>
                <span className="hp-bento-note">{CATEGORY_TILES[0].note}</span>
                <i className="fa-solid fa-wheat-awn hp-bento-illus" aria-hidden="true"></i>
                <span className="hp-bento-cta">Explore <i className="fa-solid fa-arrow-right" aria-hidden="true"></i></span>
              </Link>
            </li>

            {/* 2-6. Smaller tiles each with their own tint */}
            {CATEGORY_TILES.slice(1).map((c, i) => (
              <li key={c.code} className={`hp-bento-tile hp-bento-mini hp-bento-tint-${(i % 5) + 1}`}>
                <Link to={sectionHref(c.code)} className="hp-bento-link">
                  <i className={`fa-solid ${c.icon} hp-bento-icon`} aria-hidden="true"></i>
                  <span className="hp-bento-name">{getSectionNameByCode(categories, c.code, c.name)}</span>
                  <span className="hp-bento-note">{c.note}</span>
                </Link>
              </li>
            ))}

            {/* 7. "All" tile — smallest, understated, acts as the full-stop */}
            <li className="hp-bento-tile hp-bento-all">
              <Link to="/shop" className="hp-bento-link">
                <i className="fa-solid fa-grip hp-bento-icon" aria-hidden="true"></i>
                <span className="hp-bento-name">All categories</span>
                <span className="hp-bento-arrow" aria-hidden="true">→</span>
              </Link>
            </li>
          </ul>
        </div>
      </section>

      {/* COMPLETE YOUR PROFILE PROMPT */}
      {user && profileStatus && profileStatus !== 'completed' && (
        <section className="hp-section hp-section-tight hp-shelf">
          <div className="container">
            <div className="hp-prompt">
              <div>
                <h2 className="hp-prompt-title">
                  <i className="fa-solid fa-sliders" aria-hidden="true"></i> Get recommendations that fit you
                </h2>
                <p>Tell us what you grow, sell or buy, and we will show matching produce, buyer demands and local alerts.</p>
              </div>
              <Link to="/onboarding" className="hp-btn hp-btn-primary">
                Complete your profile <i className="fa-solid fa-arrow-right" aria-hidden="true"></i>
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* RECOMMENDED FOR YOU (PERSONALIZED) */}
      {filteredRecommended.length > 0 && (
        <section className="hp-section hp-shelf">
          <div className="container">
            <SectionHead eyebrow="Just for you" title="Recommended for you" intro="Based on what you told us and what you browse." />
            <div className="hp-grid">
              {filteredRecommended.map((p) => (
                <ProductCard key={p.id} product={p} onNotInterested={handleNotInterested} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* DEMANDS YOU COULD FULFILL */}
      {matchingDemands.length > 0 && (
        <section className="hp-section hp-shelf">
          <div className="container">
            <SectionHead
              eyebrow="For sellers"
              title="Buyer demands you can supply"
              intro="Buyers posted these needs in categories you sell in."
              linkTo="/demands"
              linkLabel="Demand Board"
            />
            <div className="hp-demand-grid">
              {matchingDemands.map((d) => (
                <DemandCard key={d.id} demand={d} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* FLASH DEALS (IF ACTIVE) */}
      {flashSale && !expired && flashSale.items.length > 0 && (
        <section className="hp-section hp-shelf">
          <div className="container">
            <div className="hp-section-head">
              <div>
                <h2 className="hp-h2">{flashSale.title}</h2>
                <p className="hp-section-intro">
                  <span className="hp-timer" role="timer" aria-label={`Ends in ${hours} hours ${mins} minutes`}>
                    <i className="fa-regular fa-clock" aria-hidden="true"></i> Ends in {hours}h {mins}m {secs}s
                  </span>
                </p>
              </div>
              <Link to="/shop" className="hp-see-all">
                See all deals <i className="fa-solid fa-arrow-right" aria-hidden="true"></i>
              </Link>
            </div>
            <div className="flash-scroll-row hp-flash-row">
              {flashSale.items.map((item) => (
                <FlashSaleCard key={item.id} item={item} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* LATEST LISTINGS */}
      <section className="hp-section hp-shelf">
        <div className="container">
          <SectionHead
            eyebrow="Fresh off the grid"
            title="Latest on the marketplace"
            intro="New listings from farmers, agro-dealers and service providers."
            linkTo="/shop"
            linkLabel="Browse all listings"
          />

          {products.length === 0 ? (
            <div className="hp-empty">
              <i className="fa-solid fa-store-slash" aria-hidden="true"></i>
              <p>No listings have loaded yet. The marketplace server may still be connecting.</p>
              <Link to="/shop" className="hp-btn hp-btn-secondary">Open the shop</Link>
            </div>
          ) : (
            <div className="hp-grid">
              {featuredProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* FRESH PRODUCE RAIL */}
      {produceRail.length > 0 && (
        <section className="hp-section hp-shelf hp-shelf-tinted">
          <div className="container">
            <SectionHead
              eyebrow="From the field"
              title="Fresh farm produce"
              intro="Grains, tubers, fruit and vegetables straight from farmers."
              linkTo={sectionHref('produce')}
              linkLabel="All produce"
            />
            <div className="hp-grid">
              {produceRail.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* AGRICULTURAL SERVICES */}
      {servicesRail.length > 0 && (
        <section className="hp-section hp-shelf">
          <div className="container">
            <SectionHead
              eyebrow="Booked, not bought"
              title="Agricultural services"
              intro="Vets, tractor hire, land preparation and more. Services are booked with the provider, not added to the cart."
              linkTo={sectionHref('services')}
              linkLabel="All services"
            />
            <div className="hp-grid">
              {servicesRail.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* DEMAND BOARD PREVIEW */}
      <section className="hp-section hp-shelf hp-shelf-tinted" aria-labelledby="hp-demand-title">
        <div className="container">
          <div className="hp-section-head">
            <div>
              <p className="hp-eyebrow">The Demand Board</p>
              <h2 id="hp-demand-title" className="hp-h2">Recent buyer demands</h2>
              <p className="hp-section-intro">What buyers are looking for right now. Sellers respond with their listings.</p>
            </div>
            <Link to="/demands" className="hp-see-all">
              Demand Board <i className="fa-solid fa-arrow-right" aria-hidden="true"></i>
            </Link>
          </div>

          {previewDemands.length === 0 ? (
            <div className="hp-empty">
              <i className="fa-solid fa-clipboard-list" aria-hidden="true"></i>
              <p>No buyer demands yet. Post what you need, with quantity, budget and location, and sellers can respond.</p>
              <Link to="/demands/new" className="hp-btn hp-btn-secondary">Post a demand</Link>
            </div>
          ) : (
            <div className="hp-demand-grid">
              {previewDemands.map((d) => (
                <DemandCard key={d.id} demand={d} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* HOW AGROBABA WORKS — Phase 2 editorial (15 Dec 2026). Two parallel tracks teach
          the Products journey beside the Services journey, so the different flows aren't
          hidden in a footnote. Giant serif numerals carry the hierarchy. */}
      <section className="hp-section hp-howworks" aria-labelledby="hp-how-title">
        <div className="container">
          <div className="hp-howworks-head">
            <p className="hp-eyebrow">How it works</p>
            <h2 id="hp-how-title" className="hp-h2 hp-howworks-title">
              Two journeys, <em>one marketplace.</em>
            </h2>
            <p className="hp-section-intro">Products move through the cart. Services are booked with the provider. We spell both out so you know what to expect.</p>
          </div>

          <div className="hp-howworks-tracks">
            <article className="hp-track hp-track-products" aria-label="Buying products">
              <header className="hp-track-head">
                <span className="hp-track-tag">
                  <i className="fa-solid fa-basket-shopping" aria-hidden="true"></i> Products
                </span>
                <h3 className="hp-track-title">Produce, livestock, inputs, equipment</h3>
              </header>
              <ol className="hp-track-steps">
                <li className="hp-track-step">
                  <span className="hp-track-num" aria-hidden="true">
                    <span className="hp-track-num-digits">01</span>
                    <i className="fa-solid fa-magnifying-glass hp-track-num-icon"></i>
                  </span>
                  <div className="hp-track-step-body">
                    <h4>Find what you need</h4>
                    <p>Search or browse by category. Compare price per unit, minimum order, location and seller.</p>
                  </div>
                </li>
                <li className="hp-track-step">
                  <span className="hp-track-num" aria-hidden="true">
                    <span className="hp-track-num-digits">02</span>
                    <i className="fa-solid fa-cart-shopping hp-track-num-icon"></i>
                  </span>
                  <div className="hp-track-step-body">
                    <h4>Order and pay online</h4>
                    <p>One checkout, even with items from several sellers. Each seller ships their part separately.</p>
                  </div>
                </li>
                <li className="hp-track-step">
                  <span className="hp-track-num" aria-hidden="true">
                    <span className="hp-track-num-digits">03</span>
                    <i className="fa-solid fa-box-open hp-track-num-icon"></i>
                  </span>
                  <div className="hp-track-step-body">
                    <h4>Receive and confirm</h4>
                    <p>Inspect on arrival. Report a problem before the seller is paid; AgroBaba steps in if needed.</p>
                  </div>
                </li>
              </ol>
            </article>

            <article className="hp-track hp-track-services" aria-label="Booking services">
              <header className="hp-track-head">
                <span className="hp-track-tag">
                  <i className="fa-solid fa-hand-holding-medical" aria-hidden="true"></i> Services
                </span>
                <h3 className="hp-track-title">Vets, tractor hire, land prep &amp; more</h3>
              </header>
              <ol className="hp-track-steps">
                <li className="hp-track-step">
                  <span className="hp-track-num" aria-hidden="true">
                    <span className="hp-track-num-digits">01</span>
                    <i className="fa-solid fa-paper-plane hp-track-num-icon"></i>
                  </span>
                  <div className="hp-track-step-body">
                    <h4>Send a booking request</h4>
                    <p>Tell the provider what you need, where and when. No cart — services never pass through checkout.</p>
                  </div>
                </li>
                <li className="hp-track-step">
                  <span className="hp-track-num" aria-hidden="true">
                    <span className="hp-track-num-digits">02</span>
                    <i className="fa-solid fa-handshake hp-track-num-icon"></i>
                  </span>
                  <div className="hp-track-step-body">
                    <h4>Agree the quote</h4>
                    <p>They accept at the listed rate or send a quotation. You agree the details directly with them.</p>
                  </div>
                </li>
                <li className="hp-track-step">
                  <span className="hp-track-num" aria-hidden="true">
                    <span className="hp-track-num-digits">03</span>
                    <i className="fa-solid fa-circle-check hp-track-num-icon"></i>
                  </span>
                  <div className="hp-track-step-body">
                    <h4>Work gets done</h4>
                    <p>Provider marks the booking complete. You rate the service so other buyers know what to expect.</p>
                  </div>
                </li>
              </ol>
            </article>
          </div>
        </div>
      </section>

      {/* CLOSING DIPTYCH — Phase 2 (15 Dec 2026). Dramatic dark/light split. One call
          for sellers (dark soil surface, serif), one for buyers posting demand (cream,
          serif). The closing full-stop of the page. Copy preserved verbatim per founder
          request (21 Nov 2026). */}
      <section className="hp-diptych" aria-labelledby="hp-sell-title">
        <div className="hp-diptych-inner">
          <article className="hp-diptych-pane hp-diptych-sellers">
            <p className="hp-eyebrow">For sellers</p>
            <h2 id="hp-sell-title" className="hp-diptych-title">
              Are you a <em>Farmer, Dealer,</em> or <em>Service Provider?</em>
            </h2>
            <p className="hp-diptych-copy">
              List your harvests, agricultural inputs, machinery, or expertise directly to serious buyers across Nigeria. Transparent escrow payout and zero listing fees.
            </p>
            <Link to={user ? '/account/post-listing' : '/register'} className="hp-diptych-cta">
              <i className="fa-solid fa-circle-plus" aria-hidden="true"></i> Start Selling Today
            </Link>
          </article>

          <article className="hp-diptych-pane hp-diptych-buyers">
            <p className="hp-eyebrow">For buyers</p>
            <h2 className="hp-diptych-title">
              Sourcing <em>specific crops,</em> feeds, or equipment?
            </h2>
            <p className="hp-diptych-copy">
              Post your exact requirements on the Demand Board. Verified farmers and suppliers will send you competitive quotes directly with no middleman hassle.
            </p>
            <Link to="/demands/new" className="hp-diptych-cta hp-diptych-cta-ghost">
              <i className="fa-solid fa-pen-to-square" aria-hidden="true"></i> Post a Buyer Demand
            </Link>
          </article>
        </div>
      </section>
    </div>
  );
}
