import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

/**
 * Wrapper for wide tables (Batch 7). When the table is wider than the screen, the wrapper becomes a
 * named, keyboard-focusable region so keyboard users can scroll it with the arrow keys. When the table
 * fits, it stays a plain div and adds no extra tab stop.
 */
export function TableScroll({
  className = 'admin-table-wrap',
  label = 'Table, scroll sideways to see more',
  style,
  children,
}: {
  className?: string;
  label?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      if (el.scrollWidth > el.clientWidth + 1) {
        el.tabIndex = 0;
        el.setAttribute('role', 'region');
        el.setAttribute('aria-label', label);
      } else {
        el.removeAttribute('tabindex');
        el.removeAttribute('role');
        el.removeAttribute('aria-label');
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, [label]);

  return (
    <div ref={ref} className={className} style={style}>
      {children}
    </div>
  );
}
