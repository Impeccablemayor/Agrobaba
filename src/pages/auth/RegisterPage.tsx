import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { StateCitySelect } from '../../components/StateCitySelect';
import { GoogleSignInButton } from '../../components/GoogleSignInButton';
import { AuthSplit, OrDivider } from '../../components/auth/AuthLayout';
import { PasswordField } from '../../components/auth/PasswordField';
import { useAuth } from '../../contexts/AuthContext';
import { showToast } from '../../lib/toastBus';
import { buildLocationPayload, EMPTY_LOCATION, type LocationSelection } from '../../lib/locations';
import { isValidPhoneNumber, normalizePhoneNumber, PHONE_INPUT_PATTERN } from '../../lib/validation';
import type { Role } from '../../types';

const ROLE_OPTIONS: { role: Role; icon: string; label: string; blurb: string }[] = [
  { role: 'buyer', icon: 'fa-basket-shopping', label: 'Buyer', blurb: 'I want to buy produce, inputs or services' },
  { role: 'farmer', icon: 'fa-tractor', label: 'Farmer', blurb: 'I want to sell my produce' },
  { role: 'agro-dealer', icon: 'fa-store', label: 'Agro-dealer', blurb: 'I sell inputs and equipment' },
  { role: 'service-provider', icon: 'fa-stethoscope', label: 'Service Provider', blurb: 'I offer agricultural services' },
];

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState<Role>('buyer');
  const [termsChecked, setTermsChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: '', email: '', password: '', contact: '', country: 'Nigeria', address: '',
  });
  const [location, setLocation] = useState<LocationSelection>(EMPTY_LOCATION);

  function update(field: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (!termsChecked) {
      showToast('Please accept the Terms of Service to continue.', 'error');
      return;
    }
    if (!form.name || !form.email || !form.password || !form.contact || !form.country) {
      showToast('Please fill in all required fields.', 'error');
      return;
    }
    const locationIds = buildLocationPayload(location);
    if (!locationIds) {
      showToast('Please select your state and city.', 'error');
      return;
    }
    if (!isValidPhoneNumber(form.contact)) {
      showToast('Please enter a valid phone number (e.g. 08012345678 or +2348012345678).', 'error');
      return;
    }
    if (form.password.length < 8) {
      showToast('Password must be at least 8 characters.', 'error');
      return;
    }
    setSubmitting(true);
    const success = await register({
      ...form,
      contact: normalizePhoneNumber(form.contact),
      role,
      acceptedTerms: termsChecked,
      stateId: locationIds.stateId,
      cityId: locationIds.cityId,
    });
    if (success) {
      // Registration no longer signs the customer in - the account must verify its email
      // first. Hand the address to the OTP screen so it knows which inbox received the code.
      navigate('/verify-email', { state: { email: form.email.toLowerCase() } });
      return;
    }
    setSubmitting(false);
  }

  return (
    <AuthSplit panelTitle="Buy and sell agricultural products across Nigeria" panelText="Farmers, agro-dealers, service providers and buyers on one marketplace.">
      <p className="au-eyebrow">Join AgroBaba</p>
      <h1 className="au-title">Create your account</h1>
      <p className="au-subtitle">It’s free to join. You can sell, buy, or both.</p>

      <GoogleSignInButton
        label="Sign up with Google"
        acceptedTerms={termsChecked}
        onSuccess={() => {
          navigate('/account', { replace: true });
        }}
      />

      <OrDivider>or sign up with email</OrDivider>

      <form onSubmit={handleSubmit} noValidate={false}>
        <fieldset className="au-roles">
          <legend>I’m joining as</legend>
          <div className="role-options-grid">
            {ROLE_OPTIONS.map((opt) => (
              <label key={opt.role} className={`role-option ${role === opt.role ? 'active' : ''}`}>
                <input
                  type="radio"
                  name="role"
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

        <div className="acct-grid-2">
          <div className="form-group">
            <label htmlFor="reg-name">Full name</label>
            <input id="reg-name" type="text" required autoComplete="name" value={form.name} onChange={(e) => update('name', e.target.value)} />
          </div>
          <div className="form-group">
            <label htmlFor="reg-email">Email address</label>
            <input id="reg-email" type="email" inputMode="email" required autoComplete="email" value={form.email} onChange={(e) => update('email', e.target.value)} />
          </div>
          <PasswordField
            id="reg-password"
            label="Password"
            autoComplete="new-password"
            minLength={8}
            help="At least 8 characters."
            value={form.password}
            onChange={(v) => update('password', v)}
          />
          <div className="form-group">
            <label htmlFor="reg-phone">Phone number</label>
            <input
              id="reg-phone"
              type="tel"
              inputMode="tel"
              required
              autoComplete="tel"
              pattern={PHONE_INPUT_PATTERN}
              title="A Nigerian phone number, e.g. 08012345678 or +2348012345678"
              aria-describedby="reg-phone-help"
              value={form.contact}
              onChange={(e) => update('contact', e.target.value)}
            />
            <p className="form-help" id="reg-phone-help">For example 08012345678.</p>
          </div>
          <div className="form-group">
            <label htmlFor="reg-country">Country</label>
            <input id="reg-country" type="text" required autoComplete="country-name" value={form.country} onChange={(e) => update('country', e.target.value)} />
          </div>
          <StateCitySelect
            idPrefix="register"
            fieldClassName="form-group"
            required
            markRequired={false}
            cityLabel="City"
            onChange={setLocation}
          />
        </div>
        <div className="form-group">
          <label htmlFor="reg-address">Delivery or business address <span className="label-optional">(optional)</span></label>
          <input id="reg-address" type="text" autoComplete="street-address" value={form.address} onChange={(e) => update('address', e.target.value)} />
        </div>

        <label className="acct-check au-terms" htmlFor="terms-check">
          <input type="checkbox" id="terms-check" checked={termsChecked} onChange={(e) => setTermsChecked(e.target.checked)} />
          <span>I agree to AgroBaba’s Terms of Service and Privacy Policy.</span>
        </label>

        <button type="submit" disabled={submitting} className="btn-primary w-100 au-submit">
          {submitting ? <><i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Creating your account…</> : 'Create account'}
        </button>
      </form>

      <p className="au-footer">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </AuthSplit>
  );
}
