import type { ReactNode } from 'react';

export interface Stat {
  label: string;
  value: ReactNode;
  icon?: string;
  /** Short explanation under the label (e.g. "until received and inspected"). */
  hint?: string;
  tone?: 'default' | 'good' | 'wait' | 'bad' | 'muted';
}

/**
 * Compact figures for account, seller and admin screens: label first, figure big, optional hint.
 * Two per row on phones, up to four on wide screens. Sentence-case labels (no tiny capitals).
 */
export function StatGrid({ stats, label, columns = 4 }: { stats: Stat[]; label?: string; columns?: 3 | 4 }) {
  return (
    <dl className={`ds-stats ds-stats-${columns}`} aria-label={label}>
      {stats.map((s) => (
        <div key={s.label} className={`ds-stat${s.tone && s.tone !== 'default' ? ` is-${s.tone}` : ''}`}>
          <dt>
            {s.icon && <i className={`fa-solid ${s.icon}`} aria-hidden="true"></i>}
            <span>{s.label}</span>
          </dt>
          <dd>{s.value}</dd>
          {s.hint && <dd className="ds-stat-hint">{s.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}
