/**
 * Share URL builders + clipboard + Web Share API helpers.
 *
 * All sharing happens client-side: the target sites take a URL query string, no backend call is
 * involved. PRODUCTION_DOMAIN is used instead of window.location.origin so a link shared from
 * a staging/preview deploy still opens the real production page.
 */

export const PRODUCTION_DOMAIN = 'https://agro-baba.com';

export interface ShareableProduct {
  id: string;
  name: string;
  price: number | null;
  image: string | null;
  description?: string;
  negotiated?: boolean;
}

/** The canonical, shareable URL for a product. Points at /share/product/{id} on production so that
 *  link-preview crawlers (WhatsApp, Facebook, Telegram, iMessage - none of which run JS) land on
 *  the server-rendered Open Graph page that carries the real product name, description and image.
 *  That page redirects humans to /shop/product/{id} on the SPA; so shoppers who follow it reach
 *  the normal detail page whether or not they're signed in. The /share/* path is proxied to the
 *  backend by the Netlify _redirects rule. */
export function buildProductUrl(productId: string): string {
  return `${PRODUCTION_DOMAIN}/share/product/${encodeURIComponent(productId)}`;
}

/** Short message used by apps that want a prefilled body (WhatsApp, X, Telegram, Email). */
export function buildShareMessage(product: ShareableProduct): string {
  return `Check out "${product.name}" on AgroBaba`;
}

export interface ShareTarget {
  key: 'whatsapp' | 'facebook' | 'x' | 'telegram' | 'email';
  label: string;
  /** FontAwesome brand or solid class name (the icon library the project already loads). */
  icon: string;
  /** Build the href the app should open in a new tab. */
  buildHref: (product: ShareableProduct, url: string, message: string) => string;
}

export const SHARE_TARGETS: ShareTarget[] = [
  {
    key: 'whatsapp',
    label: 'WhatsApp',
    icon: 'fa-brands fa-whatsapp',
    // wa.me's `text` param is url-encoded by URLSearchParams; the app handles line breaks.
    buildHref: (_p, url, message) => `https://wa.me/?${new URLSearchParams({ text: `${message}\n${url}` }).toString()}`,
  },
  {
    key: 'facebook',
    label: 'Facebook',
    icon: 'fa-brands fa-facebook-f',
    // Facebook's sharer only reads `u`; its preview is driven by Open Graph on the target page.
    buildHref: (_p, url) => `https://www.facebook.com/sharer/sharer.php?${new URLSearchParams({ u: url }).toString()}`,
  },
  {
    key: 'x',
    label: 'X',
    icon: 'fa-brands fa-x-twitter',
    buildHref: (_p, url, message) => `https://twitter.com/intent/tweet?${new URLSearchParams({ text: message, url }).toString()}`,
  },
  {
    key: 'telegram',
    label: 'Telegram',
    icon: 'fa-brands fa-telegram',
    buildHref: (_p, url, message) => `https://t.me/share/url?${new URLSearchParams({ url, text: message }).toString()}`,
  },
  {
    key: 'email',
    label: 'Email',
    icon: 'fa-solid fa-envelope',
    // Users' mail apps vary in how they handle long bodies; keep the message short.
    buildHref: (p, url, message) => `mailto:?${new URLSearchParams({
      subject: `${p.name} on AgroBaba`,
      body: `${message}\n${url}`,
    }).toString()}`,
  },
];

/** Opens a sharing URL in a new tab, with rel=noopener so the target cannot access window.opener. */
export function openShareTarget(href: string): void {
  window.open(href, '_blank', 'noopener,noreferrer');
}

/** Copies to the clipboard using the Clipboard API when available, falling back to a hidden
 *  textarea + document.execCommand('copy') for older iOS Safari and HTTP contexts. */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the textarea fallback. Some iOS Safari / HTTP origins reject writeText
    // with a security error even when navigator.clipboard exists.
  }
  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '0';
    textarea.style.left = '0';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export interface WebShareOutcome {
  /** 'shared' = user picked a target; 'cancelled' = user dismissed the picker; 'unsupported' =
   *  no Web Share API; 'failed' = API threw something other than AbortError. */
  outcome: 'shared' | 'cancelled' | 'unsupported' | 'failed';
}

/** Trigger the native share sheet. Callers must still offer the per-platform buttons and Copy
 *  Link - Web Share is an optional accelerator, never the only path. */
export async function nativeShare(data: { title: string; text: string; url: string }): Promise<WebShareOutcome> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return { outcome: 'unsupported' };
  }
  try {
    await navigator.share(data);
    return { outcome: 'shared' };
  } catch (error) {
    // User dismissed the picker: Safari and Chrome throw AbortError. Not an error state to show.
    if (error && typeof error === 'object' && 'name' in error && (error as { name: string }).name === 'AbortError') {
      return { outcome: 'cancelled' };
    }
    return { outcome: 'failed' };
  }
}

export function canUseNativeShare(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}
