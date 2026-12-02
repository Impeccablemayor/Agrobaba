import { useEffect, useId, useState, type ChangeEvent, type FormEvent } from 'react';
import { AccountLayout } from '../../components/account/AccountLayout';
import { Notice } from '../../components/ui/Notice';
import { EmptyState } from '../../components/ui/EmptyState';
import { RowsSkeleton } from '../../components/ui/Skeleton';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../contexts/AuthContext';
import { submitVerification, type SubmitVerificationInput } from '../../lib/verification';
import { useMyVerificationStatus } from '../../hooks/queries/useVerification';
import { showToast } from '../../lib/toastBus';
import { formatDate } from '../../lib/format';
import type { VerificationStatusInfo } from '../../types';

const MAX_FILE_BYTES = 5 * 1024 * 1024;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => resolve(ev.target?.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function StatusCard({ label, status, submittedAt, reviewedAt, note }: {
  label: string; status: string | null; submittedAt: string | null; reviewedAt: string | null; note: string | null;
}) {
  if (status === 'approved') {
    return (
      <Notice tone="success" icon="fa-circle-check" title={`${label}: approved`} role="status">
        Approved{reviewedAt ? ` on ${formatDate(reviewedAt)}` : ''}.
      </Notice>
    );
  }
  if (status === 'pending') {
    return (
      <Notice tone="warning" icon="fa-clock" title={`${label}: under review`} role="status">
        Sent{submittedAt ? ` on ${formatDate(submittedAt)}` : ''}. We’ll let you know once our team has checked it.
      </Notice>
    );
  }
  if (status === 'rejected') {
    return (
      <Notice tone="danger" title={`${label}: not approved`}>
        {note ? <>Reason: {note}. </> : null}Please correct the details below and send them again.
      </Notice>
    );
  }
  return null;
}

function FileField({ label, hint, required, value, onChange }: {
  label: string; hint: string; required?: boolean; value: string | null; onChange: (dataUrl: string) => void;
}) {
  const id = useId();
  async function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      showToast('File is too large. Max 5MB.', 'error');
      return;
    }
    onChange(await readFileAsDataUrl(file));
  }
  return (
    <div className="form-group">
      <label htmlFor={id}>{label}{required ? null : <span className="label-optional"> (optional)</span>}</label>
      <input id={id} type="file" accept="image/*,.pdf" required={required && !value} aria-describedby={`${id}-help`} onChange={handleChange} />
      <p className="form-help" id={`${id}-help`}>{hint}</p>
      {value && <p className="verify-attached"><i className="fa-solid fa-circle-check" aria-hidden="true"></i> File attached</p>}
    </div>
  );
}

export default function VerifyAccountPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [status, setStatus] = useState<VerificationStatusInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showCac, setShowCac] = useState(false);

  const [form, setForm] = useState<SubmitVerificationInput>({
    idNumber: '', governmentIdDocument: '', selfieDocument: undefined,
    
    declarationAccepted: false,
    farmName: '', cropsOrLivestock: '',
    businessName: '', businessAddress: '', productCategoriesSold: '',
    professionalCertificates: undefined, portfolioDocument: undefined,
    cacNumber: '', cacDocument: undefined,
  });

  function set<K extends keyof SubmitVerificationInput>(key: K, value: SubmitVerificationInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  const { data: verificationStatus, isLoading } = useMyVerificationStatus(Boolean(user));

  // Sync the local status + prefill the form once the (cached) verification record arrives
  useEffect(() => {
    setLoading(isLoading);
    if (verificationStatus) {
      setStatus(verificationStatus);
      setShowCac(!!(verificationStatus.cacNumber || verificationStatus.cacDocument));
      setForm((f) => ({
        ...f,
        idNumber: verificationStatus.idNumber || '',
        farmName: verificationStatus.farmName || '',
        cropsOrLivestock: verificationStatus.cropsOrLivestock || '',
        businessName: verificationStatus.businessName || '',
        businessAddress: verificationStatus.businessAddress || '',
        productCategoriesSold: verificationStatus.productCategoriesSold || '',
        cacNumber: verificationStatus.cacNumber || '',
      }));
    }
  }, [verificationStatus, isLoading]);

  if (!user) return null;

  if (user.role === 'buyer') {
    return (
      <AccountLayout title="Verify account" width="narrow">
        <EmptyState icon="fa-user-check" title="Buyers don’t need to verify"
          action={<Link to="/account/become-seller" className="btn-primary">Start selling</Link>}>
          Verification is for farmers, agro-dealers and service providers who sell on AgroBaba. Want to sell? Switch this account first.
        </EmptyState>
      </AccountLayout>
    );
  }

  const isFarmer = user.role === 'farmer';
  const isDealer = user.role === 'agro-dealer';
  const isProvider = user.role === 'service-provider';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.declarationAccepted) {
      showToast('Please accept the verification declaration to continue.', 'error');
      return;
    }
    if (isFarmer && !form.selfieDocument) {
      showToast('A selfie is required for identity verification.', 'error');
      return;
    }
    setSubmitting(true);
    const result = await submitVerification(form);
    setSubmitting(false);
    if (result) {
      setStatus(result);
      void queryClient.invalidateQueries({ queryKey: ['verification', 'me'] });
    }
  }

  if (loading) {
    return (
      <AccountLayout title="Verify account" width="narrow">
        <RowsSkeleton rows={3} label="Loading verification status…" />
      </AccountLayout>
    );
  }

  const canEditIdentity = !status || status.status === 'unsubmitted' || status.status === 'rejected';

  return (
    <AccountLayout
      title="Verify account"
      description={<>Verifying your identity earns the <strong>Verified seller</strong> badge. A registered business (CAC) earns a separate <strong>Registered business</strong> badge. Our team reviews both.</>}
      width="narrow"
    >
      <StatusCard label="Verified seller" status={status?.status || null} submittedAt={status?.submittedAt || null} reviewedAt={status?.reviewedAt || null} note={status?.note || null} />
      {status?.businessStatus && (
        <StatusCard label="Registered business" status={status.businessStatus} submittedAt={status.submittedAt} reviewedAt={status.businessReviewedAt} note={status.businessNote} />
      )}

      {canEditIdentity && (
        <form onSubmit={handleSubmit} className="acct-form">
          <h2>Your identity</h2>
          <p>Required for every seller.</p>
          <div className="form-group">
            <label htmlFor="vf-id">Government ID number</label>
            <input id="vf-id" type="text" required aria-describedby="vf-id-help" value={form.idNumber} onChange={(e) => set('idNumber', e.target.value)} />
            <p className="form-help" id="vf-id-help">For example your NIN.</p>
          </div>
          <FileField label="Photo of your government ID" required hint="A clear photo or scan of your ID card, driver’s licence or passport. Up to 5 MB." value={form.governmentIdDocument || null} onChange={(v) => set('governmentIdDocument', v)} />
          {isFarmer && (
            <FileField label="Selfie" required hint="A clear photo of your face, to match with your ID. Up to 5 MB." value={form.selfieDocument || null} onChange={(v) => set('selfieDocument', v)} />
          )}

          {isFarmer && (
            <>
              <hr className="acct-divider" />
              <h2>Your farm</h2>
              <p>Shown to our team only.</p>
              <div className="form-group">
                <label htmlFor="vf-farm">Farm name</label>
                <input id="vf-farm" type="text" placeholder="e.g. Adewale Farms" required value={form.farmName} onChange={(e) => set('farmName', e.target.value)} />
              </div>
              <div className="form-group">
                <label htmlFor="vf-crops">What you grow or raise <span className="label-optional">(optional)</span></label>
                <textarea id="vf-crops" rows={2} placeholder="e.g. Maize, cassava, poultry" value={form.cropsOrLivestock} onChange={(e) => set('cropsOrLivestock', e.target.value)} />
              </div>
            </>
          )}

          {(isDealer || isProvider) && (
            <>
              <hr className="acct-divider" />
              <h2>Your business</h2>
              <p>Shown to our team only.</p>
              <div className="form-group">
                <label htmlFor="vf-bname">Business name</label>
                <input id="vf-bname" type="text" placeholder="e.g. Adewale Agro Supplies Ltd" required value={form.businessName} onChange={(e) => set('businessName', e.target.value)} />
              </div>
              <div className="form-group">
                <label htmlFor="vf-baddr">{isDealer ? 'Business address' : 'Business address or area you work in'}</label>
                <input id="vf-baddr" type="text" placeholder="e.g. 12 Market Road, Ibadan" required value={form.businessAddress} onChange={(e) => set('businessAddress', e.target.value)} />
              </div>
            </>
          )}
          {isDealer && (
            <div className="form-group">
              <label htmlFor="vf-cats">What you sell</label>
              <textarea id="vf-cats" rows={2} placeholder="e.g. Fertilizers, seeds, pesticides" required value={form.productCategoriesSold} onChange={(e) => set('productCategoriesSold', e.target.value)} />
            </div>
          )}
          {isProvider && (
            <>
              <FileField label="Professional certificates or licences" hint="Where they apply, e.g. a veterinary licence. Up to 5 MB." value={form.professionalCertificates || null} onChange={(v) => set('professionalCertificates', v)} />
              <FileField label="Photos of previous work" hint="Recommended: helps customers trust your work. Up to 5 MB." value={form.portfolioDocument || null} onChange={(v) => set('portfolioDocument', v)} />
            </>
          )}

          <Notice tone="info" icon="fa-building-columns">
            Bank details are added on your <Link to="/account/payout-account">Payout account</Link> page, where your bank confirms the account name.
          </Notice>

          <hr className="acct-divider" />
          <div className="acct-section-head">
            <h2>Registered business <span className="label-optional">(optional)</span></h2>
            <button type="button" onClick={() => setShowCac((v) => !v)} className="btn-outline btn-sm" aria-expanded={showCac} aria-controls="vf-cac">
              {showCac ? 'Remove CAC details' : 'Add CAC details'}
            </button>
          </div>
          <p className="form-help verify-cac-help">
            A CAC-registered business earns a separate Registered business badge on your listings. You can sell on AgroBaba fully without it.
          </p>
          {showCac && (
            <div id="vf-cac">
              <div className="form-group">
                <label htmlFor="vf-cacno">CAC registration number</label>
                <input id="vf-cacno" type="text" placeholder="e.g. RC1234567" value={form.cacNumber} onChange={(e) => set('cacNumber', e.target.value)} />
              </div>
              <FileField label="CAC certificate" hint="A clear photo or scan of your CAC certificate. Up to 5 MB." value={form.cacDocument || null} onChange={(v) => set('cacDocument', v)} />
            </div>
          )}

          <label className="acct-check verify-declare" htmlFor="declaration">
            <input type="checkbox" id="declaration" checked={form.declarationAccepted} onChange={(e) => set('declarationAccepted', e.target.checked)} />
            <span>
              I confirm that the information and documents I’ve given are true. I understand that false or misleading
              information can lead to my request being rejected, my account being suspended, or removal from AgroBaba.
            </span>
          </label>
          <button type="submit" className="btn-primary w-100" disabled={submitting}>
            <i className="fa-solid fa-paper-plane" aria-hidden="true"></i> {submitting ? 'Sending…' : 'Send for review'}
          </button>
        </form>
      )}
    </AccountLayout>
  );
}
