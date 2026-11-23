import { Link } from 'react-router-dom';

/** 404 (Batch 8): says what happened and offers the likely next steps. */
export default function NotFoundPage() {
  return (
    <div className="ip">
      <div className="ip-wrap ip-404">
        <span className="ip-404-mark" aria-hidden="true"><i className="fa-solid fa-seedling"></i></span>
        <h1>We couldn’t find that page</h1>
        <p>The link may be old, or the listing may have been removed. Try the marketplace, or search for what you need.</p>
        <div className="ip-404-actions">
          <Link to="/shop" className="hp-btn hp-btn-primary">
            <i className="fa-solid fa-store" aria-hidden="true"></i> Browse the marketplace
          </Link>
          <Link to="/" className="hp-btn hp-btn-secondary">
            <i className="fa-solid fa-house" aria-hidden="true"></i> Go to the home page
          </Link>
        </div>
        <ul className="ip-404-links" aria-label="Other places to go">
          <li><Link to="/demands">Demand Board</Link></li>
          <li><Link to="/services">Agricultural services</Link></li>
          <li><Link to="/contact">Contact us</Link></li>
        </ul>
      </div>
    </div>
  );
}
