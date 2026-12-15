import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getCurrentUser } from '../../lib/auth';
import { consumeSessionEnded } from '../../lib/sessionNotice';
import { showToast } from '../../lib/toastBus';
import { GoogleSignInButton } from '../../components/GoogleSignInButton';
import { AuthSplit, OrDivider } from '../../components/auth/AuthLayout';
import { PasswordField } from '../../components/auth/PasswordField';
import { Notice } from '../../components/ui/Notice';

interface LocationState {
  from?: { pathname: string; search: string };
  /** Prefilled when arriving from registration or from the verification-required redirect. */
  email?: string;
  /** Shown once when the redirect explained WHY the user was sent here. */
  notice?: string;
}

export default function LoginPage() {
  const { login, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const incoming = location.state as LocationState | null;
  const [email, setEmail] = useState(incoming?.email ?? '');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // One-time explanation for an INVOLUNTARY sign-out (expiry / revocation). Consumed on mount -
  // AuthContext wrote the marker when the session ended; it survives the redirect to this page and
  // is never shown twice.
  const [sessionEnded] = useState(() => consumeSessionEnded());

  const from = incoming?.from;
  const redirectTo = from ? from.pathname + from.search : '/account';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const outcome = await login(email, password);
    // 403 from a correct password = the email is not verified yet. Route to the OTP screen
    // with the address so the customer can finish verification instead of retrying a password
    // that was actually right.
    if (outcome === 'verification-required') {
      navigate('/verify-email', {
        state: { email: email.toLowerCase(), notice: 'Please verify your email address to continue.' },
      });
      return;
    }
    if (outcome !== 'success') {
      setSubmitting(false);
      return;
    }

    if (getCurrentUser()?.role === 'admin') {
      logout();
      showToast('Admin accounts must sign in through the admin portal.', 'error');
      setSubmitting(false);
      return;
    }

    navigate(redirectTo, { replace: true });
  }

  return (
    <AuthSplit panelTitle="Welcome back to AgroBaba" panelText="Nigeria’s marketplace for farmers, agro-dealers, service providers and buyers.">
      <p className="au-eyebrow">Sign in</p>
      <h1 className="au-title">Welcome back</h1>
      <p className="au-subtitle">Sign in to your AgroBaba account.</p>

      {sessionEnded && (
        <Notice tone="warning" icon="fa-clock-rotate-left" role="status">Your session has ended. Please sign in again to continue.</Notice>
      )}
      {incoming?.notice && (
        <Notice tone="info" role="status">{incoming.notice}</Notice>
      )}

      <GoogleSignInButton
        label="Continue with Google"
        onSuccess={() => {
          if (getCurrentUser()?.role === 'admin') {
            logout();
            showToast('Admin accounts must sign in through the admin portal.', 'error');
            return;
          }
          navigate(redirectTo, { replace: true });
        }}
      />

      <OrDivider>or sign in with email</OrDivider>

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="login-email">Email address</label>
          <input id="login-email" type="email" required autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <PasswordField
          id="login-password"
          label="Password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
          labelAside={<Link to="/forgot-password" className="au-link-small">Forgot password?</Link>}
        />
        <button type="submit" className="btn-primary w-100 au-submit" disabled={submitting}>
          {submitting ? <><i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Signing in…</> : 'Sign in'}
        </button>
      </form>

      <p className="au-footer">
        New to AgroBaba? <Link to="/register">Create a free account</Link>
      </p>
    </AuthSplit>
  );
}
