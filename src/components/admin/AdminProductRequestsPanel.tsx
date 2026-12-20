import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { getAdminProductRequests, updateProductRequestStatus } from '../../lib/productRequests';
import { timeAgo } from '../../lib/format';
import { showToast } from '../../lib/toastBus';

const STATUS_OPTIONS = ['PENDING', 'REVIEWED', 'ADDED', 'DISMISSED'] as const;

export function AdminProductRequestsPanel() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>('PENDING');
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'product-requests', statusFilter],
    queryFn: () => getAdminProductRequests({ status: statusFilter || undefined, page: 0, size: 25 }),
  });

  async function handleStatusChange(id: number, status: string) {
    setUpdatingId(id);
    try {
      await updateProductRequestStatus(id, status);
      showToast(`Request marked as ${status.toLowerCase()}.`, 'success');
      await queryClient.invalidateQueries({ queryKey: ['admin', 'product-requests'] });
    } catch {
      showToast('Failed to update product request status.', 'error');
    } finally {
      setUpdatingId(null);
    }
  }

  const rows = data?.content ?? [];

  return (
    <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 12, padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
        <div>
          <h2 style={{ fontSize: 16, fontWeight: 800, margin: 0 }}>Customer Product Requests</h2>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: '2px 0 0' }}>
            Items customers searched for and requested when not found on AgroBaba.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select
            aria-label="Filter product requests by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)', fontSize: 13 }}
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <button type="button" className="btn-outline" onClick={() => void refetch()} style={{ padding: '6px 10px', fontSize: 12 }}>
            Refresh
          </button>
        </div>
      </div>

      {isLoading ? (
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>Loading product requests…</p>
      ) : isError ? (
        <p style={{ fontSize: 13, color: 'var(--danger, #c62828)', margin: 0 }}>Could not load product requests.</p>
      ) : rows.length === 0 ? (
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>No product requests in this view.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                <th style={{ padding: '8px 6px' }}>Product</th>
                <th style={{ padding: '8px 6px' }}>Category</th>
                <th style={{ padding: '8px 6px' }}>Details</th>
                <th style={{ padding: '8px 6px' }}>Requests</th>
                <th style={{ padding: '8px 6px' }}>Updated</th>
                <th style={{ padding: '8px 6px' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                  <td style={{ padding: '8px 6px', fontWeight: 700 }}>{r.productName}</td>
                  <td style={{ padding: '8px 6px', color: 'var(--text-secondary)' }}>{r.categoryName || '—'}</td>
                  <td style={{ padding: '8px 6px', color: 'var(--text-secondary)', maxWidth: 260 }}>{r.description || '—'}</td>
                  <td style={{ padding: '8px 6px', fontWeight: 700 }}>{r.requestCount}</td>
                  <td style={{ padding: '8px 6px', color: 'var(--text-secondary)' }}>{timeAgo(r.updatedAt)}</td>
                  <td style={{ padding: '8px 6px' }}>
                    <select
                      aria-label={`Status for ${r.productName}`}
                      value={r.status}
                      disabled={updatingId === r.id}
                      onChange={(e) => void handleStatusChange(r.id, e.target.value)}
                      style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid var(--border)', fontSize: 12 }}
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
