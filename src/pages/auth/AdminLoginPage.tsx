import { useState, type FormEvent } from 'react';
import { AuthCard } from '../../components/auth/AuthLayout';
import { PasswordField } from '../../components/auth/PasswordField';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getCurrentUser } from '../../lib/auth';
import { showToast } from '../../lib/toastBus';

export default function AdminLoginPage() {
  const { login, logout } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const outcome = await login(email, password);
    if (outcome !== 'success') {
      setSubmitting(false);
      return;
    }

    if (getCurrentUser()?.role !== 'admin') {
      logout();
      setSubmitting(false);
      showToast('This portal is for administrators only.', 'error');
      return;
    }

    navigate('/admin', { replace: true });
  }

  return (
    <AuthCard icon="fa-user-shield" title="Admin sign in" description="For AgroBaba staff only.">
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="al-email">Email address</label>
          <input id="al-email" type="email" inputMode="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <PasswordField id="al-password" label="Password" autoComplete="current-password" value={password} onChange={setPassword} />
        <button type="submit" disabled={submitting} className="btn-primary w-100 au-submit">
          {submitting ? <><i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Signing in…</> : 'Sign in'}
        </button>
      </form>
    </AuthCard>
  );
}
