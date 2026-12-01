import { useState, type FormEvent } from 'react';
import { AuthCard } from '../../components/auth/AuthLayout';
import { Link } from 'react-router-dom';
import { forgotPassword } from '../../lib/auth';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const ok = await forgotPassword(email);
    setBusy(false);
    if (ok) setSent(true);
  }

  return (
    <AuthCard
      icon="fa-key"
      title={sent ? 'Check your email' : 'Forgot your password?'}
      description={sent ? undefined : 'Enter the email you signed up with and we’ll send you a link to set a new password.'}
      tone={sent ? 'success' : 'default'}
    >
      {sent ? (
        <>
          <p className="au-message" role="status">
            If that email is registered with AgroBaba, a reset link is on its way. It expires in 30 minutes.
            Check your spam folder if it doesn’t arrive.
          </p>
          <Link to="/login" className="btn-outline w-100">Back to sign in</Link>
        </>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="fp-email">Email address</label>
            <input id="fp-email" type="email" inputMode="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <button type="submit" className="btn-primary w-100 au-submit" disabled={busy}>
            {busy ? 'Sending…' : 'Send reset link'}
          </button>
          <p className="au-footer"><Link to="/login">Back to sign in</Link></p>
        </form>
      )}
    </AuthCard>
  );
}
