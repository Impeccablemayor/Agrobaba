import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { verifyPayment, type PaymentVerifyResponse } from '../../lib/payments';
import { formatPrice } from '../../lib/format';

type Phase = 'loading' | 'success' | 'processing' | 'failed' | 'no-reference';

function statusLabel(raw: string | null | undefined): string {
  switch (raw) {
    case 'SUCCESS':
      return 'Payment confirmed';
    case 'FAILED':
      return 'Payment failed';
    case 'ABANDONED':
      return 'Payment not completed';
    case 'PENDING':
    case 'INITIATED':
      return 'Payment still processing';
    default:
      return 'We’re still confirming your payment';
  }
}

/** Order status words from the API, in plain English (unknown values are shown as-is). */
function orderStatusLabel(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const s = raw.toLowerCase().replaceAll('_', ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function PaymentCallbackPage() {
  const [searchParams] = useSearchParams();
  // Flutterwave appends ?tx_ref= (plus status/transaction_id, which we deliberately ignore —
  // the backend verify is authoritative). reference/trxref are accepted as harmless fallbacks.
  const reference =
    searchParams.get('reference') || searchParams.get('trxref') || searchParams.get('tx_ref');
  const [phase, setPhase] = useState<Phase>(reference ? 'loading' : 'no-reference');
  const [data, setData] = useState<PaymentVerifyResponse | null>(null);
  const [rechecking, setRechecking] = useState(false);
  const cancelled = useRef(false);

  const check = useCallback(async () => {
    if (!reference) return;
    const result = await verifyPayment(reference);
    if (cancelled.current) return;
    if (!result) {
      // Gateway unreachable — not a payment failure, just a transient issue.
      setPhase('processing');
      return;
    }
    setData(result);
    const status = (result.status || '').toUpperCase();
    if (status === 'SUCCESS') setPhase('success');
    else if (status === 'FAILED' || status === 'ABANDONED') setPhase('failed');
    else setPhase('processing');
  }, [reference]);

  useEffect(() => {
    if (!reference) return;
    cancelled.current = false;
    // Give the gateway a short grace period before the first verify call — the redirect
    // sometimes arrives before the webhook has a chance to settle.
    const timer = setTimeout(() => { void check(); }, 1200);
    return () => { cancelled.current = true; clearTimeout(timer); };
  }, [reference, check]);

  async function checkAgain() {
    setRechecking(true);
    await check();
    if (!cancelled.current) setRechecking(false);
  }

  const orderStatus = orderStatusLabel(data?.orderStatus);
  let icon: string; let tone: string; let title: string; let body: ReactNode; let actions: ReactNode;

  switch (phase) {
    case 'loading':
      icon = 'fa-spinner fa-spin'; tone = 'is-wait';
      title = 'Confirming your payment…';
      body = 'We’re checking with Flutterwave. This usually takes a few seconds. Please don’t close this page.';
      actions = null;
      break;
    case 'success':
      icon = 'fa-circle-check'; tone = 'is-ok';
      title = 'Payment confirmed';
      body = (
        <>
          {data?.amountNaira != null ? <>Flutterwave confirmed your payment of <strong>{formatPrice(data.amountNaira)}</strong>. </> : 'Flutterwave confirmed your payment. '}
          AgroBaba holds it until you confirm your order. Each seller will now prepare their part, and you can follow it in My Orders.
        </>
      );
      actions = (
        <>
          <Link to="/account/my-orders" className="btn-primary">View my orders</Link>
          <Link to="/shop" className="btn-outline">Continue shopping</Link>
        </>
      );
      break;
    case 'processing':
      icon = 'fa-hourglass-half'; tone = 'is-wait';
      title = statusLabel(data?.status);
      body = (
        <>
          {data?.message || 'Flutterwave hasn’t confirmed this payment yet. This can take a minute.'}{' '}
          Don’t pay again: if the money left your account, it will show on your order once confirmed.
        </>
      );
      actions = (
        <>
          <button type="button" className="btn-primary" onClick={() => void checkAgain()} disabled={rechecking}>
            {rechecking ? <><i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Checking…</> : 'Check again'}
          </button>
          <Link to="/account/my-orders" className="btn-outline">Go to my orders</Link>
        </>
      );
      break;
    case 'failed':
      icon = 'fa-circle-xmark'; tone = 'is-bad';
      title = statusLabel(data?.status);
      body = data?.message || 'This payment didn’t go through. Your order is saved, and you can try paying again from My Orders.';
      actions = (
        <>
          <Link to="/account/my-orders" className="btn-primary">Try paying again</Link>
          <Link to="/" className="btn-outline">Back to home</Link>
        </>
      );
      break;
    default:
      icon = 'fa-circle-question'; tone = 'is-neutral';
      title = 'We couldn’t find this payment';
      body = 'This link doesn’t include a payment reference. If you just paid, check My Orders: your order shows its payment status there.';
      actions = (
        <>
          <Link to="/account/my-orders" className="btn-primary">Go to my orders</Link>
          <Link to="/" className="btn-outline">Back to home</Link>
        </>
      );
  }

  return (
    <div className="section co-page">
      <div className="container co-pay-container">
        <div className={`co-pay ${tone}`} role="status" aria-live="polite" aria-busy={phase === 'loading' || rechecking}>
          <span className="co-pay-icon" aria-hidden="true"><i className={`fa-solid ${icon}`}></i></span>
          <h1>{title}</h1>
          <p className="co-pay-text">{body}</p>
          {phase === 'success' && orderStatus && (
            <p className="co-pay-status">Order status: <span className="chip chip-success">{orderStatus}</span></p>
          )}
          {actions && <div className="co-pay-actions">{actions}</div>}
          {reference && (
            <p className="co-pay-ref">Payment reference <code>{reference}</code></p>
          )}
        </div>
      </div>
    </div>
  );
}
