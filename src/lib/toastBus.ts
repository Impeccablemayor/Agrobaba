import type { ToastType } from '../types.ts';

type Listener = (message: string, type: ToastType) => void;

const listeners = new Set<Listener>();

export function onToast(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Browsers surface a failed `fetch()` as the raw TypeError "Failed to fetch". Showing that
 *  verbatim is confusing and made Lighthouse's stalled-network run look like a broken app.
 *  Normalise it (and its Chrome/WebKit variants) at the single toast entry point. */
function friendlyMessage(message: string): string {
  const m = message.trim().toLowerCase();
  if (
    m === 'failed to fetch' ||
    m === 'fetch failed' ||
    m === 'networkerror when attempting to fetch resource' ||
    m === 'load failed'
  ) {
    return 'Connection unavailable. We are retrying — please try again shortly.';
  }
  return message;
}

export function showToast(message: string, type: ToastType = 'info'): void {
  const text = friendlyMessage(message);
  listeners.forEach((l) => l(text, type));
}
