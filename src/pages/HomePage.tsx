import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useProducts } from '../hooks/queries/useProducts';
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

function SectionHead({ title, intro, linkTo, linkLabel, icon }: {
  title: string; intro?: string; linkTo?: string; linkLabel?: string; icon?: string;
}) {
  return (
    <div className="hp-section-head">
      <div>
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

  // The home page shows at most 8 featured + 4 produce + 4 services (16 items). Capping to 60 on
  // the server lets those rails still find mixed-category items without serialising hundreds of
  // DTOs on every visit. The full list stays uncapped on /shop.
  const { data: products = [] } = useProducts({ limit: 60 });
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
      {/* HERO: what AgroBaba is, search first, two clear paths */}
      <section className="hp-hero" aria-labelledby="hp-hero-title">
        <div className="container hp-hero-grid">
          <div className="hp-hero-copy">
            <h1 id="hp-hero-title" className="hp-h1">
              Buy and sell farm produce, inputs and services across Nigeria
            </h1>
            <p className="hp-lede">
              Farmers, agro-dealers and service providers list here. Buyers search, compare sellers and order,
              or post what they need on the Demand Board.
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

            <p className="hp-pay-note">
              <i className="fa-solid fa-shield-halved" aria-hidden="true"></i>
              <span>
                Product orders are paid through AgroBaba. Sellers are paid after delivery is confirmed.
              </span>
            </p>
          </div>

          <figure className="hp-hero-media">
            <picture>
              <source srcSet="/hero-agriculture.webp" type="image/webp" />
              <img
                src="/hero-agriculture.jpg"
                alt="Farmer carrying a crate of fresh vegetables and maize through a green field"
                width={1120}
                height={625}
                loading="eager"
                fetchPriority="high"
              />
            </picture>
            <figcaption className="hp-hero-caption">
              <i className="fa-solid fa-wheat-awn" aria-hidden="true"></i>
              Produce, livestock, inputs, equipment and services
            </figcaption>
          </figure>
        </div>
      </section>

      {/* TRUST STRIP: restored from the pre-redesign home page (founder, 30 Nov 2026); copy kept accurate
          to what the platform does today (verification is optional, delivery depends on seller and state). */}
      <section className="hp-trust" aria-label="Why buy on AgroBaba">
        <ul className="container hp-trust-grid">
          <li className="hp-trust-item">
            <span className="hp-trust-icon is-green" aria-hidden="true"><i className="fa-solid fa-user-check"></i></span>
            <div>
              <h3>Verified sellers</h3>
              <p>Look for the verified badge: sellers who have confirmed their identity and business.</p>
            </div>
          </li>
          <li className="hp-trust-item">
            <span className="hp-trust-icon is-brown" aria-hidden="true"><i className="fa-solid fa-handshake"></i></span>
            <div>
              <h3>Direct market trade</h3>
              <p>Buy straight from farmers, agro-dealers and service providers.</p>
            </div>
          </li>
          <li className="hp-trust-item">
            <span className="hp-trust-icon is-amber" aria-hidden="true"><i className="fa-solid fa-shield-halved"></i></span>
            <div>
              <h3>Payment protection</h3>
              <p>AgroBaba holds your payment until you confirm your order, then pays the seller.</p>
            </div>
          </li>
          <li className="hp-trust-item">
            <span className="hp-trust-icon is-green" aria-hidden="true"><i className="fa-solid fa-truck-fast"></i></span>
            <div>
              <h3>Delivery across states</h3>
              <p>Seller delivery or AgroBaba delivery, depending on the seller and your state.</p>
            </div>
          </li>
        </ul>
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

      {/* CATEGORIES: straight after the hero so discovery starts on the first scroll */}
      <section className="hp-section hp-shelf" aria-labelledby="hp-cat-title">
        <div className="container">
          <div className="hp-section-head">
            <h2 id="hp-cat-title" className="hp-h2">Shop by category</h2>
            <Link to="/shop" className="hp-see-all">
              All listings <i className="fa-solid fa-arrow-right" aria-hidden="true"></i>
            </Link>
          </div>
          <ul className="hp-cat-grid">
            {CATEGORY_TILES.map((c) => (
              <li key={c.code}>
                <Link to={sectionHref(c.code)} className="hp-cat">
                  <span className="hp-cat-icon" aria-hidden="true"><i className={`fa-solid ${c.icon}`}></i></span>
                  <span className="hp-cat-text">
                    <span className="hp-cat-name">{getSectionNameByCode(categories, c.code, c.name)}</span>
                    <span className="hp-cat-note">{c.note}</span>
                  </span>
                </Link>
              </li>
            ))}
            <li>
              <Link to="/shop" className="hp-cat hp-cat-all">
                <span className="hp-cat-icon" aria-hidden="true"><i className="fa-solid fa-grip"></i></span>
                <span className="hp-cat-text">
                  <span className="hp-cat-name">All categories</span>
                  <span className="hp-cat-note">Browse every listing</span>
                </span>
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
            <SectionHead title="Recommended for you" intro="Based on what you told us and what you browse." />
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
        <section className="hp-section hp-shelf">
          <div className="container">
            <SectionHead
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
      <section className="hp-section hp-shelf" aria-labelledby="hp-demand-title">
        <div className="container">
          <div className="hp-section-head">
            <div>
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

      {/* HOW AGROBABA WORKS (accurate to today's order flow) */}
      <section className="hp-section hp-shelf" aria-labelledby="hp-how-title">
        <div className="container">
          <div className="hp-how-head">
            <p className="hp-how-eyebrow">Buying on AgroBaba</p>
            <h2 id="hp-how-title" className="hp-h2">How AgroBaba works</h2>
            <p className="hp-section-intro">Three steps for products such as produce, livestock, inputs and equipment.</p>
          </div>
          <ol className="hp-steps">
            <li className="hp-step" data-step="01">
              <span className="hp-step-icon is-green" aria-hidden="true"><i className="fa-solid fa-magnifying-glass"></i></span>
              <h3>Find what you need</h3>
              <p>Search or browse by category and compare price per unit, minimum order, location and seller. Can&apos;t find it? Post a demand and let sellers respond.</p>
            </li>
            <li className="hp-step" data-step="02">
              <span className="hp-step-icon is-amber" aria-hidden="true"><i className="fa-solid fa-cart-shopping"></i></span>
              <h3>Order and pay online</h3>
              <p>Check out once, even with items from several sellers. Each seller sends their part separately. Choose seller delivery or AgroBaba delivery where available.</p>
            </li>
            <li className="hp-step" data-step="03">
              <span className="hp-step-icon is-brown" aria-hidden="true"><i className="fa-solid fa-box-open"></i></span>
              <h3>Receive and confirm</h3>
              <p>Confirm when your order arrives and check it during the inspection period. If something is wrong, report a problem before the seller is paid.</p>
            </li>
          </ol>
          <p className="hp-note">
            <i className="fa-solid fa-circle-info" aria-hidden="true"></i>
            Services work differently: you send a booking request, the provider accepts or sends a quotation, and you agree the details with them.
          </p>
        </div>
      </section>

      {/* SELL / SOURCE BAND */}
      <section className="hp-band" aria-labelledby="hp-sell-title">
        <div className="container hp-band-grid">
          <div className="hp-band-main">
            {/* Copy restored to the pre-redesign wording at the founder's request (21 Nov 2026). */}
            <h2 id="hp-sell-title" className="hp-band-title">Are you a Farmer, Dealer, or Service Provider?</h2>
            <p>
              List your harvests, agricultural inputs, machinery, or expertise directly to serious buyers across Nigeria. Transparent escrow payout and zero listing fees.
            </p>
            <Link to={user ? '/account/post-listing' : '/register'} className="hp-btn hp-btn-accent">
              <i className="fa-solid fa-circle-plus" aria-hidden="true"></i> Start Selling Today
            </Link>
          </div>
          <div className="hp-band-side">
            <h2 className="hp-band-title">Sourcing Specific Crops, Feeds, or Equipment?</h2>
            <p>Post your exact requirements on the Demand Board. Verified farmers and suppliers will send you competitive quotes directly with no middleman hassle.</p>
            <Link to="/demands/new" className="hp-btn hp-btn-ghost-light">
              <i className="fa-solid fa-pen-to-square" aria-hidden="true"></i> Post a Buyer Demand
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
