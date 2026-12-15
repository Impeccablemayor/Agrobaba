import type { ReactNode } from 'react';

/**
 * Page title block for account, seller and admin screens: one h1, a one-line purpose, and the
 * page's main actions on the right (stacked on phones). Pages without an h1 were an audit finding.
 */
export function PageHeader({
  title,
  description,
  actions,
  breadcrumb,
  eyebrow,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  breadcrumb?: ReactNode;
  /** Optional short italic serif eyebrow shown above the title. */
  eyebrow?: string;
}) {
  return (
    <header className="ds-page-header">
      {breadcrumb}
      <div className="ds-page-header-row">
        <div className="ds-page-header-text">
          {eyebrow && <p className="ds-page-eyebrow">{eyebrow}</p>}
          <h1 className="ds-page-title">{title}</h1>
          {description && <p className="ds-page-description">{description}</p>}
        </div>
        {actions && <div className="ds-page-actions">{actions}</div>}
      </div>
    </header>
  );
}
