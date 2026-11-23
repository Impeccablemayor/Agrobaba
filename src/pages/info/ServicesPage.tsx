import { Link } from 'react-router-dom';
import { Breadcrumb } from '../../components/Breadcrumb';
import { useCategories } from '../../hooks/queries/useCategories';
import { getSectionIdByCode } from '../../lib/categories';

/**
 * /services (Batch 8). The footer links here as "Agricultural Services", so the page explains
 * agricultural services on AgroBaba and how booking works (same steps as the service page),
 * followed by what the rest of the platform offers. Services are booked, never carted or paid in-app.
 */
const SERVICE_KINDS = [
  'Equipment hire: tractors, harvesters, irrigation',
  'Veterinary care for livestock and poultry',
  'Agronomy and farm business consultancy',
  'Logistics: haulage and cold-chain transport',
  'Farm training and certification courses',
  'Soil testing',
  'Land preparation: clearing and tilling',
  'Storage, warehousing and cold storage',
];

const FEATURES: Array<[icon: string, title: string, text: string]> = [
  ['fa-hand-holding-dollar', 'Safer payment for products', 'Pay online through Flutterwave. AgroBaba holds your payment until you confirm your order, then pays the seller.'],
  ['fa-clipboard-list', 'Demand Board', 'Can’t find what you need? Post exactly what you’re looking for, and sellers respond with quotes.'],
  ['fa-comments', 'Messages', 'Talk to buyers and sellers in the app to agree quantity, price and delivery before you commit.'],
  ['fa-user-check', 'Verified sellers', 'Sellers can verify their identity and business with AgroBaba. Verified sellers carry a badge on their listings.'],
  ['fa-star', 'Reviews', 'Buyers review the products they’ve bought, so good sellers build a reputation others can see.'],
  ['fa-truck', 'Delivery options', 'Sellers set where they deliver. At checkout you choose AgroBaba or seller delivery, and whether to pay the delivery fee online or on arrival.'],
];

export default function ServicesPage() {
  const { data: categories = [] } = useCategories();
  const servicesId = getSectionIdByCode(categories, 'services');
  const browseServices = servicesId ? `/shop?categoryId=${encodeURIComponent(servicesId)}` : '/shop';

  return (
    <div className="ip">
      <div className="ip-wrap">
        <div className="ip-crumbs">
          <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Agricultural services' }]} />
        </div>

        <header className="ip-head">
          <h1>Agricultural services, booked through AgroBaba</h1>
          <p>
            Find vets, consultants, trainers, equipment owners and transporters who work with farms, and request
            their help in a few taps. Providers list their services; you send a request and agree the details with them.
          </p>
          <div className="ip-hero-actions">
            <Link to={browseServices} className="hp-btn hp-btn-primary">
              <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i> Browse services
            </Link>
            <Link to="/register" className="hp-btn hp-btn-secondary">
              <i className="fa-solid fa-briefcase" aria-hidden="true"></i> Offer your services
            </Link>
          </div>
        </header>

        <section className="ip-section ip-split" aria-labelledby="svc-how">
          <div>
            <h2 id="svc-how" className="ip-section-title">How booking a service works</h2>
            <ol className="ip-steps">
              <li><strong>Send a request.</strong> Share the date, the location and what you need.</li>
              <li><strong>The provider replies.</strong> They accept, decline or send a quote. You’ll see it in Messages and My Bookings.</li>
              <li><strong>Agree the details.</strong> There is no in-app payment for services: agree the price and how to pay directly with the provider.</li>
            </ol>
          </div>
          <div>
            <h2 className="ip-section-title">Services you can find</h2>
            <ul className="ip-steps ip-kinds">
              {SERVICE_KINDS.map((kind) => <li key={kind}>{kind}</li>)}
            </ul>
          </div>
        </section>

        <section className="ip-section" aria-labelledby="svc-platform">
          <h2 id="svc-platform" className="ip-section-title">Also on AgroBaba</h2>
          <p className="ip-section-lede">The tools that help farmers, agro-dealers and buyers trade with confidence.</p>
          <ul className="ip-features">
            {FEATURES.map(([icon, title, text]) => (
              <li key={title}>
                <i className={`fa-solid ${icon}`} aria-hidden="true"></i>
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="ip-cta" aria-labelledby="svc-cta">
          <div>
            <h2 id="svc-cta">Do you provide agricultural services?</h2>
            <p>Create a free account as a service provider, list what you offer, and receive requests from farmers and buyers.</p>
          </div>
          <div className="ip-cta-actions">
            <Link to="/register" className="hp-btn hp-btn-primary">
              <i className="fa-solid fa-user-plus" aria-hidden="true"></i> Create a free account
            </Link>
            <Link to="/contact" className="hp-btn hp-btn-secondary">
              <i className="fa-solid fa-headset" aria-hidden="true"></i> Talk to us
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
