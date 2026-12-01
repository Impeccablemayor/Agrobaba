import type { ReactNode } from 'react';

/**
 * Empty state that teaches the next step (Leaf & Loam design system).
 * Say what is missing and what the user can do; pass the action as `action` (usually a Link/button).
 *
 *   <EmptyState icon="fa-box-open" title="No listings yet" action={<Link className="btn-primary" …/>}>
 *     Post your first produce so buyers can find it.
 *   </EmptyState>
 */
export function EmptyState({
  icon = 'fa-seedling',
  title,
  children,
  action,
  compact = false,
}: {
  icon?: string;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`ds-empty${compact ? ' ds-empty-compact' : ''}`}>
      <span className="ds-empty-icon" aria-hidden="true"><i className={`fa-solid ${icon}`}></i></span>
      <h2 className="ds-empty-title">{title}</h2>
      {children && <p className="ds-empty-text">{children}</p>}
      {action && <div className="ds-empty-action">{action}</div>}
    </div>
  );
}
