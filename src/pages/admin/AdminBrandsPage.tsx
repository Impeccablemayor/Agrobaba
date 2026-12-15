import { useEffect, useState } from 'react';
import { brandsApi, BRAND_DOC_TYPE_LABEL, BRAND_EVENT_LABEL, type BrandApplication } from '../../lib/brands';
import { showToast } from '../../lib/toastBus';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { Link } from 'react-router-dom';

type Filter = 'PENDING' | 'NEEDS_INFO' | 'APPROVED' | 'REJECTED' | 'ALL';

function filterLabel(f: Filter): string {
  if (f === 'NEEDS_INFO') return 'Needs info';
  if (f === 'ALL') return 'All';
  return f.charAt(0) + f.slice(1).toLowerCase();
}

export default function AdminBrandsPage() {
  const [filter, setFilter] = useState<Filter>('PENDING');
  const [rows, setRows] = useState<BrandApplication[] | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const refresh = async (f: Filter) => {
    setRows(null);
    try {
      const data = await brandsApi.adminList(f === 'ALL' ? undefined : f);
      setRows(data);
    } catch {
      setRows([]);
      showToast('Could not load applications.', 'error');
    }
  };

  useEffect(() => { void refresh(filter); }, [filter]);

  async function handleDecision(id: number, action: 'approve' | 'reject' | 'request-info') {
    const defaultPrompt = action === 'approve'
      ? 'Optional note to log with the approval:'
      : action === 'reject'
        ? 'Reason for rejection (shown to the applicant):'
        : 'What information do you need from the applicant? (shown to them)';
    const note = window.prompt(defaultPrompt, '') ?? '';
    if ((action === 'reject' || action === 'request-info') && !note.trim()) {
      showToast(action === 'reject' ? 'Please enter a reason for rejection.' : 'Please tell the applicant what you need.', 'warning');
      return;
    }
    setBusyId(id);
    try {
      let updated: BrandApplication;
      if (action === 'approve') updated = await brandsApi.adminApprove(id, note || undefined);
      else if (action === 'reject') updated = await brandsApi.adminReject(id, note || undefined);
      else updated = await brandsApi.adminRequestInfo(id, note);
      const msg = action === 'approve'
        ? 'Application approved. Brand storefront created.'
        : action === 'reject'
          ? 'Application rejected.'
          : 'Sent back to the applicant for more information.';
      showToast(msg, 'success');
      setRows((prev) => prev ? prev.map((r) => r.id === id ? updated : r) : prev);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update the application.';
      showToast(msg, 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="admin-page">
      <header className="admin-page-header">
        <div>
          <h1>Brand partnerships</h1>
          <p className="admin-page-sub">Corporate Brand Partnership Programme — review and approve company applications.</p>
        </div>
      </header>

      <div className="admin-toolbar">
        <div className="admin-filter-tabs" role="tablist" aria-label="Application status">
          {(['PENDING', 'NEEDS_INFO', 'APPROVED', 'REJECTED', 'ALL'] as Filter[]).map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              className={`admin-filter-tab ${filter === f ? 'active' : ''}`}
              onClick={() => setFilter(f)}
            >
              {filterLabel(f)}
            </button>
          ))}
        </div>
      </div>

      {rows === null ? (
        <Skeleton height={200} />
      ) : rows.length === 0 ? (
        <EmptyState icon="fa-building" title="No applications">
          {filter === 'PENDING' ? 'No applications are waiting for review.' : 'No applications match this filter.'}
        </EmptyState>
      ) : (
        <ul className="admin-brand-apps">
          {rows.map((a) => (
            <li key={a.id} className={`admin-brand-app admin-brand-app-${a.status.toLowerCase()}`}>
              <header className="admin-brand-app-head">
                <div>
                  <h2>{a.brandName}</h2>
                  <p className="admin-brand-app-legal">{a.legalName}{a.businessRegNo ? ` · Reg ${a.businessRegNo}` : ''}</p>
                </div>
                <span className={`admin-brand-app-status admin-brand-app-status-${a.status.toLowerCase()}`}>{a.status}</span>
              </header>

              <dl className="admin-brand-app-grid">
                <div><dt>Applicant</dt><dd>{a.applicantName || '—'}<br /><small>{a.applicantEmail}</small></dd></div>
                <div><dt>Contact</dt><dd>{a.contactEmail}{a.contactPhone ? <> · {a.contactPhone}</> : null}</dd></div>
                {a.websiteUrl && (
                  <div><dt>Website</dt><dd><a href={a.websiteUrl} target="_blank" rel="noopener noreferrer nofollow">{a.websiteUrl}</a></dd></div>
                )}
                <div><dt>Model</dt><dd>{a.participationModel.replaceAll('_', ' ').toLowerCase()}</dd></div>
                {a.categories && <div><dt>Categories</dt><dd>{a.categories}</dd></div>}
                <div><dt>Submitted</dt><dd>{new Date(a.createdAt).toLocaleString()}</dd></div>
              </dl>

              {a.description && (
                <div className="admin-brand-app-section"><h3>Description</h3><p>{a.description}</p></div>
              )}
              {a.authorisationNote && (
                <div className="admin-brand-app-section"><h3>Authorisation evidence</h3><p>{a.authorisationNote}</p></div>
              )}
              {a.reviewNote && (
                <div className="admin-brand-app-section"><h3>Review note</h3><p>{a.reviewNote}</p></div>
              )}
              {a.documents.length > 0 && (
                <div className="admin-brand-app-section">
                  <h3>Supporting documents</h3>
                  <ul className="admin-brand-app-docs">
                    {a.documents.map((d) => (
                      <li key={d.id}>
                        <a href={d.url} target="_blank" rel="noopener noreferrer">
                          {BRAND_DOC_TYPE_LABEL[d.docType]}
                          {d.filename ? ` — ${d.filename}` : ''}
                        </a>
                        <small> · {new Date(d.uploadedAt).toLocaleDateString()}</small>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {a.events.length > 0 && (
                <div className="admin-brand-app-section">
                  <h3>Audit trail</h3>
                  <ol className="admin-brand-app-timeline">
                    {a.events.map((e) => (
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
                </div>
              )}

              {a.status === 'APPROVED' && a.brandSlug && (
                <div className="admin-brand-app-section">
                  <Link to={`/brands/${a.brandSlug}`} className="btn-outline">Open brand storefront</Link>
                </div>
              )}

              {(a.status === 'PENDING' || a.status === 'NEEDS_INFO') && (
                <div className="admin-brand-app-actions">
                  <button type="button" className="btn-primary" disabled={busyId === a.id}
                    onClick={() => handleDecision(a.id, 'approve')}>
                    <i className="fa-solid fa-check" aria-hidden="true"></i> Approve & create brand
                  </button>
                  <button type="button" className="btn-outline" disabled={busyId === a.id}
                    onClick={() => handleDecision(a.id, 'request-info')}>
                    <i className="fa-solid fa-circle-info" aria-hidden="true"></i> Request more info
                  </button>
                  <button type="button" className="btn-outline" disabled={busyId === a.id}
                    onClick={() => handleDecision(a.id, 'reject')}>
                    <i className="fa-solid fa-xmark" aria-hidden="true"></i> Reject
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
