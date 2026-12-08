import { useMemo } from 'react';
import { Dialog } from './ui/Dialog';
import { showToast } from '../lib/toastBus';
import { formatPrice } from '../lib/format';
import {
  buildProductUrl,
  buildShareMessage,
  canUseNativeShare,
  copyToClipboard,
  nativeShare,
  openShareTarget,
  SHARE_TARGETS,
  type ShareableProduct,
} from '../lib/share';

interface ShareDialogProps {
  open: boolean;
  onClose: () => void;
  product: ShareableProduct;
}

/** Share this product dialog: six platform links + Copy Link, optional native share accelerator
 *  for mobile. All URLs are built off the production domain so a link shared from any environment
 *  opens the real product. No API call, no new dependency - just URL construction + Clipboard. */
export function ShareDialog({ open, onClose, product }: ShareDialogProps) {
  const url = useMemo(() => buildProductUrl(product.id), [product.id]);
  const message = useMemo(() => buildShareMessage(product), [product]);
  const nativeAvailable = canUseNativeShare();

  async function handleCopy() {
    const ok = await copyToClipboard(url);
    if (ok) showToast('Link copied. Paste it wherever you like.', 'success');
    else showToast('Could not copy. Long-press the link below and copy it manually.', 'error');
  }

  async function handleNative() {
    const { outcome } = await nativeShare({ title: product.name, text: message, url });
    if (outcome === 'failed') showToast('Share did not complete. Try one of the apps below.', 'error');
    if (outcome === 'shared') onClose();
  }

  function handleTarget(buildHref: (p: ShareableProduct, u: string, m: string) => string) {
    openShareTarget(buildHref(product, url, message));
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Share this product"
      description="Help someone discover this product on AgroBaba."
      size="sm"
    >
      <div className="share-dialog">
        <div className="share-preview">
          {product.image ? (
            <img src={product.image} alt="" className="share-preview-img" loading="lazy" />
          ) : (
            <span className="share-preview-img share-preview-placeholder" aria-hidden="true">
              <i className="fa-solid fa-image"></i>
            </span>
          )}
          <div className="share-preview-text">
            <p className="share-preview-name">{product.name}</p>
            {product.price != null && !product.negotiated && (
              <p className="share-preview-price">{formatPrice(product.price)}</p>
            )}
            {product.negotiated && <p className="share-preview-price">Price on request</p>}
          </div>
        </div>

        {nativeAvailable && (
          <button type="button" className="btn-outline share-native" onClick={handleNative}>
            <i className="fa-solid fa-share-nodes" aria-hidden="true"></i> Share with another app
          </button>
        )}

        <ul className="share-targets" aria-label="Choose where to share">
          {SHARE_TARGETS.map((t) => (
            <li key={t.key}>
              <button
                type="button"
                className={`share-target share-target-${t.key}`}
                onClick={() => handleTarget(t.buildHref)}
              >
                <span className="share-target-icon" aria-hidden="true"><i className={t.icon}></i></span>
                <span className="share-target-label">{t.label}</span>
              </button>
            </li>
          ))}
          <li>
            <button type="button" className="share-target share-target-copy" onClick={handleCopy}>
              <span className="share-target-icon" aria-hidden="true"><i className="fa-solid fa-link"></i></span>
              <span className="share-target-label">Copy link</span>
            </button>
          </li>
        </ul>

        <label className="share-url" htmlFor="share-url">
          <span className="visually-hidden">Product link</span>
          <input id="share-url" type="url" value={url} readOnly onFocus={(e) => e.currentTarget.select()} />
          <button type="button" className="btn-outline btn-sm" onClick={handleCopy}>Copy</button>
        </label>
      </div>
    </Dialog>
  );
}
