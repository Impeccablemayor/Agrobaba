import { Link } from 'react-router-dom';
import { Breadcrumb } from '../../components/Breadcrumb';

/**
 * About AgroBaba. Structure restored from the pre-redesign page at the founder's request (30 Nov 2026):
 * story hero, mission + pillars, core values, why choose AgroBaba, two closing banners.
 * Every claim matches what the platform does today: no escrow wording, no user counts,
 * no "everyone is verified", no "all 36 states".
 */

type Tint = 'green' | 'amber' | 'brown';

const PILLARS: [string, Tint, string, string][] = [
  ['fa-shield-halved', 'green', 'Payment protection', 'AgroBaba holds your payment until you confirm your order, then pays the seller.'],
  ['fa-handshake', 'brown', 'Direct market access', 'Buy straight from farmers, agro-dealers and service providers, and message them in the app.'],
  ['fa-mobile-screen', 'amber', 'Built for Nigerian phones', 'Light pages designed for mid-range phones and the data connections people actually use.'],
];

const VALUES: [string, Tint, string, string][] = [
  ['fa-handshake', 'green', 'Trust', 'Sellers can verify their identity and business; verified sellers carry a badge. Buyers review the products they’ve bought.'],
  ['fa-scale-balanced', 'amber', 'Transparency', 'Registration is free. Sellers pay a 3% commission on completed sales, never on delivery. Buyers see each seller’s price and delivery options before paying.'],
  ['fa-earth-africa', 'brown', 'Inclusion', 'From rural smallholders to city wholesalers, AgroBaba is designed for everyone who feeds Nigeria.'],
  ['fa-arrow-trend-up', 'green', 'Real impact', 'More direct trade and a wider customer reach should mean more money staying with the people who grow and supply our food.'],
];

const ADVANTAGES: [string, Tint, string, string][] = [
  ['fa-shield-halved', 'green', 'Payment protection', 'Pay online through Flutterwave. If something is wrong, report it from your order before the seller is paid.'],
  ['fa-circle-check', 'green', 'Verified sellers', 'Look for the verified badge: sellers who have confirmed their identity and business with AgroBaba.'],
  ['fa-star', 'amber', 'Honest reviews', 'Buyers review the products they’ve bought, so reliable sellers build a reputation over time.'],
  ['fa-comments', 'brown', 'Direct messaging', 'Message sellers and service providers in the app to agree quantities, delivery and details.'],
  ['fa-clipboard-list', 'amber', 'Demand Board', 'Buyers post what they need, with quantity, budget and location, and sellers respond with their listings.'],
  ['fa-truck-fast', 'brown', 'Delivery options', 'Seller delivery or AgroBaba delivery, depending on the seller and your state.'],
];

function Icon({ icon, tint }: { icon: string; tint: Tint }) {
  return (
    <span className={`ip-icon is-${tint}`} aria-hidden="true">
      <i className={`fa-solid ${icon}`}></i>
    </span>
  );
}

export default function AboutPage() {
  return (
    <div className="ip ip-about">
      <section className="ip-hero" aria-labelledby="about-title">
        <div className="ip-wrap ip-hero-inner">
          <p className="ip-badge"><i className="fa-solid fa-leaf" aria-hidden="true"></i> Our story &amp; vision</p>
          <h1 id="about-title">Built by farmers, <em>for farmers.</em></h1>
          <p>
            And for everyone who feeds Nigeria: smallholder farmers in rural communities, agro-dealers,
            commercial buyers and agricultural service providers, trading in one place.
          </p>
          <div className="ip-hero-actions">
            <Link to="/shop" className="hp-btn hp-btn-primary">
              <i className="fa-solid fa-store" aria-hidden="true"></i> Browse the marketplace
            </Link>
            <Link to="/register" className="hp-btn hp-btn-ghost-light">
              <i className="fa-solid fa-user-plus" aria-hidden="true"></i> Create a free account
            </Link>
          </div>
        </div>
      </section>

      <div className="ip-wrap">
        <div className="ip-crumbs">
          <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'About us' }]} />
        </div>

        {/* Mission + pillars */}
        <section className="ip-section ip-mission" aria-labelledby="about-mission">
          <div className="ip-panel ip-mission-card">
            <p className="ip-eyebrow"><i className="fa-solid fa-bullseye" aria-hidden="true"></i> The AgroBaba mission</p>
            <h2 id="about-mission" className="ip-section-title">Fairer, simpler agricultural trade</h2>
            <div className="ip-prose">
              <p>
                Selling farm produce usually means long chains of middlemen, prices nobody can check, and buyers
                who can’t see who they’re dealing with. Agro-dealers and service providers struggle to reach
                customers beyond their own town.
              </p>
              <p>
                AgroBaba brings these people onto one platform: crops, livestock, fish, feeds, seeds, fertilisers,
                equipment and agricultural services, with clear prices, seller profiles and a safer way to pay.
                Farmers get direct market access, buyers get sellers they can check, and agro-dealers get a
                dependable place to grow.
              </p>
            </div>
          </div>

          <ul className="ip-pillars">
            {PILLARS.map(([icon, tint, title, text]) => (
              <li key={title} className="ip-panel ip-pillar">
                <Icon icon={icon} tint={tint} />
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Core values */}
        <section className="ip-section" aria-labelledby="about-values">
          <div className="ip-center-head">
            <p className="ip-eyebrow"><i className="fa-solid fa-seedling" aria-hidden="true"></i> Guiding principles</p>
            <h2 id="about-values" className="ip-section-title">Our core values</h2>
            <p className="ip-section-lede">The principles behind every feature we build.</p>
          </div>
          <ul className="ip-cards ip-cards-4">
            {VALUES.map(([icon, tint, title, text]) => (
              <li key={title} className="ip-panel ip-card is-centered">
                <Icon icon={icon} tint={tint} />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Why choose AgroBaba */}
        <section className="ip-section" aria-labelledby="about-why">
          <div className="ip-center-head">
            <p className="ip-eyebrow"><i className="fa-solid fa-check-double" aria-hidden="true"></i> Built for farmers &amp; buyers</p>
            <h2 id="about-why" className="ip-section-title">Why choose AgroBaba?</h2>
            <p className="ip-section-lede">A marketplace designed for how Nigerian agriculture actually trades.</p>
          </div>
          <ul className="ip-cards ip-cards-3">
            {ADVANTAGES.map(([icon, tint, title, text]) => (
              <li key={title} className="ip-panel ip-card">
                <Icon icon={icon} tint={tint} />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
          <p className="ip-footnote">
            <i className="fa-solid fa-circle-info" aria-hidden="true"></i>
            Services work differently: they are booked with the provider, and the price and payment are agreed directly with them.
          </p>
        </section>

        {/* Closing banners: one for sellers, one for buyers */}
        <section className="ip-banners" aria-label="Get started">
          <div className="ip-banner is-green">
            <i className="fa-solid fa-tractor ip-banner-mark" aria-hidden="true"></i>
            <h2>Ready to start selling?</h2>
            <p>List your produce, inputs or services for free and reach buyers beyond your town. You only pay a 3% commission when a sale completes.</p>
            <Link to="/register" className="hp-btn hp-btn-primary">
              <i className="fa-solid fa-user-plus" aria-hidden="true"></i> Create a free account
            </Link>
          </div>
          <div className="ip-banner is-warm">
            <i className="fa-solid fa-basket-shopping ip-banner-mark" aria-hidden="true"></i>
            <h2>Looking to source produce?</h2>
            <p>Browse listings from farmers and dealers, or post exactly what you need on the Demand Board and let sellers respond.</p>
            <div className="ip-banner-actions">
              <Link to="/shop" className="hp-btn hp-btn-primary">
                <i className="fa-solid fa-store" aria-hidden="true"></i> Browse the marketplace
              </Link>
              <Link to="/demands" className="hp-btn hp-btn-secondary">
                <i className="fa-solid fa-clipboard-list" aria-hidden="true"></i> See the Demand Board
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
