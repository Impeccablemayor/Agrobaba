import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

const FOCUSABLE = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Accessible frame for existing admin pop-ups whose contents are kept as they are (Batch 7).
 * Adds what the old fixed-position divs lacked: dialog semantics named by the pop-up's own first
 * heading, Escape and backdrop to close, focus kept inside and returned afterwards, page scroll lock.
 * New pop-ups should use <Dialog> (title/body/footer) instead.
 */
export function ModalFrame({
  onClose,
  children,
  width = 520,
  variant = 'center',
}: {
  onClose: () => void;
  children: ReactNode;
  width?: number;
  /** 'drawer' slides in from the right (detail views); 'center' is a centred panel. */
  variant?: 'center' | 'drawer';
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });

  useEffect(() => {
    const panel = panelRef.current;
    const restore = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (panel) {
      const heading = panel.querySelector<HTMLElement>('h1, h2, h3, h4');
      if (heading) {
        if (!heading.id) heading.id = `modal-title-${Math.random().toString(36).slice(2, 9)}`;
        panel.setAttribute('aria-labelledby', heading.id);
      }
      (panel.querySelector<HTMLElement>(FOCUSABLE) ?? panel).focus();
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') { e.stopPropagation(); closeRef.current(); return; }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0]; const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.body.style.overflow = previousOverflow;
      restore?.focus?.();
    };
  }, []);

  return createPortal(
    <div className={`ds-modal-root is-${variant}`}>
      <div className="ds-modal-backdrop" aria-hidden="true" onClick={() => closeRef.current()} />
      <div
        ref={panelRef}
        className={`ds-modal-panel is-${variant}`}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        style={{ maxWidth: variant === 'center' ? width : undefined }}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
