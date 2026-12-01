import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMyDemands } from '../../hooks/queries/useDemands';
import { useDeleteDemand } from '../../hooks/mutations/useDemandMutations';
import { formatPrice, roleLabel, timeAgo } from '../../lib/format';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { AccountLayout } from '../../components/account/AccountLayout';
import { StatGrid } from '../../components/ui/StatGrid';
import { EmptyState } from '../../components/ui/EmptyState';
import { RowsSkeleton } from '../../components/ui/Skeleton';
import { Dialog } from '../../components/ui/Dialog';
import type { Demand } from '../../types';

export default function MyDemandsPage() {
  const navigate = useNavigate();
  const [activeModal, setActiveModal] = useState<Demand | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Demand | null>(null);

  const { data: demands = [], isLoading: loading } = useMyDemands();
  const deleteDemandMutation = useDeleteDemand();

  const openCount = demands.filter((d) => d.status === 'open').length;
  const totalResponses = demands.reduce((s, d) => s + (d.responses ? d.responses.length : 0), 0);
  const totalBudget = demands.reduce((s, d) => s + (d.budget || 0), 0);

  function handleDelete() {
    if (!pendingDelete) return;
    deleteDemandMutation.mutate(pendingDelete.id, {
      onSuccess: () => setPendingDelete(null),
    });
  }

  function messageResponder(responderId: string, responderName: string) {
    navigate(`/messages/${responderId}?partnerName=${encodeURIComponent(responderName)}`);
  }

  const STATUS: Record<string, [string, string]> = { open: ['Open', 'chip-success'], matched: ['Matched', 'chip-info'], closed: ['Closed', 'chip-neutral'] };

  return (
    <AccountLayout
      title="My demands"
      description="What you’ve asked sellers for, and their responses."
      actions={<Link to="/demands/new" className="btn-primary"><i className="fa-solid fa-plus" aria-hidden="true"></i> Post a demand</Link>}
    >
      {loading ? (
        <RowsSkeleton rows={3} label="Loading your demands…" />
      ) : (
        <>
          <StatGrid
            label="Demand figures"
            stats={[
              { icon: 'fa-clipboard-list', label: 'All demands', value: demands.length },
              { icon: 'fa-lock-open', label: 'Open', value: openCount, tone: 'good' },
              { icon: 'fa-reply', label: 'Responses', value: totalResponses },
              { icon: 'fa-naira-sign', label: 'Total budget', value: formatPrice(totalBudget) },
            ]}
          />
          {demands.length === 0 ? (
            <EmptyState icon="fa-clipboard-list" title="No demands yet" action={<Link to="/demands/new" className="btn-primary">Post a demand</Link>}>
              Tell sellers what you need, and they’ll respond with their listings.
            </EmptyState>
          ) : (
            <ul className="ds-records">
              {demands.map((d) => {
                const respCount = d.responses ? d.responses.length : 0;
                const st = STATUS[d.status] ?? [d.status, 'chip-neutral'];
                return (
                  <li key={d.id} className="ds-record">
                    <div className="ds-record-top">
                      <div className="ds-record-main">
                        <p className="ds-record-title"><Link to={`/demands/${d.id}`}>{d.title}</Link></p>
                        <p className="ds-record-sub">{d.category} · {d.location} · {timeAgo(d.createdAt)}</p>
                      </div>
                      <p className="ds-record-amount">{formatPrice(d.budget)}<small>budget</small></p>
                    </div>
                    <div className="ds-record-chips">
                      <span className={`chip ${st[1]}`}>{st[0]}</span>
                      <span className={`chip ${respCount > 0 ? 'chip-pending' : 'chip-neutral'}`}>{respCount} response{respCount !== 1 ? 's' : ''}</span>
                    </div>
                    <div className="ds-record-actions">
                      <Link to={`/demands/${d.id}`} className="btn-primary btn-sm">
                        {respCount > 0 && d.status === 'open' ? 'Review and accept' : 'Open demand'}<span className="visually-hidden">: {d.title}</span>
                      </Link>
                      {respCount > 0 && (
                        <button type="button" onClick={() => setActiveModal(d)} className="btn-outline btn-sm">
                          Message sellers<span className="visually-hidden"> who responded to {d.title}</span>
                        </button>
                      )}
                      <button type="button" onClick={() => setPendingDelete(d)} className="btn-outline btn-sm acct-btn-danger">
                        Delete<span className="visually-hidden"> demand: {d.title}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      <Dialog
        open={Boolean(activeModal)}
        onClose={() => setActiveModal(null)}
        title="Responses"
        description={activeModal ? `For “${activeModal.title}”. To accept one, open the demand.` : undefined}
        footer={activeModal ? <Link to={`/demands/${activeModal.id}`} className="btn-primary">Open demand</Link> : undefined}
      >
        {activeModal && (
          (!activeModal.responses || activeModal.responses.length === 0) ? (
            <p className="ds-record-sub">No responses yet. You’ll get a message when a seller responds.</p>
          ) : (
            <ul className="ds-records">
              {activeModal.responses.map((r) => (
                <li key={r.id} className="ds-record">
                  <div className="ds-record-top">
                    <div className="ds-record-main">
                      <p className="ds-record-title">{r.responderName}</p>
                      <p className="ds-record-sub">{roleLabel(r.responderRole) || 'Seller'} · {timeAgo(r.createdAt)}</p>
                    </div>
                    {!!r.price && r.price > 0 && <p className="ds-record-amount">{formatPrice(r.price)}</p>}
                  </div>
                  <p className="dm-response-msg">{r.message}</p>
                  <div className="ds-record-actions">
                    <button type="button" className="btn-outline btn-sm" onClick={() => { setActiveModal(null); messageResponder(r.responderId, r.responderName); }}>
                      <i className="fa-regular fa-comments" aria-hidden="true"></i> Message {r.responderName}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )
        )}
      </Dialog>

      <ConfirmDialog
        open={!!pendingDelete}
        title="Delete this demand?"
        message={`"${pendingDelete?.title}" and its ${pendingDelete?.responses?.length ?? 0} response${(pendingDelete?.responses?.length ?? 0) === 1 ? '' : 's'} will be permanently removed. This cannot be undone.`}
        confirmLabel="Delete demand"
        destructive
        busy={deleteDemandMutation.isPending}
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </AccountLayout>
  );
}
