import { useEffect, useId, useRef, useState } from 'react';

export interface ActionMenuItem {
  label: string;
  icon: string;
  onClick: () => void;
  danger?: boolean;
}

/**
 * Row "⋮" menu. Same props/behaviour as before; Batch 1 adds an accessible name, Escape to close,
 * keyboard focus on open, and fixed positioning so the menu is never clipped by a scrolling table
 * (`.admin-table-wrap` has overflow-x: auto).
 */
export function ActionMenu({ items, label = 'More actions' }: { items: ActionMenuItem[]; label?: string }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') { setOpen(false); triggerRef.current?.focus(); }
    }
    function close() { setOpen(false); }
    // Opening can itself scroll a wide table to reveal the trigger; ignore scrolls in the first
    // moment so that scroll does not close the menu it just opened.
    const openedAt = Date.now();
    function closeOnScroll() { if (Date.now() - openedAt > 250) setOpen(false); }
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', closeOnScroll, true);
    // preventScroll: a focus-scroll would fire the scroll listener above and close the menu at once.
    menuRef.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', closeOnScroll, true);
    };
  }, [open]);

  function toggle() {
    if (!open && triggerRef.current) {
      const r = triggerRef.current.getBoundingClientRect();
      setPos({ top: r.bottom + 4, right: Math.max(8, window.innerWidth - r.right) });
    }
    setOpen((o) => !o);
  }

  return (
    <div className="action-menu" ref={ref} onClick={(e) => e.stopPropagation()}>
      <button
        ref={triggerRef}
        type="button"
        className="action-menu-trigger"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={toggle}
      >
        <i className="fa-solid fa-ellipsis-vertical" aria-hidden="true"></i>
      </button>
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          className="action-menu-dropdown"
          style={pos ? { position: 'fixed', top: pos.top, right: pos.right } : undefined}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className={`action-menu-item ${item.danger ? 'danger' : ''}`}
              onClick={() => { setOpen(false); item.onClick(); }}
            >
              <i className={`fa-solid ${item.icon}`} aria-hidden="true"></i> {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
