import { Link } from 'react-router-dom';
import { Breadcrumb } from '../../components/Breadcrumb';

/**
 * About AgroBaba (Batch 8). Every claim here matches what the platform does today:
 * no escrow wording, no user counts, no "everyone is verified".
 */
export default function AboutPage() {
  return (
    <div className="ip">
      <section className="ip-hero" aria-labelledby="about-title">
        <div className="ip-wrap ip-hero-inner">
          <h1 id="about-title">Built by farmers, <em>for farmers.</em></h1>
          <p>
            AgroBaba is a marketplace for Nigerian agriculture. Farmers, agro-dealers and agricultural service
            providers list what they offer; buyers find it, order it and pay for it in one place.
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

        <section className="ip-section ip-split" aria-labelledby="about-why">
          <div className="ip-prose">
            <h2 id="about-why" className="ip-section-title">Why we built AgroBaba</h2>
            <p>
              Selling farm produce usually means long chains of middlemen, prices nobody can check, and buyers
              who can’t see who they’re dealing with. Agro-dealers and service providers struggle to reach
              customers beyond their own town.
            </p>
            <p>
              AgroBaba brings these people onto one platform: crops, livestock, fish, feeds, seeds, fertilisers,
              equipment and agricultural services, with clear prices, seller profiles and a safer way to pay.
            </p>
          </div>

          <div className="ip-note" role="note">
            <i className="fa-solid fa-hand-holding-dollar" aria-hidden="true"></i>
            <div>
              <p><strong>How payment works for products</strong></p>
              <p>
                You pay online through Flutterwave. AgroBaba holds your payment until you confirm your order,
                then pays the seller. If something is wrong, you can report it from your order and our team reviews it.
              </p>
              <p>Services are arranged and paid directly with the service provider.</p>
            </div>
          </div>
        </section>

        <section className="ip-section" aria-labelledby="about-values">
          <h2 id="about-values" className="ip-section-title">What we care about</h2>
          <p className="ip-section-lede">The principles behind every feature we build.</p>
          <dl className="ip-values ip-prose">
            <div>
              <dt>Trust</dt>
              <dd>Sellers can verify their identity and business; verified sellers carry a badge. Buyers review the products they’ve bought.</dd>
            </div>
            <div>
              <dt>Clear prices</dt>
              <dd>Registration is free. Sellers pay a 3% commission on completed sales (never on delivery). Buyers see each seller’s price and delivery options at checkout.</dd>
            </div>
            <div>
              <dt>Inclusion</dt>
              <dd>From rural smallholders to city wholesalers, AgroBaba is designed for the phones and data connections people actually use.</dd>
            </div>
            <div>
              <dt>Real income</dt>
              <dd>More direct trade and a wider customer reach should mean more money staying with the people who grow and supply our food.</dd>
            </div>
          </dl>
        </section>

        <section className="ip-cta" aria-labelledby="about-cta">
          <div>
            <h2 id="about-cta">Ready to buy or sell?</h2>
            <p>Browse listings from farmers and dealers, or create a free account to start selling your produce, inputs or services.</p>
          </div>
          <div className="ip-cta-actions">
            <Link to="/register" className="hp-btn hp-btn-primary">
              <i className="fa-solid fa-user-plus" aria-hidden="true"></i> Start selling
            </Link>
            <Link to="/demands" className="hp-btn hp-btn-secondary">
              <i className="fa-solid fa-clipboard-list" aria-hidden="true"></i> See the Demand Board
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
