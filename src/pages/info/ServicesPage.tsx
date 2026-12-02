import { Link } from 'react-router-dom';
import { Breadcrumb } from '../../components/Breadcrumb';
import { useAuth } from '../../contexts/AuthContext';
import { useCategories } from '../../hooks/queries/useCategories';
import { getSectionIdByCode } from '../../lib/categories';
import type { Category, Role } from '../../types';

/**
 * /services. The footer links here as "Agricultural Services": what can be booked (each tile opens
 * that category in the shop), how booking works, and a call to providers. Services are booked, never
 * carted or paid in-app, so this page makes no payment-protection claims (DESIGN.md, Service pattern).
 */
type Tint = 'is-green' | 'is-amber' | 'is-brown';

/** Codes match CategorySeeder's "services" section, so each tile can link to its real category. */
const SERVICE_KINDS: Array<{ code: string; icon: string; tint: Tint; title: string; text: string }> = [
  { code: 'services.equipment_hire', icon: 'fa-tractor', tint: 'is-green', title: 'Equipment hire', text: 'Hire tractors, harvesters and irrigation equipment for the work you need done.' },
  { code: 'services.veterinary', icon: 'fa-stethoscope', tint: 'is-amber', title: 'Veterinary care', text: 'Vets who care for livestock and poultry.' },
  { code: 'services.consultancy', icon: 'fa-seedling', tint: 'is-brown', title: 'Consultancy', text: 'Agronomy advice for better yields, and help running the farm as a business.' },
  { code: 'services.logistics', icon: 'fa-truck', tint: 'is-green', title: 'Logistics', text: 'Haulage from farm to market, and cold-chain transport for perishables.' },
  { code: 'services.training', icon: 'fa-graduation-cap', tint: 'is-amber', title: 'Training', text: 'Practical farm training and certification courses for you or your workers.' },
  { code: 'services.soil_testing', icon: 'fa-flask', tint: 'is-brown', title: 'Soil testing', text: 'Know what your soil needs before you plant or buy fertiliser.' },
  { code: 'services.land_preparation', icon: 'fa-mountain-sun', tint: 'is-green', title: 'Land preparation', text: 'Clearing and tilling so your land is ready for the season.' },
  { code: 'services.storage', icon: 'fa-warehouse', tint: 'is-amber', title: 'Storage', text: 'Warehousing and cold storage to keep your harvest until you sell.' },
];

const STEPS: Array<[title: string, text: string, icon: string]> = [
  ['Send a request', 'Pick a service and tell the provider the date, the location and what you need.', 'fa-paper-plane'],
  ['The provider replies', 'They accept, decline or send you a quote. You’ll see it in Messages and My bookings.', 'fa-comments'],
  ['Agree the details', 'Confirm the price, timing and how you’ll pay, then the provider does the work.', 'fa-handshake'],
];

const REASONS: Array<{ icon: string; tint: Tint; title: string; text: string }> = [
  { icon: 'fa-user-check', tint: 'is-green', title: 'Verified providers', text: 'Providers can verify their identity with AgroBaba. Verified providers carry a badge on their services.' },
  { icon: 'fa-comments', tint: 'is-amber', title: 'Talk before you commit', text: 'Ask questions and agree the job in Messages, so the details are written down in one place.' },
  { icon: 'fa-clipboard-list', tint: 'is-brown', title: 'Can’t find it? Ask for it', text: 'Post what you need on the Demand Board and providers respond to you.' },
];

/** Where "offer your services" should take this visitor, or null when it doesn't apply to them. */
function providerAction(role: Role | undefined): { href: string; label: string; icon: string } | null {
  if (!role) return { href: '/register', label: 'Create a free account', icon: 'fa-user-plus' };
  if (role === 'buyer') return { href: '/account/become-seller', label: 'Start offering services', icon: 'fa-briefcase' };
  if (role === 'service-provider') return { href: '/account/post-listing', label: 'Post a service', icon: 'fa-circle-plus' };
  return null; // farmers, agro-dealers and admins can't become providers on this account
}

function categoryHref(categories: Category[], code: string, fallback: string): string {
  const id = categories.find((c) => c.code === code)?.id;
  return id ? `/shop?categoryId=${encodeURIComponent(id)}` : fallback;
}

export default function ServicesPage() {
  const { user } = useAuth();
  const { data: categories = [] } = useCategories();
  const servicesId = getSectionIdByCode(categories, 'services');
  const browseServices = servicesId ? `/shop?categoryId=${encodeURIComponent(servicesId)}` : '/shop';
  const offer = providerAction(user?.role);

  return (
    <div className="ip">
      <section className="ip-hero" aria-labelledby="svc-title">
        <div className="ip-wrap ip-hero-inner">
          <h1 id="svc-title">The help your farm needs, <em>booked in a few taps.</em></h1>
          <p>
            Find vets, consultants, trainers, equipment owners and transporters who work with farms.
            Send a request, get a reply, and agree the details with the provider.
          </p>
          <div className="ip-hero-actions">
            <Link to={browseServices} className="hp-btn hp-btn-primary">
              <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i> Browse services
            </Link>
            {offer && (
              <Link to={offer.href} className="hp-btn hp-btn-ghost-light">
                <i className="fa-solid fa-briefcase" aria-hidden="true"></i> Offer your services
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="ip-wrap">
        <div className="ip-crumbs">
          <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Agricultural services' }]} />
        </div>

        <section className="ip-section" aria-labelledby="svc-kinds">
          <div className="ip-center-head">
            <h2 id="svc-kinds" className="ip-section-title">What you can book</h2>
            <p className="ip-section-lede">Choose a service to see the providers offering it.</p>
          </div>
          <ul className="ip-cards ip-cards-4">
            {SERVICE_KINDS.map((kind) => (
              <li key={kind.code}>
                <Link to={categoryHref(categories, kind.code, browseServices)} className="ip-panel ip-card ip-tile">
                  <span className={`ip-icon ${kind.tint}`} aria-hidden="true"><i className={`fa-solid ${kind.icon}`}></i></span>
                  <h3>{kind.title}</h3>
                  <p>{kind.text}</p>
                  <span className="ip-tile-more">See providers <i className="fa-solid fa-arrow-right" aria-hidden="true"></i></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="ip-section" aria-labelledby="svc-how">
          <div className="ip-center-head">
            <h2 id="svc-how" className="ip-section-title">How booking works</h2>
            <p className="ip-section-lede">Three steps from request to work done.</p>
          </div>
          <ol className="ip-flow">
            {STEPS.map(([title, text, icon], i) => (
              <li key={title} className="ip-flow-step">
                <span className="ip-flow-dot" aria-hidden="true">
                  <i className={`fa-solid ${icon}`}></i>
                  <span className="ip-flow-num">{i + 1}</span>
                </span>
                <div className="ip-flow-body">
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="ip-footnote">
            <i className="fa-solid fa-circle-info" aria-hidden="true"></i>
            <span>You pay the provider directly. AgroBaba doesn’t take or hold payment for services, so agree the price and how you’ll pay before work starts.</span>
          </p>
        </section>

        <section className="ip-section" aria-labelledby="svc-why">
          <div className="ip-center-head">
            <h2 id="svc-why" className="ip-section-title">Why book through AgroBaba</h2>
          </div>
          <ul className="ip-cards ip-cards-3">
            {REASONS.map((r) => (
              <li key={r.title} className="ip-panel ip-card">
                <span className={`ip-icon ${r.tint}`} aria-hidden="true"><i className={`fa-solid ${r.icon}`}></i></span>
                <h3>{r.title}</h3>
                <p>{r.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <div className="ip-banners">
          {offer && (
            <section className="ip-banner is-green" aria-labelledby="svc-cta">
              <i className="fa-solid fa-briefcase ip-banner-mark" aria-hidden="true"></i>
              <h2 id="svc-cta">Do you provide agricultural services?</h2>
              <p>
                {user?.role === 'service-provider'
                  ? 'List another service and receive requests from farmers and buyers.'
                  : user?.role === 'buyer'
                    ? 'Switch your account to a service provider, list what you offer, and receive requests. No second account needed.'
                    : 'Create a free account as a service provider, list what you offer, and receive requests from farmers and buyers.'}
              </p>
              <div className="ip-banner-actions">
                <Link to={offer.href} className="hp-btn hp-btn-primary">
                  <i className={`fa-solid ${offer.icon}`} aria-hidden="true"></i> {offer.label}
                </Link>
              </div>
            </section>
          )}
          <section className="ip-banner is-warm" aria-labelledby="svc-help">
            <i className="fa-solid fa-headset ip-banner-mark" aria-hidden="true"></i>
            <h2 id="svc-help">Need help finding a provider?</h2>
            <p>Tell us what you’re looking for and where, and our team will help where we can.</p>
            <div className="ip-banner-actions">
              <Link to="/contact" className="hp-btn hp-btn-secondary">
                <i className="fa-solid fa-headset" aria-hidden="true"></i> Talk to us
              </Link>
              <Link to="/demands/new" className="hp-btn hp-btn-secondary">
                <i className="fa-solid fa-pen-to-square" aria-hidden="true"></i> Post a demand
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
