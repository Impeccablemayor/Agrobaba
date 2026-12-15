import { useState, type FormEvent } from 'react';
import { brandsApi, BRAND_COMPLAINT_REASON_LABEL, type BrandComplaintReason } from '../../lib/brands';
import { showToast } from '../../lib/toastBus';

interface Props {
  targetType: 'BRAND' | 'PRODUCT';
  targetId: number;
  targetLabel: string;
  onClose: () => void;
}

const REASONS: BrandComplaintReason[] = ['COUNTERFEIT', 'IMPERSONATION', 'MISLEADING_CLAIM', 'OTHER'];

/** Shared modal used from the brand storefront ("Report this brand") and the product detail
 *  page ("Report this listing"). Submits to /api/brand-complaints. */
export function ReportBrandModal({ targetType, targetId, targetLabel, onClose }: Props) {
  const [reason, setReason] = useState<BrandComplaintReason>(targetType === 'BRAND' ? 'IMPERSONATION' : 'COUNTERFEIT');
  const [details, setDetails] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (details.trim().length < 10) {
      showToast('Please describe the issue (at least 10 characters).', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      await brandsApi.fileComplaint({
        targetType, targetId, reason,
        details: details.trim(),
        evidenceUrl: evidenceUrl.trim() || null,
      });
      showToast('Report submitted. Our team will review it.', 'success');
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not submit the report.';
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="report-modal-backdrop" onClick={onClose} role="presentation">
      <div className="report-modal" role="dialog" aria-modal="true" aria-labelledby="report-title" onClick={(e) => e.stopPropagation()}>
        <header className="report-modal-head">
          <h2 id="report-title">Report {targetType === 'BRAND' ? 'this brand' : 'this listing'}</h2>
          <button type="button" className="report-modal-close" onClick={onClose} aria-label="Close">
            <i className="fa-solid fa-xmark"></i>
          </button>
        </header>
        <p className="report-modal-sub">Target: <strong>{targetLabel}</strong></p>

        <form onSubmit={handleSubmit}>
          <fieldset>
            <legend>Reason</legend>
            {REASONS.map((r) => (
              <label key={r} className="radio-row">
                <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} />
                <span>{BRAND_COMPLAINT_REASON_LABEL[r]}</span>
              </label>
            ))}
          </fieldset>
          <label>
            <span>What's wrong? <span className="req">*</span></span>
            <textarea rows={5} maxLength={4000} required
              placeholder="Describe the issue. Include dates, seller name, or anything that helps our review."
              value={details} onChange={(e) => setDetails(e.target.value)} />
          </label>
          <label>
            <span>Link to evidence (optional)</span>
            <input type="url" maxLength={2000} placeholder="https://"
              value={evidenceUrl} onChange={(e) => setEvidenceUrl(e.target.value)} />
          </label>
          <div className="report-modal-actions">
            <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? 'Submitting…' : 'Submit report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
