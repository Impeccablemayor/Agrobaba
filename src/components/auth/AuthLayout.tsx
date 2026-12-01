import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

/** What AgroBaba actually does, for the brand panel. Keep in line with the marketplace skill's
 *  money-and-copy rules: no escrow claims, no rankings, no testimonials we can't attribute. */
const POINTS = [
  'Sell produce, inputs and services to buyers across Nigeria',
  'Post a demand and let sellers respond with their listings',
  'Pay through Flutterwave: AgroBaba holds your payment until you confirm your order',
  'Message buyers and sellers in one place',
  'Free to join and list',
];

function Logo({ className }: { className: string }) {
  return (
    <Link to="/" className={className} aria-label="AgroBaba home">
      <img src="/agrobaba-logo.png" alt="AgroBaba" />
    </Link>
  );
}

/** Sign in / sign up: brand panel beside the form on wide screens; logo above the form on phones.
 *  The form side holds the page's only h1. */
export function AuthSplit({ panelTitle, panelText, children }: { panelTitle: string; panelText: string; children: ReactNode }) {
  return (
    <div className="au-page">
      <div className="au-split">
        <aside className="au-panel" aria-label="About AgroBaba">
          <Logo className="au-panel-logo" />
          <p className="au-panel-title">{panelTitle}</p>
          <p className="au-panel-text">{panelText}</p>
          <ul className="au-points">
            {POINTS.map((p) => (
              <li key={p}><i className="fa-solid fa-check" aria-hidden="true"></i><span>{p}</span></li>
            ))}
          </ul>
        </aside>
        <div className="au-form">
          <Logo className="au-mobile-logo" />
          {children}
        </div>
      </div>
    </div>
  );
}

/** Single-purpose auth screens (forgot/reset password, verify email, admin sign-in). */
export function AuthCard({ icon, title, description, children, tone = 'default' }: {
  icon: string; title: string; description?: ReactNode; children: ReactNode; tone?: 'default' | 'success' | 'danger';
}) {
  return (
    <div className="au-page">
      <div className="au-card">
        <Logo className="au-card-logo" />
        <span className={`au-card-icon is-${tone}`} aria-hidden="true"><i className={`fa-solid ${icon}`}></i></span>
        <h1 className="au-title">{title}</h1>
        {description && <p className="au-subtitle">{description}</p>}
        {children}
      </div>
    </div>
  );
}

export function OrDivider({ children }: { children: ReactNode }) {
  return <p className="au-divider"><span>{children}</span></p>;
}
