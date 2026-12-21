import { useRef, useState, type ChangeEvent } from 'react';
import { OptimizedImage } from '../common/OptimizedImage';
import { ACCEPTED_IMAGE_TYPES, prepareLogo } from '../../lib/imagePrep';
import { showToast } from '../../lib/toastBus';

interface BrandLogoPickerProps {
  value: string | null;
  onChange: (value: string | null) => void;
  brandName: string;
}

/** Brand-owner control for adding/changing a storefront logo. A picked file is prepared in the
 *  browser and handed back as a data URL; saving the form uploads it to Cloudinary, where public
 *  pages request an auto-formatted, auto-compressed derivative instead of the original bitmap. */
export function BrandLogoPicker({ value, onChange, brandName }: BrandLogoPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const isUploaded = !!value && value.startsWith('data:');

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-selecting the same file after removing it
    if (!file) return;
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      showToast('Choose a JPG, PNG or WebP logo.', 'error');
      return;
    }
    setBusy(true);
    try {
      onChange(await prepareLogo(file));
      showToast('Logo ready — click "Save storefront" to publish it.', 'success');
    } catch {
      showToast('Could not read that image. Please try another JPG, PNG or WebP file.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="brand-logo-picker">
      <span className="brand-logo-label">Brand logo</span>
      <div className="brand-logo-picker-row">
        <OptimizedImage
          src={value}
          alt={`${brandName} logo`}
          className="brand-logo-preview"
          wrapperClassName="brand-logo-preview brand-logo-preview-fallback"
          targetWidth={176}
          targetHeight={176}
          crop="limit"
          fallbackIcon="fa-building"
        />
        <div className="brand-logo-picker-controls">
          <div className="brand-logo-picker-buttons">
            <button type="button" className="btn-outline btn-sm" disabled={busy}
              onClick={() => inputRef.current?.click()}>
              <i className={`fa-solid ${busy ? 'fa-spinner fa-spin' : 'fa-image'}`} aria-hidden="true" />
              {busy ? ' Preparing…' : value ? ' Change logo' : ' Upload logo'}
            </button>
            {value && (
              <button type="button" className="btn-outline btn-sm" disabled={busy}
                onClick={() => onChange(null)}>
                Remove
              </button>
            )}
          </div>
          <p className="form-help">
            JPG, PNG or WebP. Large images are resized automatically and served in a modern, compressed format.
          </p>
        </div>
      </div>
      <label className="brand-logo-url">
        <span>Or paste an image URL</span>
        <input type="url" maxLength={2000} placeholder="https://…"
          value={isUploaded ? '' : (value ?? '')}
          onChange={(e) => onChange(e.target.value || null)} />
      </label>
      <input ref={inputRef} type="file" accept={ACCEPTED_IMAGE_TYPES.join(',')}
        style={{ display: 'none' }} onChange={handleFile} />
    </div>
  );
}
