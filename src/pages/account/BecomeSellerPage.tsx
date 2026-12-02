import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AccountLayout } from '../../components/account/AccountLayout';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import type { SellerRole } from '../../lib/auth';
import { roleLabel } from '../../lib/format';
import { showToast } from '../../lib/toastBus';

const SELLER_OPTIONS: { role: SellerRole; icon: string; label: string; blurb: string }[] = [
  { role: 'farmer', icon: 'fa-tractor', label: 'Farmer', blurb: 'I want to sell my produce' },
  { role: 'agro-dealer', icon: 'fa-store', label: 'Agro-dealer', blurb: 'I sell inputs and equipment' },
  { role: 'service-provider', icon: 'fa-stethoscope', label: 'Service provider', blurb: 'I offer agricultural services' },
];

/** Lets a buyer turn their existing account into a seller account instead of registering again. */
export default function BecomeSellerPage() {
  const { user, becomeSeller } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState<SellerRole | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!user) return null;

  if (user.role !== 'buyer') {
    return (
      <AccountLayout title="Start selling" width="narrow">
        <EmptyState
          icon="fa-store"
          title={user.role === 'admin' ? 'Admin accounts can’t switch role' : `You’re already selling as ${roleLabel(user.role)}`}
          action={user.role === 'admin' ? undefined : <Link to="/account/post-listing" className="btn-primary">Post a listing</Link>}
        >
          {user.role === 'admin' ? 'Use a separate account to sell on AgroBaba.' : 'Your account already has selling tools.'}
        </EmptyState>
      </AccountLayout>
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (!role) {
      showToast('Choose how you want to sell.', 'error');
      return;
    }
    if (!confirmed) {
      showToast('Please confirm you understand the switch is permanent.', 'error');
      return;
    }
    setSubmitting(true);
    const ok = await becomeSeller(role);
    setSubmitting(false);
    if (ok) {
      showToast(`You’re now a ${roleLabel(role)} on AgroBaba. Verify your account to get paid.`, 'success');
      navigate('/account/verify');
    }
  }

  return (
    <AccountLayout
      title="Start selling"
      description="Sell on AgroBaba with the account you already have. You don’t need a second account."
      width="narrow"
    >
      <form onSubmit={handleSubmit} className="acct-form" noValidate>
        <fieldset className="au-roles">
          <legend>I want to sell as</legend>
          <div className="role-options-grid">
            {SELLER_OPTIONS.map((opt) => (
              <label key={opt.role} className={`role-option ${role === opt.role ? 'active' : ''}`}>
                <input
                  type="radio"
                  name="seller-role"
                  value={opt.role}
                  className="visually-hidden"
                  checked={role === opt.role}
                  onChange={() => setRole(opt.role)}
                />
                <span className="role-option-head">
                  <span className="role-icon-box" aria-hidden="true"><i className={`fa-solid ${opt.icon}`}></i></span>
                  <span className="role-title">{opt.label}</span>
                  <i className="fa-solid fa-circle-check role-check" aria-hidden="true"></i>
                </span>
                <span className="role-blurb">{opt.blurb}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="form-group">
          <p className="form-help">What happens next:</p>
          <ul className="form-help">
            <li>You keep your orders, bookings, demands and messages, and you can still buy.</li>
            <li>You get a new public name with a seller label, e.g. “Farmer 31907”.</li>
            <li>AgroBaba reviews your ID verification before you can receive payouts, just like every other seller.</li>
          </ul>
        </div>

        <label className="acct-check" htmlFor="become-seller-confirm">
          <input type="checkbox" id="become-seller-confirm" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
          <span>I understand I can’t switch back to a buyer account myself.</span>
        </label>

        <div className="acct-form-actions">
          <button type="submit" disabled={submitting || !role || !confirmed} className="btn-primary">
            {submitting
              ? <><i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Switching…</>
              : role ? `Switch to ${roleLabel(role)}` : 'Switch my account'}
          </button>
          <Link to="/account" className="btn-outline">Cancel</Link>
        </div>
      </form>
    </AccountLayout>
  );
}
