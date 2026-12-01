import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';
import { AuthCard } from '../../components/auth/AuthLayout';
import { Notice } from '../../components/ui/Notice';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  getVerificationStatus, resendVerificationOtp, verifyEmail, verifyEmailOtp,
} from '../../lib/auth';
import { applyOtpPaste, formatCooldown, isCompleteOtp, normalizeOtpInput, OTP_LENGTH, secondsUntil } from '../../lib/otp';

type Mode = 'otp' | 'link';
type OtpStatus = 'idle' | 'checking-status' | 'submitting' | 'success' | 'error';

/** Matches the backend's per-email resend cooldown so the UI never fires a request the server
 *  would only reject with 429. */
const RESEND_COOLDOWN_MS = 60_000;

interface LocationState {
  email?: string;
  notice?: string;
}

/**
 * Email verification screen. Two flows share the page:
 *  - OTP (default): the post-registration / pre-login path. Six digit boxes, auto-advance,
 *    paste support, a resend button guarded by a local 60s cooldown, and a status check on
 *    mount so a returning user who already verified is sent straight to sign-in.
 *  - Legacy link (`?token=`): still honored for emails sent before the OTP rollout.
 */
export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const token = searchParams.get('token') || '';
  const emailFromQuery = searchParams.get('email') || '';
  const stateEmail = (location.state as LocationState | null)?.email || '';
  const notice = (location.state as LocationState | null)?.notice || '';

  const mode: Mode = token ? 'link' : 'otp';
  const [email, setEmail] = useState((stateEmail || emailFromQuery).toLowerCase());

  // ---- legacy link flow ----
  const [linkStatus, setLinkStatus] = useState<'verifying' | 'success' | 'error' | 'missing'>(
    token ? 'verifying' : 'missing',
  );
  const linkStarted = useRef(false);

  useEffect(() => {
    if (!token || linkStarted.current) return;
    linkStarted.current = true;
    verifyEmail(token).then((ok) => setLinkStatus(ok ? 'success' : 'error'));
  }, [token]);

  // ---- OTP flow ----
  const [code, setCode] = useState('');
  const [otpStatus, setOtpStatus] = useState<OtpStatus>('idle');
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [nowMs, setNowMs] = useState(Date.now());
  const [resending, setResending] = useState(false);
  const boxesRef = useRef<Array<HTMLInputElement | null>>([]);

  // Tick the cooldown countdown once a second while a resend lock is active.
  useEffect(() => {
    if (cooldownUntil <= Date.now()) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [cooldownUntil]);

  // Returning-user path: if this address is already verified, show success immediately instead
  // of asking for a code that cannot exist anymore.
  const statusChecked = useRef(false);
  useEffect(() => {
    if (mode !== 'otp' || !email || statusChecked.current) return;
    statusChecked.current = true;
    setOtpStatus('checking-status');
    getVerificationStatus(email)
      .then((verified) => setOtpStatus(verified ? 'success' : 'idle'))
      .catch(() => setOtpStatus('idle'));
  }, [mode, email]);

  const startCooldown = useCallback(() => {
    setCooldownUntil(Date.now() + RESEND_COOLDOWN_MS);
    setNowMs(Date.now());
  }, []);

  const remaining = secondsUntil(cooldownUntil, nowMs);
  const cooling = remaining > 0;

  function updateCode(next: string, focusIndex?: number) {
    const normalized = normalizeOtpInput(next);
    setCode(normalized);
    if (otpStatus === 'error') setOtpStatus('idle');
    if (focusIndex != null) {
      boxesRef.current[focusIndex]?.focus();
    }
  }

  function handleBoxChange(index: number, value: string) {
    if (value.length > 1) {
      // Paste or fast typing landed in one box: consume digits from that position onward.
      updateCode(applyOtpPaste(value, index, code), Math.min(OTP_LENGTH - 1, index + normalizeOtpInput(value).length));
      return;
    }
    const digits = code.split('');
    digits[index] = normalizeOtpInput(value)[0] ?? '';
    updateCode(digits.join(''), value && index < OTP_LENGTH - 1 ? index + 1 : index);
  }

  function handleBoxKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !code[index] && index > 0) {
      e.preventDefault();
      const digits = code.split('');
      digits[index - 1] = '';
      updateCode(digits.join(''), index - 1);
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      boxesRef.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      e.preventDefault();
      boxesRef.current[index + 1]?.focus();
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const index = Number(e.currentTarget.dataset.index ?? 0);
    updateCode(applyOtpPaste(e.clipboardData.getData('text'), index, code), Math.min(OTP_LENGTH - 1, index + 6));
  }

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    if (otpStatus === 'submitting' || !isCompleteOtp(code) || !email) return;
    setOtpStatus('submitting');
    const ok = await verifyEmailOtp(email, code);
    if (ok) {
      setOtpStatus('success');
    } else {
      setCode('');
      setOtpStatus('error');
      boxesRef.current[0]?.focus();
    }
  }

  async function handleResend() {
    if (resending || cooling) return;
    setResending(true);
    const ok = await resendVerificationOtp(email || undefined);
    setResending(false);
    // Start the local cooldown regardless of outcome: a 429 would only come back as a toast,
    // and re-arming keeps the button honest either way.
    if (ok) startCooldown();
    else startCooldown();
  }

  // ------------------------------------------------------------------
  // Render
  // ------------------------------------------------------------------
  if (mode === 'link') {
    const ok = linkStatus === 'success';
    const bad = linkStatus === 'error' || linkStatus === 'missing';
    return (
      <AuthCard
        icon={ok ? 'fa-circle-check' : linkStatus === 'verifying' ? 'fa-envelope-open-text' : 'fa-circle-exclamation'}
        tone={ok ? 'success' : bad ? 'danger' : 'default'}
        title={ok ? 'Email verified' : linkStatus === 'verifying' ? 'Verifying your email…' : 'This link didn’t work'}
      >
        <p className="au-message" role="status">
          {linkStatus === 'verifying' && 'Just a moment while we confirm your email address.'}
          {ok && 'Your email address is confirmed and your account is active.'}
          {linkStatus === 'missing' && 'This page opens from the link in your verification email, and that link is incomplete. Sign in to get a new code.'}
          {linkStatus === 'error' && 'This verification link is invalid or has expired. Sign in to get a new code.'}
        </p>
        <Link to="/login" className={ok ? 'btn-primary w-100' : 'btn-outline w-100'}>{ok ? 'Sign in' : 'Back to sign in'}</Link>
      </AuthCard>
    );
  }

  if (otpStatus === 'success') {
    return (
      <AuthCard icon="fa-circle-check" tone="success" title="Email verified">
        <p className="au-message" role="status">Your email address is confirmed and your account is active. You can now sign in.</p>
        <button type="button" className="btn-primary w-100" onClick={() => navigate('/login', { state: { email }, replace: true })}>
          Continue to sign in
        </button>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      icon="fa-envelope-circle-check"
      title="Verify your email"
      description={email
        ? <>Enter the 6-digit code we emailed to <strong>{email}</strong>. If you don’t have it, use Resend code.</>
        : 'Enter the email you signed up with.'}
    >
      {notice && <Notice tone="info" role="status">{notice}</Notice>}

      {!email && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const value = new FormData(e.currentTarget).get('email');
            if (typeof value === 'string' && value.trim()) setEmail(value.trim().toLowerCase());
          }}
        >
          <div className="form-group">
            <label htmlFor="ve-email">Email address</label>
            <input id="ve-email" type="email" inputMode="email" name="email" required autoComplete="email" />
          </div>
          <button type="submit" className="btn-primary w-100 au-submit">Continue</button>
        </form>
      )}

      {email && (
        <form onSubmit={handleVerify}>
          <div
            className="au-otp"
            onPaste={handlePaste}
            role="group"
            aria-label={`${OTP_LENGTH}-digit verification code`}
            aria-describedby={otpStatus === 'error' ? 've-otp-error' : undefined}
          >
            {Array.from({ length: OTP_LENGTH }, (_, i) => (
              <input
                key={i}
                ref={(el) => { boxesRef.current[i] = el; }}
                data-index={i}
                className="otp-box"
                type="text"
                inputMode="numeric"
                autoComplete={i === 0 ? 'one-time-code' : 'off'}
                maxLength={OTP_LENGTH}
                aria-label={`Digit ${i + 1} of ${OTP_LENGTH}`}
                aria-invalid={otpStatus === 'error' || undefined}
                disabled={otpStatus === 'submitting' || otpStatus === 'checking-status'}
                value={code[i] ?? ''}
                onChange={(e) => handleBoxChange(i, e.target.value)}
                onKeyDown={(e) => handleBoxKeyDown(i, e)}
              />
            ))}
          </div>

          {otpStatus === 'error' && (
            <p role="alert" id="ve-otp-error" className="form-error au-otp-error">
              That code is wrong or has expired. Check the digits and try again, or request a new code.
            </p>
          )}

          <button
            type="submit"
            className="btn-primary w-100 au-submit"
            disabled={otpStatus === 'submitting' || otpStatus === 'checking-status' || !isCompleteOtp(code)}
          >
            {otpStatus === 'submitting' ? <><i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Verifying…</>
              : otpStatus === 'checking-status' ? <><i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Checking…</>
                : 'Verify email'}
          </button>

          <div className="au-row">
            <button type="button" className="btn-link au-resend" onClick={handleResend} disabled={resending || cooling} aria-live="polite">
              {resending ? 'Sending…' : cooling ? `Resend code in ${formatCooldown(remaining)}` : 'Resend code'}
            </button>
            <Link to="/login" className="au-link-small">Back to sign in</Link>
          </div>
        </form>
      )}

      {!email && (
        <p className="au-footer">Already verified? <Link to="/login">Sign in</Link></p>
      )}
    </AuthCard>
  );
}
