import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AccountLayout } from '../../components/account/AccountLayout';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { RowsSkeleton } from '../../components/ui/Skeleton';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { DisputeSummary, DisputeThread } from '../../components/DisputeThread';
import { shortDateTime } from '../../lib/fulfilmentRules';
import {
  getDispute, getMyDisputes, isOpenDispute, REASON_LABELS, statusLabel, withdrawDispute, type Dispute, type DisputeRole,
} from '../../lib/disputes';

/** Sellers never receive the buyer's id, so its presence tells the two sides apart. */
const roleOf = (d: Dispute): DisputeRole => (d.buyerId != null ? 'buyer' : 'seller');

/** Batch 6: the disputes a user has raised as a buyer or received as a seller. */
export default function DisputesPage() {
  const { id } = useParams();
  return id ? <DisputeDetail id={Number(id)} /> : <DisputeList />;
}

function DisputeList() {
  const { data = [], isLoading, isError, refetch } = useQuery({ queryKey: ['disputes', 'mine'], queryFn: getMyDisputes });
  return (
    <AccountLayout
      title="Disputes"
      description="Problems reported on orders you bought or sold. To report a new problem, open the order in My orders."
      width="narrow"
    >
      {isLoading ? <RowsSkeleton rows={3} label="Loading disputes…" />
        : isError ? <ErrorState title="Disputes couldn’t load" onRetry={() => void refetch()} />
        : data.length === 0 ? (
          <EmptyState icon="fa-scale-balanced" title="No disputes" action={<Link to="/account/my-orders" className="btn-outline">Go to my orders</Link>}>
            Nothing has been reported on your orders. If something goes wrong with an order, report it from My orders.
          </EmptyState>
        ) : (
          <ul className="ds-records">
            {data.map((d) => (
              <li key={d.id} className="ds-record">
                <div className="ds-record-top">
                  <div className="ds-record-main">
                    <p className="ds-record-title"><Link to={`/account/disputes/${d.id}`}>#{d.id} · {REASON_LABELS[d.reason]}</Link></p>
                    <p className="ds-record-sub">
                      {roleOf(d) === 'buyer' ? 'You bought' : 'You sold'} · <span className="ds-record-ref">{d.vendorOrderNumber}</span> · {shortDateTime(d.createdAt)}
                    </p>
                  </div>
                  <span className={`chip ${isOpenDispute(d.status) ? 'chip-pending' : 'chip-neutral'}`}>{statusLabel(d.status, roleOf(d))}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
    </AccountLayout>
  );
}

function DisputeDetail({ id }: { id: number }) {
  const qc = useQueryClient();
  const { data: d, isLoading, isError } = useQuery({ queryKey: ['disputes', id], queryFn: () => getDispute(id) });
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const update = (next: Dispute) => {
    qc.setQueryData(['disputes', id], next);
    void qc.invalidateQueries({ queryKey: ['disputes', 'mine'] });
    void qc.invalidateQueries({ queryKey: ['orders'] });
  };

  return (
    <AccountLayout title={`Dispute #${id}`} crumbs={[{ label: 'Disputes', href: '/account/disputes' }]} width="narrow">
      {isLoading ? <RowsSkeleton rows={3} label="Loading the dispute…" />
        : isError || !d ? (
          <EmptyState icon="fa-scale-balanced" title="This dispute couldn’t be found" action={<Link to="/account/disputes" className="btn-outline">All disputes</Link>}>
            It may belong to another account, or it couldn’t load. Check your connection and try again.
          </EmptyState>
        ) : (
          <div className="acct-stack">
            <DisputeSummary d={d} role={roleOf(d)} />
            <DisputeThread d={d} role={roleOf(d)} onUpdated={update} />
            {roleOf(d) === 'buyer' && isOpenDispute(d.status) && (
              <div>
                <button type="button" className="btn-outline" onClick={() => setConfirmWithdraw(true)}>Withdraw dispute</button>
                <p className="form-help">If the seller sorted it out with you, withdraw so the order can carry on.</p>
              </div>
            )}
            <ConfirmDialog
              open={confirmWithdraw}
              title="Withdraw this dispute?"
              message="The hold on the seller’s payment is lifted and the order carries on as normal. You can’t reopen this dispute."
              confirmLabel="Withdraw"
              onConfirm={async () => { setConfirmWithdraw(false); const r = await withdrawDispute(d.id); if (r) update(r); }}
              onCancel={() => setConfirmWithdraw(false)}
            />
          </div>
        )}
    </AccountLayout>
  );
}
