import { useEffect } from 'react';

/**
 * Minimal, dependency-free Open Graph / Twitter Card meta tag setter.
 *
 * Mounts the tags on the live document on mount, restores whatever was there on unmount so
 * navigating back to pages without product metadata (home, shop) does not retain stale OG tags.
 *
 * IMPORTANT caveat: AgroBaba is a client-rendered SPA. Crawlers that execute JavaScript (X since
 * 2023, Discord, Slack, LinkedIn's newer path) will read these tags. Crawlers that do NOT run JS
 * (WhatsApp, Facebook, iMessage, Telegram's link-info bot, SMS previews) will see only the static
 * tags in index.html and show the generic AgroBaba homepage preview for every product link. This
 * limitation is called out in the share feature report; fixing it needs server-side rendering or
 * a per-route prerender step at deploy time.
 */

interface DocumentMeta {
  title?: string;
  description?: string;
  image?: string;
  url?: string;
  type?: 'website' | 'article' | 'product';
}

type Attr = ['name' | 'property', string];

const META_TAGS: Record<keyof DocumentMeta, Attr[]> = {
  title: [['property', 'og:title'], ['name', 'twitter:title']],
  description: [['name', 'description'], ['property', 'og:description'], ['name', 'twitter:description']],
  image: [['property', 'og:image'], ['name', 'twitter:image']],
  url: [['property', 'og:url']],
  type: [['property', 'og:type']],
};

function upsertMeta(attr: 'name' | 'property', key: string, value: string): HTMLMetaElement {
  const selector = `meta[${attr}="${key}"]`;
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', value);
  return el;
}

/** Apply the meta set when the component mounts; restore on unmount so stale tags do not linger. */
export function useDocumentMeta(meta: DocumentMeta): void {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const key = JSON.stringify(meta);
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const previousTitle = document.title;
    const touched: Array<{ attr: 'name' | 'property'; key: string; previous: string | null }> = [];

    if (meta.title) {
      document.title = `${meta.title} — AgroBaba`;
    }
    // Ensure twitter:card is always summary_large_image when we set an image.
    if (meta.image) {
      const previous = document.head.querySelector<HTMLMetaElement>('meta[name="twitter:card"]')?.getAttribute('content') ?? null;
      touched.push({ attr: 'name', key: 'twitter:card', previous });
      upsertMeta('name', 'twitter:card', 'summary_large_image');
    }
    (Object.keys(META_TAGS) as Array<keyof DocumentMeta>).forEach((field) => {
      const value = meta[field];
      if (!value) return;
      for (const [attr, key] of META_TAGS[field]) {
        const previous = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)?.getAttribute('content') ?? null;
        touched.push({ attr, key, previous });
        upsertMeta(attr, key, value);
      }
    });

    return () => {
      document.title = previousTitle;
      // Restore whatever the previous value was; remove tags we created.
      const seen = new Set<string>();
      for (const t of touched) {
        const id = `${t.attr}:${t.key}`;
        if (seen.has(id)) continue; // multiple sets to the same tag during this mount; restore once
        seen.add(id);
        const el = document.head.querySelector<HTMLMetaElement>(`meta[${t.attr}="${t.key}"]`);
        if (!el) continue;
        if (t.previous === null) el.remove();
        else el.setAttribute('content', t.previous);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
