import { useState } from 'react';
import { AccountLayout } from '../../components/account/AccountLayout';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { ConfirmDialog } from '../../components/ConfirmDialog';

export default function DeleteAccountPage() {
  const { deleteAccount } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    const ok = await deleteAccount(password);
    if (ok) {
      setConfirmOpen(false);
      navigate('/');
      return;
    }
    setDeleting(false);
    setConfirmOpen(false);
  }

  return (
    <AccountLayout title="Delete account" description="Close your AgroBaba account. This can’t be undone." width="narrow">
      <form onSubmit={(e) => { e.preventDefault(); setConfirmOpen(true); }} className="acct-form acct-danger">
        <h2>What happens when you delete your account</h2>
        <p>You can’t delete it while an order or a service booking is still in progress: finish or cancel those first.</p>
        <div className="acct-delete-lists">
          <div>
            <h3>Removed</h3>
            <ul>
              <li>Your profile and sign-in details</li>
              <li>Your listings and their photos</li>
              <li>Your demands, quote requests and bookings</li>
              <li>Your verification details</li>
            </ul>
          </div>
          <div>
            <h3>Kept in AgroBaba’s records</h3>
            <ul>
              <li>Past orders and payments</li>
              <li>Messages and reviews</li>
            </ul>
          </div>
        </div>
        <div className="form-group">
          <label htmlFor="da-password">Your password</label>
          <input
            id="da-password" type="password" autoComplete="current-password" required
            value={password} onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <label className="acct-check" htmlFor="da-ack">
          <input id="da-ack" type="checkbox" checked={acknowledged} onChange={(e) => setAcknowledged(e.target.checked)} />
          <span>I understand this is permanent and I want to delete my AgroBaba account.</span>
        </label>
        <div className="acct-form-actions">
          <button type="submit" className="btn-danger" disabled={!acknowledged || !password}>
            <i className="fa-solid fa-trash-can" aria-hidden="true"></i> Delete my account
          </button>
          <Link to="/account" className="btn-outline">Keep my account</Link>
        </div>
      </form>
      <ConfirmDialog
        open={confirmOpen}
        title="Delete your account for good?"
        message="Your profile, listings, demands, quote requests and bookings will be removed. This can’t be undone."
        confirmLabel="Delete my account"
        destructive
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </AccountLayout>
  );
}
