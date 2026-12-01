import { useState, type FormEvent } from 'react';
import { AccountLayout } from '../../components/account/AccountLayout';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { PageLoadingSpinner } from '../../components/LoadingSpinner';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { formatDate } from '../../lib/format';
import { useBanks, useConfirmLegacyBankAccount, useMyPayoutAccount, useSaveBankAccount } from '../../hooks/queries/useBankAccounts';
import {
  BANK_EVENT_LABELS, BANK_STATUS_CHIP, BANK_STATUS_LABELS, cleanAccountNumber, inCoolingOff, resolveBankAccount,
  type BankAccountView, type ResolveResult,
} from '../../lib/bankAccounts';

const SUPPLIER_ROLES = ['farmer', 'agro-dealer', 'service-provider'];

const dateTime = (s?: string | null) => (s ? new Date(s).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—');

/** Where AgroBaba sends a seller's money (Batch 4). The bank confirms whose account it is; a new or
 *  changed account waits out a safety period before any payout goes to it. */
export default function PayoutAccountPage() {
  const { user } = useAuth();
  const isSupplier = !!user && SUPPLIER_ROLES.includes(user.role);
  const { data, isLoading, isError } = useMyPayoutAccount(isSupplier);
  const [changing, setChanging] = useState(false);

  if (!isSupplier) {
    return <Shell><div className="empty-cart"><i className="fa-solid fa-building-columns"></i><p>Payout accounts are for sellers and service providers.</p></div></Shell>;
  }
  if (isLoading) return <Shell><PageLoadingSpinner message="Loading your payout account…" /></Shell>;
  if (isError || !data) return <Shell><div className="empty-cart"><i className="fa-solid fa-triangle-exclamation"></i><p>Unable to load your payout account.</p></div></Shell>;

  const r = data.readiness;
  const current = r.account;
  const lastRejected = !current && data.history[0]?.status === 'REJECTED' ? data.history[0] : null;
  const showForm = !current || changing;

  return (
    <Shell>
      <ReadinessCard ready={r.ready} identityVerified={r.identityVerified} account={current} />

      {current && (
        <div className="acct-form payout-current">
          <div className="acct-section-head">
            <h2>Your payout account</h2>
            <span className={`chip ${BANK_STATUS_CHIP[current.status]}`}>{BANK_STATUS_LABELS[current.status]}</span>
          </div>
          <p className="payout-bank">{current.bankName} · <span className="ds-record-ref">{current.maskedNumber}</span></p>
          {current.accountName && <p className="ds-record-sub">Name at the bank: {current.accountName}</p>}
          {current.status === 'PENDING_REVIEW' && (
            <p className="ds-record-note">Our team is checking this account (usually within one working day). We&apos;ll notify you.</p>
          )}
          {!changing && current.status !== 'NEEDS_CONFIRMATION' && (
            <div className="acct-form-actions"><button type="button" className="btn-outline" onClick={() => setChanging(true)}>Change account</button></div>
          )}
        </div>
      )}

      {current?.status === 'NEEDS_CONFIRMATION' && <ConfirmLegacy account={current} />}
      {lastRejected && (
        <div className="ds-notice is-danger" role="note">
          <i className="fa-solid fa-circle-exclamation ds-notice-icon" aria-hidden="true"></i>
          <div className="ds-notice-body">
            Your last account ({lastRejected.bankName} {lastRejected.maskedNumber}) was not accepted{lastRejected.reviewNote ? `: ${lastRejected.reviewNote}` : '.'}
          </div>
        </div>
      )}

      {showForm && current?.status !== 'NEEDS_CONFIRMATION' && (
        <AccountForm hours={data.coolingOffHours} isChange={!!current} onDone={() => setChanging(false)}
          onCancel={changing ? () => setChanging(false) : undefined} />
      )}

      {data.history.length > 0 && (
        <section className="acct-section" aria-labelledby="payout-history">
          <h2 id="payout-history">History</h2>
          <ul className="payout-history">
            {data.events.map((e) => (
              <li key={e.id}>
                <strong>{BANK_EVENT_LABELS[e.event] ?? e.event}</strong>
                <span className="ds-record-sub">{dateTime(e.createdAt)} · {e.actor}</span>
                {e.details && <span className="payout-history-detail">{e.details}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <AccountLayout
      title="Payout account"
      description="The bank account AgroBaba pays your sales into. It must be in your name or your business’s name."
      width="narrow"
    >
      {children}
    </AccountLayout>
  );
}

function ReadinessCard({ ready, identityVerified, account }: { ready: boolean; identityVerified: boolean; account: BankAccountView | null }) {
  const steps: { done: boolean; label: React.ReactNode }[] = [
    { done: identityVerified, label: identityVerified ? 'Your ID is verified' : <>Verify your ID — <Link to="/account/verify">Verify account</Link></> },
    { done: account?.status === 'VERIFIED', label: account?.status === 'VERIFIED' ? 'Your bank account is confirmed' : 'Add a bank account in your name' },
  ];
  if (account?.status === 'VERIFIED' && inCoolingOff(account)) {
    steps.push({ done: false, label: <>Safety wait: payouts start after <strong>{dateTime(account.coolingOffUntil)}</strong></> });
  }
  return (
    <div className={`ds-notice ${ready ? 'is-success' : 'is-warning'} payout-ready`} role="status">
      <div className="ds-notice-body">
      <p className="ds-notice-title">
        {ready ? <><i className="fa-solid fa-circle-check" aria-hidden="true"></i> You can receive payouts</>
          : <><i className="fa-regular fa-clock" aria-hidden="true"></i> Before AgroBaba can pay you</>}
      </p>
      <ol className="payout-steps">
        {steps.map((s, i) => (
          <li key={i} className={s.done ? 'is-done' : undefined}>
            <i className={`fa-solid ${s.done ? 'fa-circle-check' : 'fa-circle'}`} aria-hidden="true"></i>
            <span>{s.done ? <span className="visually-hidden">Done: </span> : <span className="visually-hidden">To do: </span>}{s.label}</span>
          </li>
        ))}
      </ol>
      </div>
    </div>
  );
}

function BankSelect({ value, onChange, id }: { value: string; onChange: (v: string) => void; id: string }) {
  const { data, isLoading } = useBanks();
  return (
    <div className="form-group">
      <label htmlFor={id}>Bank</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} disabled={isLoading}>
        <option value="">{isLoading ? 'Loading banks…' : 'Choose your bank'}</option>
        {data?.banks.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
      </select>
      {data && !data.available && <p className="form-error">We can&apos;t load the bank list right now. Please try again later.</p>}
    </div>
  );
}

function AccountForm({ hours, isChange, onDone, onCancel }: { hours: number; isChange: boolean; onDone: () => void; onCancel?: () => void }) {
  const [bankCode, setBankCode] = useState('');
  const [number, setNumber] = useState('');
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<ResolveResult | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const save = useSaveBankAccount();
  const valid = bankCode !== '' && number.length === 10;

  async function check(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setChecking(true);
    const r = await resolveBankAccount(bankCode, number);
    setChecking(false);
    setResult(r || null);
  }

  async function confirmSave() {
    setConfirmOpen(false);
    const r = await save.mutateAsync({ bankCode, accountNumber: number });
    if (r) { setResult(null); setNumber(''); setBankCode(''); onDone(); }
  }

  const canSave = result && (result.found || !result.lookupAvailable);
  return (
    <form onSubmit={check} className="acct-form">
      <h2>{isChange ? 'Change payout account' : 'Add your payout account'}</h2>
      <p>We check the account name with your bank before saving.</p>
      <BankSelect id="pa-bank" value={bankCode} onChange={(v) => { setBankCode(v); setResult(null); }} />
      <div className="form-group">
        <label htmlFor="pa-number">Account number (10 digits)</label>
        <input id="pa-number" inputMode="numeric" autoComplete="off" value={number}
          onChange={(e) => { setNumber(cleanAccountNumber(e.target.value)); setResult(null); }} />
      </div>
      {!result && (
        <button type="submit" className="btn-primary w-100" disabled={!valid || checking}>
          {checking ? 'Checking with your bank…' : 'Check account'}
        </button>
      )}
      {result && (
        <div role="status" className={`payout-result ${result.found && result.matchesYou ? 'is-ok' : 'is-bad'}`}>
          {result.found && <p className="payout-result-name">{result.accountName}</p>}
          <p className="payout-result-msg">{result.message}</p>
          {canSave && (
            <button type="button" className="btn-primary w-100" disabled={save.isPending}
              onClick={() => setConfirmOpen(true)}>
              {save.isPending ? 'Saving…' : 'Save payout account'}
            </button>
          )}
        </div>
      )}
      {onCancel && <div className="acct-form-actions"><button type="button" className="btn-outline" onClick={onCancel}>Cancel</button></div>}
      <ConfirmDialog
        open={confirmOpen}
        title={isChange ? 'Change your payout account?' : 'Save this payout account?'}
        message={`For your safety, AgroBaba will not send any payout for ${hours} hours after this. We'll email you about the change.`}
        confirmLabel="Save"
        onConfirm={() => void confirmSave()}
        onCancel={() => setConfirmOpen(false)}
      />
    </form>
  );
}

function ConfirmLegacy({ account }: { account: BankAccountView }) {
  const [bankCode, setBankCode] = useState('');
  const confirm = useConfirmLegacyBankAccount();
  return (
    <div className="acct-form">
      <h2>Please confirm your bank</h2>
      <p>
        You gave us account {account.maskedNumber} ({account.bankName}) on your verification form on {formatDate(account.createdAt)}.
        Choose the bank so we can check it. No waiting period applies.
      </p>
      <BankSelect id="pa-legacy-bank" value={bankCode} onChange={setBankCode} />
      <button type="button" className="btn-primary w-100" disabled={!bankCode || confirm.isPending}
        onClick={() => void confirm.mutateAsync({ id: account.id, bankCode })}>
        {confirm.isPending ? 'Checking…' : 'Check with my bank'}
      </button>
    </div>
  );
}
