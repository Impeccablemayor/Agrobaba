import type { ReactNode } from 'react';

/**
 * A short message inside a page: what's going on and, optionally, what to do about it.
 *   info = neutral explanation (warm white) · warning = needs attention (amber) ·
 *   danger = blocked or failed (red) · success = done (green)
 */
export function Notice({
  tone = 'info',
  icon,
  title,
  children,
  action,
  role,
}: {
  tone?: 'info' | 'warning' | 'danger' | 'success';
  icon?: string;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  role?: 'note' | 'status' | 'alert';
}) {
  const fallbackIcon = { info: 'fa-circle-info', warning: 'fa-triangle-exclamation', danger: 'fa-circle-exclamation', success: 'fa-circle-check' }[tone];
  return (
    <div className={`ds-notice is-${tone}`} role={role ?? (tone === 'danger' ? 'alert' : 'note')}>
      <i className={`fa-solid ${icon || fallbackIcon} ds-notice-icon`} aria-hidden="true"></i>
      <div className="ds-notice-body">
        {title && <p className="ds-notice-title">{title}</p>}
        {children && <div className="ds-notice-text">{children}</div>}
        {action && <div className="ds-notice-action">{action}</div>}
      </div>
    </div>
  );
}
