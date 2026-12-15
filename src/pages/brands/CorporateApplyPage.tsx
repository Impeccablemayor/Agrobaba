import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  brandsApi,
  BRAND_DOC_TYPE_LABEL,
  BRAND_EVENT_LABEL,
  type BrandApplication,
  type BrandApplicationRequest,
  type BrandDocType,
} from '../../lib/brands';
import { Breadcrumb } from '../../components/Breadcrumb';
import { showToast } from '../../lib/toastBus';
import { Skeleton } from '../../components/ui/Skeleton';

/** Max supporting-document size — same ceiling as account verification uploads. */
const MAX_DOC_BYTES = 5 * 1024 * 1024;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => resolve(ev.target?.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/** Protected route: a signed-in user submits a corporate brand application. */
export default function CorporateApplyPage() {
  const navigate = useNavigate();
  const [existing, setExisting] = useState<BrandApplication[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<BrandApplicationRequest>({
    legalName: '',
    brandName: '',
    businessRegNo: '',
    categories: '',
    websiteUrl: '',
    contactEmail: '',
    contactPhone: '',
    description: '',
    authorisationNote: '',
    participationModel: 'SELF_MANAGED',
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const ac = new AbortController();
    brandsApi.myApplications()
      .then((data) => !ac.signal.aborted && setExisting(data))
      .catch(() => !ac.signal.aborted && setExisting([]))
      .finally(() => !ac.signal.aborted && setLoading(false));
    return () => ac.abort();
  }, []);

  const open = (existing || []).find((a) => a.status === 'PENDING' || a.status === 'NEEDS_INFO') || null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.legalName.trim() || !form.brandName.trim() || !form.contactEmail.trim()) {
      showToast('Please fill in the required fields.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const saved = await brandsApi.apply({
        legalName: form.legalName.trim(),
        brandName: form.brandName.trim(),
        businessRegNo: form.businessRegNo?.trim() || undefined,
        categories: form.categories?.trim() || undefined,
        websiteUrl: form.websiteUrl?.trim() || undefined,
        contactEmail: form.contactEmail.trim(),
        contactPhone: form.contactPhone?.trim() || undefined,
        description: form.description?.trim() || undefined,
        authorisationNote: form.authorisationNote?.trim() || undefined,
        participationModel: form.participationModel,
      });
      showToast('Application submitted. Next, upload your supporting documents below.', 'success');
      setExisting((prev) => (prev ? [saved, ...prev] : [saved]));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not submit the application.';
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  function replaceApplication(updated: BrandApplication) {
    setExisting((prev) => (prev || []).map((a) => (a.id === updated.id ? updated : a)));
  }

  return (
    <section className="section corporate-apply">
      <div className="container">
        <Breadcrumb items={[
          { label: 'Home', href: '/' },
          { label: 'Corporate', href: '/corporate' },
          { label: 'Apply' },
        ]} />

        <h1>Apply as a corporate brand partner</h1>
        <p className="apply-intro">
          Tell us about your company and the brand you would like to represent on AgroBaba. We verify
          each application before publishing a verified brand storefront.
        </p>

        {loading ? (
          <Skeleton height={200} />
        ) : open ? (
          <OpenApplicationPanel application={open} onUpdated={replaceApplication} onBack={() => navigate('/corporate')} />
        ) : (
          <form className="apply-form" onSubmit={handleSubmit} noValidate>
            <fieldset>
              <legend>Company</legend>
              <label>
                <span>Legal company name <span className="req">*</span></span>
                <input required maxLength={200} value={form.legalName}
                  onChange={(e) => setForm({ ...form, legalName: e.target.value })} />
              </label>
              <label>
                <span>Business registration number</span>
                <input maxLength={100} value={form.businessRegNo || ''}
                  onChange={(e) => setForm({ ...form, businessRegNo: e.target.value })} />
              </label>
            </fieldset>

            <fieldset>
              <legend>Brand</legend>
              <label>
                <span>Brand name as it should appear on AgroBaba <span className="req">*</span></span>
                <input required maxLength={200} value={form.brandName}
                  onChange={(e) => setForm({ ...form, brandName: e.target.value })} />
              </label>
              <label>
                <span>Product categories (comma-separated)</span>
                <input maxLength={500} placeholder="aquaculture, feed, animal health"
                  value={form.categories || ''}
                  onChange={(e) => setForm({ ...form, categories: e.target.value })} />
              </label>
              <label>
                <span>Website</span>
                <input type="url" maxLength={500} placeholder="https://" value={form.websiteUrl || ''}
                  onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })} />
              </label>
              <label>
                <span>Short description of the brand</span>
                <textarea rows={4} maxLength={5000} value={form.description || ''}
                  onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </label>
            </fieldset>

            <fieldset>
              <legend>Contact</legend>
              <label>
                <span>Contact email <span className="req">*</span></span>
                <input required type="email" maxLength={200} value={form.contactEmail}
                  onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} />
              </label>
              <label>
                <span>Contact phone</span>
                <input maxLength={50} value={form.contactPhone || ''}
                  onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} />
              </label>
            </fieldset>

            <fieldset>
              <legend>Participation</legend>
              <label className="radio-row">
                <input type="radio" name="model" value="SELF_MANAGED"
                  checked={form.participationModel === 'SELF_MANAGED'}
                  onChange={() => setForm({ ...form, participationModel: 'SELF_MANAGED' })} />
                <span><strong>Self-managed:</strong> my team will run the storefront.</span>
              </label>
              <label className="radio-row">
                <input type="radio" name="model" value="AGROBABA_MANAGED"
                  checked={form.participationModel === 'AGROBABA_MANAGED'}
                  onChange={() => setForm({ ...form, participationModel: 'AGROBABA_MANAGED' })} />
                <span><strong>AgroBaba-managed:</strong> please manage the storefront for us.</span>
              </label>
              <label className="radio-row">
                <input type="radio" name="model" value="HYBRID"
                  checked={form.participationModel === 'HYBRID'}
                  onChange={() => setForm({ ...form, participationModel: 'HYBRID' })} />
                <span><strong>Hybrid:</strong> we'll split the work.</span>
              </label>
              <label>
                <span>If applying on behalf of the manufacturer (distributor/agency), evidence of authority</span>
                <textarea rows={3} maxLength={5000} value={form.authorisationNote || ''}
                  onChange={(e) => setForm({ ...form, authorisationNote: e.target.value })} />
              </label>
            </fieldset>

            <div className="apply-actions">
              <button type="submit" className="btn-primary" disabled={submitting}>
                {submitting ? 'Submitting…' : 'Submit application'}
              </button>
              <Link to="/corporate" className="btn-outline">Cancel</Link>
            </div>
          </form>
        )}

        {existing && existing.length > 0 && !open && (
          <section className="apply-history">
            <h2>Your previous applications</h2>
            <ul>
              {existing.map((a) => (
                <li key={a.id} className={`apply-history-item apply-history-${a.status.toLowerCase()}`}>
                  <div><strong>{a.brandName}</strong> · {a.status}</div>
                  <div className="apply-history-meta">
                    Submitted {new Date(a.createdAt).toLocaleDateString()}
                    {a.reviewedAt && <> · Reviewed {new Date(a.reviewedAt).toLocaleDateString()}</>}
                  </div>
                  {a.reviewNote && <div className="apply-history-note">{a.reviewNote}</div>}
                  {a.status === 'APPROVED' && a.brandSlug && (
                    <Link to={`/brands/${a.brandSlug}`}>View your storefront</Link>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </section>
  );
}

/** Panel shown when the user already has a PENDING or NEEDS_INFO application: lets them attach
 *  supporting documents and shows the reviewer's "needs info" note when applicable. */
function OpenApplicationPanel({
  application,
  onUpdated,
  onBack,
}: {
  application: BrandApplication;
  onUpdated: (next: BrandApplication) => void;
  onBack: () => void;
}) {
  const [uploadingType, setUploadingType] = useState<BrandDocType | null>(null);
  const needsInfo = application.status === 'NEEDS_INFO';

  async function handleUpload(docType: BrandDocType, e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_DOC_BYTES) {
      showToast('File is too large. Max 5MB.', 'error');
      return;
    }
    setUploadingType(docType);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const updated = await brandsApi.uploadDocument(application.id, {
        docType,
        url: dataUrl,
        filename: file.name,
      });
      onUpdated(updated);
      showToast('Document uploaded.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not upload the document.';
      showToast(msg, 'error');
    } finally {
      setUploadingType(null);
    }
  }

  const docTypes: BrandDocType[] = [
    'CAC_CERTIFICATE',
    'DIRECTOR_ID',
    'AUTHORISATION_LETTER',
    'PRODUCT_EVIDENCE',
    'NAFDAC_SON_CERT',
    'OTHER',
  ];

  return (
    <div className={`apply-pending apply-${application.status.toLowerCase()}`}>
      <h2>
        {needsInfo ? (
          <><i className="fa-solid fa-circle-info" aria-hidden="true"></i> We need more information</>
        ) : (
          <><i className="fa-solid fa-clock" aria-hidden="true"></i> Application pending review</>
        )}
      </h2>
      <p>
        You submitted a brand application for <strong>{application.brandName}</strong> on{' '}
        {new Date(application.createdAt).toLocaleDateString()}.
      </p>
      {needsInfo && application.reviewNote && (
        <div className="apply-needs-info-note">
          <strong>Reviewer note:</strong> {application.reviewNote}
        </div>
      )}

      <h3>Supporting documents</h3>
      <p className="apply-docs-intro">
        Attach your CAC certificate, director ID, authorisation letter (if you are a distributor or agency),
        and at least one product-evidence item (invoice, product packaging photo or catalogue). Max 5MB per
        file. PDF or image.
      </p>
      <ul className="apply-docs-list">
        {application.documents.map((d) => (
          <li key={d.id}>
            <span className="apply-doc-type">{BRAND_DOC_TYPE_LABEL[d.docType]}</span>
            <span className="apply-doc-name">{d.filename || 'uploaded'}</span>
            <span className="apply-doc-date">{new Date(d.uploadedAt).toLocaleDateString()}</span>
          </li>
        ))}
        {application.documents.length === 0 && (
          <li className="apply-docs-empty">No documents uploaded yet.</li>
        )}
      </ul>

      <div className="apply-docs-uploads">
        {docTypes.map((type) => (
          <label key={type} className="apply-doc-upload">
            <span>{BRAND_DOC_TYPE_LABEL[type]}</span>
            <input
              type="file"
              accept="image/*,.pdf"
              disabled={uploadingType !== null}
              onChange={(e) => handleUpload(type, e)}
            />
            {uploadingType === type && <span className="apply-doc-uploading">Uploading…</span>}
          </label>
        ))}
      </div>

      {application.events.length > 0 && (
        <section className="apply-timeline">
          <h3>Application history</h3>
          <ol>
            {application.events.map((e) => (
              <li key={e.id} className={`apply-timeline-item apply-timeline-${e.action.toLowerCase()}`}>
                <div className="apply-timeline-head">
                  <strong>{BRAND_EVENT_LABEL[e.action]}</strong>
                  <span className="apply-timeline-at">{new Date(e.at).toLocaleString()}</span>
                </div>
                {e.actorName && <div className="apply-timeline-by">by {e.actorName}</div>}
                {e.note && <div className="apply-timeline-note">{e.note}</div>}
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="apply-actions">
        <button type="button" className="btn-outline" onClick={onBack}>Back to overview</button>
      </div>
    </div>
  );
}
