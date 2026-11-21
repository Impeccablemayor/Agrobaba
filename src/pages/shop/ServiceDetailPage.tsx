import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useProduct, useServiceListing } from '../../hooks/queries/useProducts';
import { useCategories } from '../../hooks/queries/useCategories';
import { getSectionIdByCode } from '../../lib/categories';
import { createBooking } from '../../lib/bookings';
import type { ServiceEngagementMethod } from '../../lib/products';
import { useAuth } from '../../contexts/AuthContext';
import { showToast } from '../../lib/toastBus';
import { formatPrice, starString } from '../../lib/format';
import { Breadcrumb } from '../../components/Breadcrumb';
import { ListingGallery } from '../../components/ListingGallery';
import { ListingSellerCard } from '../../components/ListingSellerCard';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';

/** What happens after the customer sends a request, per the provider's chosen engagement method. */
const ENGAGEMENT_TEXT: Record<ServiceEngagementMethod, string> = {
  standard_booking: 'Send a booking request with your details. The provider confirms if they’re available.',
  request_before_booking: 'Send your request first. The provider reviews it before confirming the booking.',
  request_quote: 'Describe the job. The provider replies with a quote you can accept or decline.',
};

const COVERAGE_LABELS: Record<string, string> = {
  my_lga: 'Within the provider’s LGA', lga: 'Within the provider’s LGA',
  my_state: 'Within the provider’s state', state: 'Within the provider’s state',
  selected_states: 'Selected states', nationwide: 'Nationwide', remote: 'Remote',
};

const humanise = (value: string) => {
  const text = value.replaceAll('_', ' ').trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function ServiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, phase, renewSession } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const isLive = () => phaseRef.current === 'live';
  const [date, setDate] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  });
  const [bookLocation, setBookLocation] = useState('');
  const [bookMessage, setBookMessage] = useState('');
  /** Answers to the provider's questions, keyed by requirement id (+ `${id}_other`). */
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const { data: product, isLoading: loading, refetch, isFetching } = useProduct(id);
  const { data: serviceListing } = useServiceListing(id, product?.type === 'service');
  const { data: categories = [] } = useCategories();

  const servicesCatId = getSectionIdByCode(categories, 'services');
  const servicesHref = servicesCatId ? `/shop?categoryId=${encodeURIComponent(servicesCatId)}` : '/shop';

  if (loading && !product) {
    return (
      <div className="section svc-page">
        <div className="container" role="status" aria-live="polite">
          <span className="visually-hidden">Loading service…</span>
          <div className="svc-layout" aria-hidden="true">
            <div className="svc-main">
              <Skeleton width="30%" height={22} radius={999} />
              <Skeleton width="80%" height={30} />
              <Skeleton width="50%" />
              <Skeleton width="100%" height={120} radius={12} />
            </div>
            <div className="svc-side"><Skeleton width="100%" height={280} radius={12} /></div>
          </div>
        </div>
      </div>
    );
  }

  if (!product || product.type !== 'service') {
    return (
      <div className="section svc-page">
        <div className="container">
          <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Services', href: servicesHref }, { label: 'Service' }]} />
          <EmptyState
            icon="fa-toolbox"
            title="This service isn’t available"
            action={(
              <div className="shop-empty-buttons">
                <button type="button" className="btn-outline" onClick={() => void refetch()} disabled={isFetching}>
                  {isFetching ? 'Trying again…' : 'Try again'}
                </button>
                <Link to={servicesHref} className="btn-primary">Browse services</Link>
              </div>
            )}
          >
            It may have been removed by the provider, or it couldn’t load. Check your connection and try again.
          </EmptyState>
        </div>
      </div>
    );
  }

  // A provider can't book or message their own service (backend rejects self-booking too).
  const isOwner = Boolean(user && String(user.id) === String(product.sellerId));
  const galleryImages = (serviceListing?.gallery ?? []).filter((m) => m.type === 'image').map((m) => m.url);
  const serviceImages = galleryImages.length ? galleryImages : product.image ? [product.image] : [];
  const requirements = (serviceListing?.requirements ?? []).filter((r) => r.id != null);
  const flexibleLabels = (values: { code: string | null; customValue: string | null }[] | undefined) =>
    (values ?? []).map((v) => v.customValue || (v.code ? humanise(v.code) : '')).filter(Boolean);
  const inclusions = flexibleLabels(serviceListing?.inclusions);
  const equipment = flexibleLabels(serviceListing?.equipment);
  const extras = flexibleLabels(serviceListing?.extras);
  const engagement: ServiceEngagementMethod = serviceListing?.engagementMethod
    || (product.negotiated ? 'request_quote' : 'standard_booking');
  const isQuote = engagement === 'request_quote' || product.price == null;
  const priceUnit = serviceListing?.customPricingUnit || serviceListing?.pricingUnit || product.unit || '';
  const coverage = serviceListing?.coverageType === 'custom'
    ? serviceListing.customCoverage || 'Custom area'
    : serviceListing?.coverageType ? COVERAGE_LABELS[serviceListing.coverageType] || humanise(serviceListing.coverageType) : '';
  const workModes = [
    serviceListing?.onSite ? 'On site' : '',
    serviceListing?.remote ? 'Remote' : '',
    serviceListing?.canTravel ? 'Can travel to you' : '',
  ].filter(Boolean);
  const capacityUnit = serviceListing?.customCapacityUnit || serviceListing?.capacityUnit || '';
  const facts: [string, string][] = ([
    ['Service type', serviceListing?.customServiceType || serviceListing?.serviceType || product.category],
    ['Package', product.size && product.size !== 'Standard' ? product.size : ''],
    ['Coverage', coverage],
    ['Works', workModes.join(' · ')],
    ['Availability', (serviceListing?.availability ?? []).map(humanise).join(', ')],
    ['Experience', serviceListing?.experienceYears != null ? `${serviceListing.experienceYears} year${serviceListing.experienceYears === 1 ? '' : 's'}` : ''],
    ['Capacity', serviceListing?.capacityValue != null ? `${serviceListing.capacityValue.toLocaleString()} ${capacityUnit}`.trim() : ''],
    ['Included', inclusions.join(', ')],
    ['Equipment', equipment.join(', ')],
    ['Extras', extras.join(', ')],
  ] as [string, string][]).filter(([, v]) => Boolean(v && v.trim()));
  const reviewCount = product.reviews || 0;
  const setAnswer = (key: string, value: string) => setAnswers((prev) => ({ ...prev, [key]: value }));

  async function handleBook(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    // The backend refuses a booking that skips a required question; say which one up front.
    const missing = requirements.find((r) => r.required && !(answers[String(r.id)] || '').trim());
    if (missing) {
      showToast(`Please answer: ${missing.question}`, 'error');
      return;
    }
    const otherMissing = requirements.find((r) => answers[String(r.id)] === '__other' && !(answers[`${r.id}_other`] || '').trim());
    if (otherMissing) {
      showToast(`Please specify your answer for: ${otherMissing.question}`, 'error');
      return;
    }
    // Auth gate (Phase 5): never create a booking without confirmed auth.
    if (!isLive()) {
      await renewSession();
      if (!isLive()) {
        showToast(
          phaseRef.current === 'signedOut'
            // A confirmed dead session was already ended gracefully by AuthContext; name the
            // interrupted action here so the customer knows why they are being sent to login.
            ? 'Please sign in again to book this service.'
            : 'We could not confirm your session yet. Please try again in a moment.',
          phaseRef.current === 'signedOut' ? 'warning' : 'error'
        );
        return;
      }
    }
    setSubmitting(true);
    const booking = await createBooking({
      serviceId: product!.id,
      scheduledDate: date,
      serviceLocation: bookLocation,
      customerNotes: bookMessage,
      requirementAnswers: Object.fromEntries(
        Object.entries(answers)
          .filter(([, v]) => v.trim() !== '')
          // ServiceBookingService.validateAnswers expects the "__other" sentinel for the choice
          // plus the free text under `${id}_other`.
          .map(([k, v]) => [k, v === '__other' ? v : v.trim()]),
      ),
    });
    setSubmitting(false);
    if (booking) {
      navigate(`/messages/${product!.sellerId}?partnerName=${encodeURIComponent(product!.sellerName)}&bookingId=${booking.id}`);
    }
  }

  function handleMessageProvider() {
    if (!user) {
      showToast('Please login to message the provider.', 'warning');
      navigate('/login');
      return;
    }
    navigate(`/messages/${product!.sellerId}?partnerName=${encodeURIComponent(product!.sellerName)}&productId=${product!.id}&productName=${encodeURIComponent(product!.name)}`);
  }

  let side;
  if (isOwner) {
    side = (
      <section className="svc-book" aria-labelledby="svc-book-title">
        <h2 id="svc-book-title" className="pd-form-title">Your service</h2>
        <div className="owner-listing-panel">
          <p>This is your service. Customers send booking requests here; you manage it and reply to requests instead.</p>
          <div className="owner-listing-actions">
            <Link to={`/account/listings/${product.id}/edit`} className="btn-primary">
              <i className="fa-solid fa-pen" aria-hidden="true"></i> Edit service
            </Link>
            <Link to="/account/my-bookings" className="btn-outline">Booking requests</Link>
          </div>
        </div>
      </section>
    );
  } else if (!user) {
    side = (
      <section className="svc-book" id="book" aria-labelledby="svc-book-title">
        <h2 id="svc-book-title" className="pd-form-title">Request this service</h2>
        <p className="pd-form-intro">Sign in to send the provider a booking request. It’s free to request.</p>
        <div className="svc-guest-actions">
          <Link to="/login" className="btn-primary">Sign in</Link>
          <Link to="/register" className="btn-outline">Create an account</Link>
        </div>
      </section>
    );
  } else {
    side = (
      <section className="svc-book" id="book" aria-labelledby="svc-book-title">
        <h2 id="svc-book-title" className="pd-form-title">Request this service</h2>
        <p className="pd-form-intro">{ENGAGEMENT_TEXT[engagement]}</p>
        <form className="pd-form" onSubmit={handleBook}>
          <div className="form-group">
            <label htmlFor="book-date">Preferred date</label>
            <input type="date" id="book-date" required min={todayIso()} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="form-group">
            <label htmlFor="book-location">Where is the job? <span className="label-optional">(optional)</span></label>
            <input
              type="text" id="book-location" placeholder="Farm or office address, town" autoComplete="street-address"
              value={bookLocation} onChange={(e) => setBookLocation(e.target.value)}
            />
          </div>
          {requirements.map((r) => {
            const key = String(r.id);
            const fieldId = `book-req-${key}`;
            const value = answers[key] || '';
            return (
              <div className="form-group" key={key}>
                <label htmlFor={fieldId}>
                  {r.question}
                  {r.required
                    ? <> <span className="label-required" aria-hidden="true">*</span><span className="visually-hidden"> (required)</span></>
                    : <> <span className="label-optional">(optional)</span></>}
                </label>
                {r.answerType === 'multiple_choice' ? (
                  <>
                    <select id={fieldId} value={value} onChange={(e) => setAnswer(key, e.target.value)} aria-required={r.required || undefined}>
                      <option value="">Choose…</option>
                      {r.options.map((o) => <option key={o} value={o}>{o}</option>)}
                      {r.allowOther && <option value="__other">Other…</option>}
                    </select>
                    {value === '__other' && (
                      <input
                        className="svc-other-input" aria-label={`Other answer for ${r.question}`} maxLength={160}
                        value={answers[`${key}_other`] || ''} onChange={(e) => setAnswer(`${key}_other`, e.target.value)}
                      />
                    )}
                  </>
                ) : r.answerType === 'long_text' ? (
                  <textarea id={fieldId} rows={3} maxLength={1000} value={value} onChange={(e) => setAnswer(key, e.target.value)} aria-required={r.required || undefined} />
                ) : (
                  <input
                    id={fieldId} maxLength={300} value={value} onChange={(e) => setAnswer(key, e.target.value)}
                    type={r.answerType === 'number' ? 'number' : r.answerType === 'date' ? 'date' : 'text'}
                    placeholder={r.answerType === 'location' ? 'Farm or site address' : undefined}
                    aria-required={r.required || undefined}
                  />
                )}
              </div>
            );
          })}
          <div className="form-group">
            <label htmlFor="book-message">Anything else? <span className="label-optional">(optional)</span></label>
            <textarea
              id="book-message" rows={3} placeholder="Size of the farm, preferred time, access to the site…"
              value={bookMessage} onChange={(e) => setBookMessage(e.target.value)}
            />
          </div>
          <button type="submit" className="btn-primary w-100" disabled={submitting}>
            <i className="fa-solid fa-paper-plane" aria-hidden="true"></i> {submitting ? 'Sending request…' : 'Send booking request'}
          </button>
          <p className="form-help pd-form-foot">Free to request. Nothing is paid in the app for services.</p>
        </form>
      </section>
    );
  }

  return (
    <div className="section svc-page">
      <div className="container">
        <Breadcrumb items={[
          { label: 'Home', href: '/' },
          { label: 'Services', href: servicesHref },
          { label: product.name.length > 40 ? product.name.substring(0, 40) + '…' : product.name },
        ]} />

        <div className="svc-layout">
          <div className="svc-main">
            <header className="svc-head">
              <p className="pd-kicker">
                <span className="chip chip-info"><i className="fa-solid fa-hand-holding-medical" aria-hidden="true"></i> Service</span>
                <span className="pd-kicker-cat">{serviceListing?.categoryName || product.category}</span>
              </p>
              <h1 className="pd-title">{product.name}</h1>
              <p className="pd-meta">
                {reviewCount > 0 ? (
                  <span>
                    <span className="pd-stars" aria-hidden="true">{starString(product.rating)}</span>{' '}
                    <span className="visually-hidden">Rated </span>{Number(product.rating || 0).toFixed(1)}<span className="visually-hidden"> out of 5</span>
                    {' '}({reviewCount} review{reviewCount !== 1 ? 's' : ''})
                  </span>
                ) : (
                  <span>No reviews yet</span>
                )}
                {product.sold > 0 && <span>{product.sold.toLocaleString()} booking{product.sold !== 1 ? 's' : ''}</span>}
                <span><i className="fa-solid fa-location-dot" aria-hidden="true"></i> {product.location || 'Nigeria'}</span>
              </p>

              <div className="svc-price">
                {isQuote ? (
                  <>
                    <p className="pd-price"><span className="pd-price-value is-quote">Price on request</span></p>
                    <p className="pd-price-note">
                      {product.price != null ? `Guide price from ${formatPrice(product.price)}. ` : ''}
                      The provider sends a quote after reading your request.
                    </p>
                  </>
                ) : (
                  <p className="pd-price">
                    <span className="pd-price-value">{formatPrice(product.price)}</span>
                    {priceUnit && <span className="pd-price-unit">{/^per\b/i.test(priceUnit) ? priceUnit : `per ${priceUnit}`}</span>}
                  </p>
                )}
              </div>

              {!isOwner && (
                <a href="#book" className="btn-primary svc-jump">
                  <i className="fa-solid fa-calendar-check" aria-hidden="true"></i> Request this service
                </a>
              )}
            </header>

            {serviceImages.length > 0 && (
              <ListingGallery key={product.id} images={serviceImages} name={product.name} fallbackIcon="fa-toolbox" />
            )}

            <section className="pd-section" aria-labelledby="svc-about-title">
              <h2 id="svc-about-title">About this service</h2>
              <p className="pd-description">{product.description || 'The provider hasn’t added a description yet.'}</p>
            </section>

            {facts.length > 0 && (
              <section className="pd-section" aria-labelledby="svc-facts-title">
                <h2 id="svc-facts-title">Service details</h2>
                <dl className="pd-specs">
                  {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
                </dl>
              </section>
            )}

            <section className="pd-section" aria-labelledby="svc-steps-title">
              <h2 id="svc-steps-title">How booking works</h2>
              <ol className="svc-steps">
                <li><span><strong>Send a request.</strong> Share the date, the location and what you need.</span></li>
                <li><span><strong>The provider replies.</strong> They accept, decline or send a quote. You’ll see it in Messages and My Bookings.</span></li>
                <li><span><strong>Agree the details.</strong> There is no in-app payment for services: agree the price and how to pay directly with the provider.</span></li>
              </ol>
            </section>

            <ListingSellerCard
              title="Provided by"
              name={product.sellerName}
              role={product.sellerRole || 'service-provider'}
              verified={product.verified}
              businessVerified={product.sellerBusinessVerified}
              location={product.location}
            >
              {!isOwner && (
                <button type="button" onClick={handleMessageProvider} className="btn-outline">
                  <i className="fa-regular fa-comments" aria-hidden="true"></i> Message provider
                </button>
              )}
            </ListingSellerCard>
          </div>

          <div className="svc-side">{side}</div>
        </div>
      </div>
    </div>
  );
}
