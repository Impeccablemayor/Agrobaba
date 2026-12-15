import { Link } from 'react-router-dom';
import { Breadcrumb } from '../../components/Breadcrumb';

/** Public overview of the Corporate Brand Partnership Programme. */
export default function CorporatePage() {
  return (
    <section className="section corporate-page">
      <div className="container">
        <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Corporate' }]} />

        <header className="corporate-hero">
          <h1>AgroBaba Corporate Brand Partnership Programme</h1>
          <p className="corporate-hero-sub">
            A dedicated platform for agricultural companies to establish an official digital
            presence, market their products and connect with farmers, agro-dealers and
            agribusinesses across the value chain.
          </p>
          <div className="corporate-hero-actions">
            <Link to="/corporate/apply" className="btn-primary">
              <i className="fa-solid fa-paper-plane" aria-hidden="true"></i> Apply as a company
            </Link>
            <Link to="/corporate/dashboard" className="btn-outline">
              <i className="fa-solid fa-gauge" aria-hidden="true"></i> Brand dashboard
            </Link>
            <Link to="/brands" className="btn-outline">
              Browse brand directory
            </Link>
          </div>
        </header>

        <section className="corporate-block">
          <h2>What you get</h2>
          <ul className="corporate-benefits">
            <li><i className="fa-solid fa-circle-check" aria-hidden="true"></i> A verified, dedicated brand storefront on AgroBaba.</li>
            <li><i className="fa-solid fa-circle-check" aria-hidden="true"></i> A catalogue page for your products that farmers and buyers can discover.</li>
            <li><i className="fa-solid fa-circle-check" aria-hidden="true"></i> Clear separation between your official brand and independent AgroBaba sellers who stock your products.</li>
            <li><i className="fa-solid fa-circle-check" aria-hidden="true"></i> Access to marketing opportunities — featured placements, sponsored products and campaigns.</li>
            <li><i className="fa-solid fa-circle-check" aria-hidden="true"></i> A direct channel to enquiries and orders through the AgroBaba marketplace.</li>
          </ul>
        </section>

        <section className="corporate-block">
          <h2>Participation models</h2>
          <div className="corporate-models">
            <article>
              <h3>Self-managed</h3>
              <p>Your team runs the storefront, catalogue and campaign content with AgroBaba's publishing tools.</p>
            </article>
            <article>
              <h3>AgroBaba-managed</h3>
              <p>AgroBaba handles catalogue uploads, merchandising and campaign execution on your behalf.</p>
            </article>
            <article>
              <h3>Hybrid</h3>
              <p>You manage selected content directly while AgroBaba supports agreed marketing and store operations.</p>
            </article>
          </div>
        </section>

        <section className="corporate-block">
          <h2>How verification works</h2>
          <ol className="corporate-steps">
            <li>Submit your company details, brand information and contact channel.</li>
            <li>AgroBaba verifies your identity and your authority to represent the brand.</li>
            <li>Approved companies receive a verified brand storefront and access to the Brands directory.</li>
            <li>Agencies and distributors must evidence their relationship with the manufacturer before an official brand badge is granted.</li>
          </ol>
        </section>

        <section className="corporate-cta">
          <h2>Ready to apply?</h2>
          <p>Submissions are reviewed by AgroBaba's verification team. We'll contact you if we need more information.</p>
          <Link to="/corporate/apply" className="btn-primary">Start your application</Link>
        </section>
      </div>
    </section>
  );
}
