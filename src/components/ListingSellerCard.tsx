import type { ReactNode } from 'react';
import { roleLabel } from '../lib/format';

/**
 * "Sold by" / "Provided by" block on the product and service pages: who the seller is, their
 * verification state (only what the API says) and where they are. Actions (message, etc.) are
 * passed in so each page keeps its own behaviour.
 */
export function ListingSellerCard({
  title,
  name,
  role,
  verified,
  businessVerified,
  location,
  children,
}: {
  title: string;
  name: string;
  role?: string | null;
  verified: boolean;
  businessVerified?: boolean;
  location?: string | null;
  children?: ReactNode;
}) {
  const initial = (name || '?').trim().charAt(0).toUpperCase();
  return (
    <section className="seller-card" aria-labelledby="seller-card-title">
      <h2 id="seller-card-title" className="seller-card-title">{title}</h2>
      <div className="seller-card-who">
        <span className="seller-card-avatar" aria-hidden="true">{initial}</span>
        <div className="seller-card-text">
          <p className="seller-card-name">{name}</p>
          {role && <p className="seller-card-role">{roleLabel(role)}</p>}
        </div>
      </div>
      <ul className="seller-card-facts">
        <li>
          {verified ? (
            <span className="verified-chip"><i className="fa-solid fa-circle-check" aria-hidden="true"></i> Verified seller</span>
          ) : (
            <span className="chip chip-neutral">Not yet verified</span>
          )}
        </li>
        {businessVerified && (
          <li><span className="business-chip"><i className="fa-solid fa-building" aria-hidden="true"></i> Registered business</span></li>
        )}
        {location && (
          <li className="seller-card-location"><i className="fa-solid fa-location-dot" aria-hidden="true"></i> {location}</li>
        )}
      </ul>
      {children && <div className="seller-card-actions">{children}</div>}
    </section>
  );
}
