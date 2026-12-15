import { useEffect, useState } from 'react';
import { brandsApi, BRAND_COMPLAINT_REASON_LABEL, type BrandComplaint, type BrandComplaintStatus } from '../../lib/brands';
import { showToast } from '../../lib/toastBus';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { Link } from 'react-router-dom';

type Filter = 'PENDING' | 'UPHELD' | 'DISMISSED' | 'ALL';

export default function AdminBrandComplaintsPage() {
  const [filter, setFilter] = useState<Filter>('PENDING');
  const [rows, setRows] = useState<BrandComplaint[] | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const refresh = async (f: Filter) => {
    setRows(null);
    try {
      const data = await brandsApi.adminListComplaints(f === 'ALL' ? undefined : (f as BrandComplaintStatus));
      setRows(data);
    } catch {
      setRows([]);
      showToast('Could not load complaints.', 'error');
    }
  };

  useEffect(() => { void refresh(filter); }, [filter]);

  async function resolve(id: number, decision: 'UPHELD' | 'DISMISSED') {
    const prompt = decision === 'UPHELD'
      ? 'Resolution note (shown to the complainant). What enforcement action was taken?'
      : 'Resolution note (shown to the complainant). Why is this not a violation?';
    const note = window.prompt(prompt, '') ?? '';
    if (!note.trim()) { showToast('Please enter a resolution note.', 'warning'); return; }
    setBusyId(id);
    try {
      const updated = await brandsApi.adminResolveComplaint(id, decision, note);
      showToast(decision === 'UPHELD' ? 'Complaint upheld.' : 'Complaint dismissed.', 'success');
      setRows((prev) => prev ? prev.map((r) => r.id === id ? updated : r) : prev);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not resolve.';
      showToast(msg, 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="admin-page">
      <header className="admin-page-header">
        <div>
          <h1>Brand complaints</h1>
          <p className="admin-page-sub">Counterfeit, impersonation and misleading-claim reports.</p>
        </div>
      </header>

      <div className="admin-toolbar">
        <div className="admin-filter-tabs" role="tablist" aria-label="Complaint status">
          {(['PENDING', 'UPHELD', 'DISMISSED', 'ALL'] as Filter[]).map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              className={`admin-filter-tab ${filter === f ? 'active' : ''}`}
              onClick={() => setFilter(f)}
            >
              {f.charAt(0) + f.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      {rows === null ? (
        <Skeleton height={200} />
      ) : rows.length === 0 ? (
        <EmptyState icon="fa-flag" title="No complaints">No complaints match this filter.</EmptyState>
      ) : (
        <ul className="admin-brand-apps">
          {rows.map((c) => (
            <li key={c.id} className={`admin-brand-app admin-brand-app-${c.status.toLowerCase()}`}>
              <header className="admin-brand-app-head">
                <div>
                  <h2>{BRAND_COMPLAINT_REASON_LABEL[c.reason]}</h2>
                  <p className="admin-brand-app-legal">
                    Target: {c.targetType === 'BRAND' ? 'Brand' : 'Product'} #{c.targetId}
                    {c.brandName && (
                      <> · Brand: <Link to={`/brands/${c.brandSlug}`}>{c.brandName}</Link></>
                    )}
                  </p>
                </div>
                <span className={`admin-brand-app-status admin-brand-app-status-${c.status.toLowerCase()}`}>{c.status}</span>
              </header>

              <dl className="admin-brand-app-grid">
                <div><dt>Complainant</dt><dd>{c.complainantName || '—'}</dd></div>
                <div><dt>Filed</dt><dd>{new Date(c.createdAt).toLocaleString()}</dd></div>
                {c.resolvedAt && <div><dt>Resolved</dt><dd>{new Date(c.resolvedAt).toLocaleString()}</dd></div>}
              </dl>

              <div className="admin-brand-app-section"><h3>Details</h3><p>{c.details}</p></div>
              {c.evidenceUrl && (
                <div className="admin-brand-app-section">
                  <h3>Evidence</h3>
                  <p><a href={c.evidenceUrl} target="_blank" rel="noopener noreferrer">{c.evidenceUrl}</a></p>
                </div>
              )}
              {c.resolutionNote && (
                <div className="admin-brand-app-section"><h3>Resolution</h3><p>{c.resolutionNote}</p></div>
              )}

              {c.status === 'PENDING' && (
                <div className="admin-brand-app-actions">
                  <button type="button" className="btn-primary" disabled={busyId === c.id}
                    onClick={() => resolve(c.id, 'UPHELD')}>
                    <i className="fa-solid fa-gavel" aria-hidden="true"></i> Uphold complaint
                  </button>
                  <button type="button" className="btn-outline" disabled={busyId === c.id}
                    onClick={() => resolve(c.id, 'DISMISSED')}>
                    <i className="fa-solid fa-xmark" aria-hidden="true"></i> Dismiss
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
