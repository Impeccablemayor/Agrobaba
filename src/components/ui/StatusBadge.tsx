/**
 * One status vocabulary for orders, payouts, verifications, disputes and listings.
 * Tone carries colour; the label always carries the meaning (never colour alone).
 * Maps onto the existing `.chip-*` classes so current pages and new ones match.
 *   success = done/verified/paid out · pending = waiting/held/in review (amber)
 *   danger = failed/rejected/cancelled · info = informational (earth brown) · neutral = inactive/draft
 */
export type StatusTone = 'success' | 'pending' | 'danger' | 'info' | 'neutral';

const ICON: Record<StatusTone, string> = {
  success: 'fa-circle-check',
  pending: 'fa-clock',
  danger: 'fa-circle-xmark',
  info: 'fa-circle-info',
  neutral: 'fa-circle-minus',
};

export function StatusBadge({ tone, label, icon = true }: { tone: StatusTone; label: string; icon?: boolean }) {
  return (
    <span className={`chip chip-${tone}`}>
      {icon && <i className={`fa-solid ${ICON[tone]}`} aria-hidden="true"></i>}
      {label}
    </span>
  );
}
