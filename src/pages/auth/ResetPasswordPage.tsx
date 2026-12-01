import { useState, type FormEvent } from 'react';
import { AuthCard } from '../../components/auth/AuthLayout';
import { PasswordField } from '../../components/auth/PasswordField';
import { Notice } from '../../components/ui/Notice';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { resetPassword } from '../../lib/auth';
import { showToast } from '../../lib/toastBus';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token) {
      showToast('This reset link is missing its token. Please request a new one.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('Passwords do not match.', 'error');
      return;
    }
    if (newPassword.length < 8) {
      showToast('Password must be at least 8 characters.', 'error');
      return;
    }

    setBusy(true);
    const ok = await resetPassword(token, newPassword);
    setBusy(false);
    if (ok) navigate('/login', { replace: true });
  }

  return (
    <AuthCard icon="fa-lock-open" title="Set a new password" description={token ? 'Choose a new password for your AgroBaba account.' : undefined}>
      {!token && (
        <Notice tone="danger">
          This link is missing its reset code. Request a new link from the <Link to="/forgot-password">forgot password</Link> page.
        </Notice>
      )}
      <form onSubmit={handleSubmit}>
        <PasswordField id="rp-new" label="New password" autoComplete="new-password" minLength={8} help="At least 8 characters." value={newPassword} onChange={setNewPassword} />
        <PasswordField id="rp-confirm" label="Type it again" autoComplete="new-password" value={confirmPassword} onChange={setConfirmPassword} />
        <button type="submit" className="btn-primary w-100 au-submit" disabled={busy || !token}>
          {busy ? 'Saving…' : 'Save new password'}
        </button>
        <p className="au-footer"><Link to="/login">Back to sign in</Link></p>
      </form>
    </AuthCard>
  );
}
