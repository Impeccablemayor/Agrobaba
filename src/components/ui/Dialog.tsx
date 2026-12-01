import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

const FOCUSABLE = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Accessible pop-up panel for forms and details (order details, delivery settings, shipment
 * updates). Labelled by its title, Escape and the backdrop close it, focus stays inside and returns
 * to where it was. A full-height sheet on phones, a centred panel from 640px.
 * For yes/no questions use ConfirmDialog instead.
 */
export function Dialog({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  size = 'md',
  busy = false,
}: {
  open: boolean;
  title: ReactNode;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  /** Blocks closing while something is being saved. */
  busy?: boolean;
}) {
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const live = useRef({ onClose, busy });
  useEffect(() => { live.current = { onClose, busy }; });

  useEffect(() => {
    if (!open) return;
    const restore = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.querySelector<HTMLElement>('.ds-dialog-close')?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (!live.current.busy) live.current.onClose();
        return;
      }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.body.style.overflow = previousOverflow;
      restore?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className="ds-dialog-root">
      <div className="ds-dialog-backdrop" aria-hidden="true" onClick={() => { if (!live.current.busy) live.current.onClose(); }} />
      <div
        ref={panelRef}
        className={`ds-dialog ds-dialog-${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
      >
        <div className="ds-dialog-head">
          <div className="ds-dialog-heading">
            <h2 id={titleId} className="ds-dialog-title">{title}</h2>
            {description && <p id={descId} className="ds-dialog-desc">{description}</p>}
          </div>
          <button type="button" className="ds-dialog-close" onClick={onClose} disabled={busy} aria-label="Close">
            <i className="fa-solid fa-xmark" aria-hidden="true"></i>
          </button>
        </div>
        <div className="ds-dialog-body">{children}</div>
        {footer && <div className="ds-dialog-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
