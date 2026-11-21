import { useSyncExternalStore } from 'react';

/** True while the CSS media query matches (re-renders on change). Used where a layout needs a
 *  different DOM, not just different CSS (e.g. shop filters: sidebar on desktop, sheet on phones). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
