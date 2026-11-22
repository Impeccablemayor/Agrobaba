import { useState, type FormEvent } from 'react';
import { AccountLayout } from '../../components/account/AccountLayout';
import { roleLabel } from '../../lib/format';
import { Link, useNavigate } from 'react-router-dom';
import { StateCitySelect } from '../../components/StateCitySelect';
import { useAuth } from '../../contexts/AuthContext';
import { showToast } from '../../lib/toastBus';
import { prefillFromUser } from '../../lib/locationSelect';
import { buildLocationPayload, type LocationSelection } from '../../lib/locations';
import { isValidPhoneNumber, normalizePhoneNumber, PHONE_INPUT_PATTERN } from '../../lib/validation';

export default function EditAccountPage() {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [contact, setContact] = useState(user?.contact || '');
  const [businessName, setBusinessName] = useState(user?.businessName || '');
  const [address, setAddress] = useState(user?.address || '');
  const [country, setCountry] = useState(user?.country || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [location, setLocation] = useState<LocationSelection>(() => {
    const prefill = prefillFromUser(user);
    return {
      stateId: prefill.stateId ?? null,
      stateName: null,
      cityId: prefill.cityId ?? null,
      cityName: null,
    };
  });
  const [submitting, setSubmitting] = useState(false);

  if (!user) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (contact && !isValidPhoneNumber(contact)) {
      showToast('Please enter a valid phone number (e.g. 08012345678 or +2348012345678).', 'error');
      return;
    }
    const locationIds = buildLocationPayload(location);
    if (location.stateId !== null && !locationIds) {
      showToast('Please select a city for the chosen state.', 'error');
      return;
    }
    setSubmitting(true);
    const ok = await updateUser({
      name,
      contact: contact ? normalizePhoneNumber(contact) : contact,
      businessName,
      address,
      country,
      bio,
      ...(locationIds ?? {}),
    });
    if (ok) {
      navigate('/account');
      return;
    }
    setSubmitting(false);
  }

  return (
    <AccountLayout title="Edit profile" description="Your contact details and where you are." width="narrow">
      <form onSubmit={handleSubmit} className="acct-form">
        <h2>Account details</h2>
        <p>Signed in as {user.email} · {roleLabel(user.role)}</p>
        <div className="acct-grid-2">
          <div className="form-group">
            <label htmlFor="ea-name">Full name</label>
            <input id="ea-name" type="text" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="form-group">
            <label htmlFor="ea-phone">Phone number</label>
            <input
              id="ea-phone" type="tel" inputMode="tel" autoComplete="tel" required
              pattern={PHONE_INPUT_PATTERN}
              title="A Nigerian phone number, e.g. 08012345678 or +2348012345678"
              aria-describedby="ea-phone-help"
              value={contact} onChange={(e) => setContact(e.target.value)}
            />
            <p className="form-help" id="ea-phone-help">For example 08012345678 or +2348012345678.</p>
          </div>
        </div>
        <div className="form-group">
          <label htmlFor="ea-business">Business or farm name <span className="label-optional">(optional)</span></label>
          <input id="ea-business" type="text" autoComplete="organization" value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
        </div>

        <hr className="acct-divider" />
        <h2>Location</h2>
        <p>Shown to buyers as where you are, and used to work out delivery.</p>
        <div className="form-group">
          <label htmlFor="ea-address">Address <span className="label-optional">(optional)</span></label>
          <input id="ea-address" type="text" autoComplete="street-address" placeholder="House number, street, landmark" value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        <div className="acct-grid-2">
          <StateCitySelect
            idPrefix="edit-account"
            fieldClassName="form-group"
            initial={prefillFromUser(user)}
            onChange={setLocation}
          />
        </div>
        <div className="form-group">
          <label htmlFor="ea-country">Country</label>
          <input id="ea-country" type="text" autoComplete="country-name" value={country} onChange={(e) => setCountry(e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="ea-bio">About you <span className="label-optional">(optional)</span></label>
          <textarea id="ea-bio" rows={3} placeholder="Tell buyers a little about what you offer" value={bio} onChange={(e) => setBio(e.target.value)} />
        </div>
        <div className="acct-form-actions">
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? <><i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Saving…</> : 'Save changes'}
          </button>
          <Link to="/account" className="btn-outline">Cancel</Link>
        </div>
      </form>
      <p className="acct-aside-link">
        Want to change your password? <Link to="/account/change-password">Change password</Link>
      </p>
    </AccountLayout>
  );
}
