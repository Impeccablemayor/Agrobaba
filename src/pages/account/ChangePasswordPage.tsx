import { useState, type FormEvent } from 'react';
import { AccountLayout } from '../../components/account/AccountLayout';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { showToast } from '../../lib/toastBus';

export default function ChangePasswordPage() {
  const { changePassword } = useAuth();
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (newPassword !== confirmPassword) {
      showToast('New passwords do not match.', 'error');
      return;
    }
    if (newPassword.length < 8) {
      showToast('Password must be at least 8 characters.', 'error');
      return;
    }

    setSubmitting(true);
    const success = await changePassword(oldPassword, newPassword);
    setSubmitting(false);
    if (success) {
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
  }

  return (
    <AccountLayout title="Change password" description="Choose a strong password to keep your account safe." width="narrow">
      <form onSubmit={handleSubmit} className="acct-form" noValidate>
        <div className="form-group">
          <label htmlFor="cp-old">Current password</label>
          <input
            id="cp-old" type="password" autoComplete="current-password" required
            value={oldPassword} onChange={(e) => setOldPassword(e.target.value)}
          />
        </div>
        <div className="form-group">
          <label htmlFor="cp-new">New password</label>
          <input
            id="cp-new" type="password" autoComplete="new-password" required aria-describedby="cp-new-help"
            value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
          />
          <p className="form-help" id="cp-new-help">At least 8 characters. A mix of letters, numbers and symbols is safest.</p>
        </div>
        <div className="form-group">
          <label htmlFor="cp-confirm">Type the new password again</label>
          <input
            id="cp-confirm" type="password" autoComplete="new-password" required
            value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>
        <div className="acct-form-actions">
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? <><i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Updating…</> : 'Update password'}
          </button>
          <Link to="/account" className="btn-outline">Cancel</Link>
        </div>
      </form>
    </AccountLayout>
  );
}
