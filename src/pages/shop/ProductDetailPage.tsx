import { useEffect, useState, type FormEvent } from 'react';
import { ShareDialog } from '../../components/ShareDialog';
import { ReportBrandModal } from '../../components/brands/ReportBrandModal';
import { useDocumentMeta } from '../../lib/documentMeta';
import { buildProductUrl } from '../../lib/share';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useProduct, useProductsSummary, useProductReviews } from '../../hooks/queries/useProducts';
import { useCart } from '../../contexts/CartContext';
import { useAuth } from '../../contexts/AuthContext';
import { isLoggedIn } from '../../lib/auth';
import { showToast } from '../../lib/toastBus';
import { formatDate, formatPrice, starString } from '../../lib/format';
import { formatUnitQuantity, resolveUnitPrice, unitLabel } from '../../lib/units';
import { listingTypeLabel } from '../../lib/listingLabels';
import { CATEGORY_ICONS } from '../../lib/constants';
import { useRequestQuote } from '../../hooks/mutations/useQuoteMutations';
import { ProductCard } from '../../components/ProductCard';
import { Breadcrumb } from '../../components/Breadcrumb';
import { ListingGallery } from '../../components/ListingGallery';
import { ListingSellerCard } from '../../components/ListingSellerCard';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { StateCitySelect } from '../../components/StateCitySelect';
import { prefillFromUser } from '../../lib/locationSelect';
import { locationLine, type LocationSelection } from '../../lib/locations';

const SIZE_OPTIONS = ['Standard', 'Small', 'Medium', 'Large', 'Extra Large'];

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { user } = useAuth();
  const [shareOpen, setShareOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [size, setSize] = useState('Standard');
  const [buyerNotes, setBuyerNotes] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  // Structured delivery state for quotes: a quoted delivery fee only applies to this state.
  const [quoteLocation, setQuoteLocation] = useState<LocationSelection>(() => {
    const p = prefillFromUser(user);
    return { stateId: p.stateId ?? null, stateName: p.stateName ?? null, cityId: p.cityId ?? null, cityName: p.cityName ?? null };
  });

  const { data: product, isLoading: loading, refetch, isFetching } = useProduct(id);
  const { data: reviews = [] } = useProductReviews(id);
  // "You may also like" rail: ProductSummary cards only, cap at 12 so one id-exclusion slice
  // still yields ~6 cards. Avoids pulling 300 full ProductResponse rows for a 6-card rail.
  const { data: categoryProducts = [] } = useProductsSummary({ category: product?.category, limit: 12 });
  const requestQuote = useRequestQuote();

  const related = categoryProducts.filter((item) => item.id !== product?.id).slice(0, 6);

  useEffect(() => {
    if (product?.minOrderQuantity) setQuantity(product.minOrderQuantity);
  }, [product?.minOrderQuantity]);

  const metaImage = product?.images?.[0] || product?.image || undefined;
  useDocumentMeta({
    title: product?.name,
    description: product?.description?.slice(0, 200) || (product ? `${product.name} on AgroBaba.` : undefined),
    image: metaImage,
    url: product ? buildProductUrl(product.id) : undefined,
    type: 'product',
  });

  if (loading && !product) {
    return <ProductDetailSkeleton />;
  }

  if (!product) {
    return (
      <div className="section pd-page">
        <div className="container">
          <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Shop', href: '/shop' }, { label: 'Listing' }]} />
          <EmptyState
            icon="fa-box-open"
            title="This listing isn’t available"
            action={(
              <div className="shop-empty-buttons">
                <button type="button" className="btn-outline" onClick={() => void refetch()} disabled={isFetching}>
                  {isFetching ? 'Trying again…' : 'Try again'}
                </button>
                <Link to="/shop" className="btn-primary">Back to the shop</Link>
              </div>
            )}
          >
            It may have been removed by the seller, or it couldn’t load. Check your connection and try again.
          </EmptyState>
        </div>
      </div>
    );
  }

  if (product.type === 'service') {
    return <Navigate to={`/shop/service/${product.id}`} replace />;
  }

  const oldPrice = product.price != null && product.discount > 0 ? Math.round(product.price / (1 - product.discount / 100)) : null;
  // Display convenience only - the backend independently rejects carting/quoting/ordering your
  // own listing using the authenticated session, so this can't be bypassed client-side.
  const isOwner = Boolean(user && String(user.id) === String(product.sellerId));
  const typeLabel = listingTypeLabel(product);
  const productImages = product.images?.length ? product.images : product.image ? [product.image] : [];
  const unit = product.unit || unitLabel(product.unitType) || '';
  const inStock = product.quantity > 0;
  const minQty = product.minOrderQuantity || 1;
  const step = product.incrementQuantity || 1;
  const maxQty = product.maxOrderQuantity || (inStock ? product.quantity : undefined);
  const unitPrice = resolveUnitPrice(product, quantity);
  const reviewCount = product.reviews || 0;
  const rating = Number(product.rating || 0);
  const quantityHelp = [
    product.minOrderQuantity ? `Minimum order ${formatUnitQuantity(product.minOrderQuantity, product.unitType)}` : '',
    product.incrementQuantity ? `in steps of ${product.incrementQuantity}` : '',
    product.maxOrderQuantity ? `maximum ${formatUnitQuantity(product.maxOrderQuantity, product.unitType)}` : '',
  ].filter(Boolean).join(', ');

  function handleAddToCart(e: FormEvent) {
    e.preventDefault();
    const p = product!;
    if (quantity < 1) {
      showToast('Quantity must be at least 1.', 'error');
      return;
    }
    if (p.minOrderQuantity && quantity < p.minOrderQuantity) {
      showToast(`Minimum order for "${p.name}" is ${formatUnitQuantity(p.minOrderQuantity, p.unitType)}.`, 'error');
      return;
    }
    if (p.maxOrderQuantity && quantity > p.maxOrderQuantity) {
      showToast(`Maximum order for "${p.name}" is ${formatUnitQuantity(p.maxOrderQuantity, p.unitType)}.`, 'error');
      return;
    }
    if (quantity > p.quantity) {
      showToast(`Only ${formatUnitQuantity(p.quantity, p.unitType)} of "${p.name}" available.`, 'error');
      return;
    }
    if (p.incrementQuantity) {
      const effectiveMin = p.minOrderQuantity || 0;
      if ((quantity - effectiveMin) % p.incrementQuantity !== 0) {
        showToast(`Orders for "${p.name}" must be in steps of ${p.incrementQuantity} from the minimum.`, 'error');
        return;
      }
    }
    addToCart(p, quantity, size);
  }

  function handleRequestQuote(e: FormEvent) {
    e.preventDefault();
    if (!isLoggedIn()) {
      showToast('Please login to request a quote.', 'warning');
      navigate('/login');
      return;
    }
    const p = product!;
    if (!quoteLocation.stateId) {
      showToast('Choose the state you want this delivered to.', 'warning');
      return;
    }
    void (async () => {
      const result = await requestQuote.mutateAsync({
        productId: p.id,
        requestedQuantity: quantity || null,
        buyerNotes,
        deliveryLocation: [deliveryLocation.trim(), locationLine(quoteLocation.cityName, quoteLocation.stateName)].filter(Boolean).join(', '),
        deliveryStateId: quoteLocation.stateId,
      });
      if (result) navigate(`/account/quotes/${result.id}`);
    })();
  }

  function handleMessageSeller() {
    if (!isLoggedIn()) {
      showToast('Please login to message the seller.', 'warning');
      navigate('/login');
      return;
    }
    navigate(`/messages/${product!.sellerId}?partnerName=${encodeURIComponent(product!.sellerName)}&productId=${product!.id}&productName=${encodeURIComponent(product!.name)}`);
  }

  const stepQuantity = (direction: 1 | -1) => setQuantity((q) => {
    const next = (Number.isFinite(q) ? q : minQty) + direction * step;
    if (next < minQty) return minQty;
    if (maxQty && next > maxQty) return q;
    return next;
  });

  let action;
  if (isOwner) {
    action = (
      <div className="owner-listing-panel">
        <p>
          <i className="fa-solid fa-circle-info" aria-hidden="true"></i>{' '}
          This is your listing. Buyers see purchase options here; you can manage it instead.
        </p>
        <div className="owner-listing-actions">
          <Link to={`/account/listings/${product.id}/edit`} className="btn-primary">
            <i className="fa-solid fa-pen" aria-hidden="true"></i> Edit listing
          </Link>
          <Link to="/account/my-listings" className="btn-outline">My listings</Link>
        </div>
      </div>
    );
  } else if (product.negotiated) {
    action = (
      <form className="pd-form" onSubmit={handleRequestQuote} aria-labelledby="pd-quote-title">
        <h2 id="pd-quote-title" className="pd-form-title">Request a quote</h2>
        <p className="pd-form-intro">Tell the seller what you need. They reply with a price you can accept or decline.</p>
        <div className="form-group">
          <label htmlFor="pd-quote-qty">Quantity{unit && <span className="label-optional"> per {unit}</span>} <span className="label-optional">(optional)</span></label>
          <input
            id="pd-quote-qty" type="number" min="1" inputMode="numeric" placeholder="e.g. 200"
            value={quantity} onChange={(e) => setQuantity(Number(e.target.value))}
          />
        </div>
        <StateCitySelect
          idPrefix="quote-loc"
          initial={prefillFromUser(user)}
          onChange={setQuoteLocation}
          required
          fieldClassName="form-group"
          stateLabel="Delivery state"
        />
        <div className="form-group">
          <label htmlFor="pd-quote-address">Delivery address <span className="label-optional">(optional)</span></label>
          <input
            id="pd-quote-address" type="text" placeholder="Street, area or landmark" autoComplete="street-address"
            value={deliveryLocation} onChange={(e) => setDeliveryLocation(e.target.value)}
          />
        </div>
        <div className="form-group">
          <label htmlFor="pd-quote-notes">Notes for the seller</label>
          <textarea
            id="pd-quote-notes" rows={3} placeholder="Quantity, timing, grade or anything else the seller should know"
            value={buyerNotes} onChange={(e) => setBuyerNotes(e.target.value)}
          />
        </div>
        <div className="pd-actions">
          <button type="submit" className="btn-primary" disabled={requestQuote.isPending}>
            {requestQuote.isPending ? 'Sending request…' : 'Request quote'}
          </button>
          <Link to="/account/quotes" className="btn-outline">My quote requests</Link>
        </div>
      </form>
    );
  } else {
    action = (
      <form className="pd-form" onSubmit={handleAddToCart} noValidate aria-label="Add to cart">
        <div className="pd-form-row">
          <div className="form-group">
            <label htmlFor="pd-qty">Quantity{unit && <span className="label-optional"> per {unit}</span>}</label>
            <div className="qty-stepper">
              <button type="button" onClick={() => stepQuantity(-1)} disabled={quantity <= minQty} aria-label="Decrease quantity">
                <i className="fa-solid fa-minus" aria-hidden="true"></i>
              </button>
              <input
                id="pd-qty"
                type="number"
                inputMode="numeric"
                value={quantity}
                min={minQty}
                max={maxQty}
                step={step}
                onChange={(e) => setQuantity(Number(e.target.value))}
                aria-describedby={quantityHelp ? 'pd-qty-help' : undefined}
              />
              <button type="button" onClick={() => stepQuantity(1)} disabled={Boolean(maxQty && quantity + step > maxQty)} aria-label="Increase quantity">
                <i className="fa-solid fa-plus" aria-hidden="true"></i>
              </button>
            </div>
            {quantityHelp && <p className="form-help" id="pd-qty-help">{quantityHelp}.</p>}
          </div>
          <div className="form-group">
            <label htmlFor="pd-size">Size / package</label>
            <select id="pd-size" value={size} onChange={(e) => setSize(e.target.value)}>
              {SIZE_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>

        {inStock && quantity > 0 && (
          <p className="pd-total">
            <span>{quantity.toLocaleString()} × {formatPrice(unitPrice)}</span>
            <strong>{formatPrice(unitPrice * quantity)}</strong>
          </p>
        )}

        <div className="pd-actions">
          <button type="submit" className="btn-primary" disabled={!inStock}>
            <i className="fa-solid fa-cart-plus" aria-hidden="true"></i> {inStock ? 'Add to cart' : 'Out of stock'}
          </button>
          <Link to="/cart" className="btn-outline">View cart</Link>
        </div>
        <p className="form-help pd-form-foot">Delivery options and fees are shown at checkout.</p>
      </form>
    );
  }

  return (
    <div className="section pd-page">
      <div className="container">
        <Breadcrumb items={[
          { label: 'Home', href: '/' },
          { label: 'Shop', href: '/shop' },
          ...(product.categoryId ? [{ label: product.category, href: `/shop?categoryId=${encodeURIComponent(product.categoryId)}` }] : []),
          { label: product.name.length > 40 ? product.name.substring(0, 40) + '…' : product.name },
        ]} />

        <div className="pd-layout">
          <div className="pd-media">
            <ListingGallery
              key={product.id}
              images={productImages}
              name={product.name}
              fallbackIcon={CATEGORY_ICONS[product.category] || CATEGORY_ICONS.default}
            />
          </div>

          <div className="pd-buy">
            <p className="pd-kicker">
              <span className="chip chip-pending">{typeLabel}</span>
              {product.category && product.category !== typeLabel && <span className="pd-kicker-cat">{product.category}</span>}
            </p>
            <h1 className="pd-title">{product.name}</h1>

            <p className="pd-meta">
              {reviewCount > 0 ? (
                <span>
                  <span className="pd-stars" aria-hidden="true">{starString(rating)}</span>{' '}
                  <span className="visually-hidden">Rated </span>{rating.toFixed(1)}<span className="visually-hidden"> out of 5</span>
                  {' '}({reviewCount} review{reviewCount !== 1 ? 's' : ''})
                </span>
              ) : (
                <span>No reviews yet</span>
              )}
              {product.sold > 0 && <span>{product.sold.toLocaleString()} sold</span>}
              <span><i className="fa-solid fa-location-dot" aria-hidden="true"></i> {product.location || 'Nigeria'}</span>
            </p>

            <div className="pd-price-block">
              {product.negotiated ? (
                <>
                  <p className="pd-price"><span className="pd-price-value is-quote">Price on request</span></p>
                  <p className="pd-price-note">
                    {product.price != null ? `Guide price from ${formatPrice(product.price)}. ` : ''}
                    The seller agrees the price with you for each order.
                  </p>
                </>
              ) : (
                <p className="pd-price">
                  <span className="pd-price-value">{formatPrice(product.price ?? 0)}</span>
                  {unit && <span className="pd-price-unit">per {unit}</span>}
                  {oldPrice && (
                    <>
                      <del className="pd-price-old"><span className="visually-hidden">Was </span>{formatPrice(oldPrice)}</del>
                      <span className="chip chip-pending">{product.discount}% off</span>
                    </>
                  )}
                </p>
              )}

              {product.priceTiers && product.priceTiers.length > 0 && (
                <table className="pd-tiers">
                  <caption>Bulk prices</caption>
                  <thead>
                    <tr><th scope="col">Quantity</th><th scope="col">Price per {unit || 'unit'}</th></tr>
                  </thead>
                  <tbody>
                    {product.priceTiers[0].minQuantity > 1 && (
                      <tr>
                        <td>1 – {product.priceTiers[0].minQuantity - 1}</td>
                        <td>{formatPrice(product.price ?? 0)}</td>
                      </tr>
                    )}
                    {product.priceTiers.map((tier, i) => {
                      const next = product.priceTiers![i + 1];
                      const current = quantity >= tier.minQuantity && (!next || quantity < next.minQuantity);
                      return (
                        <tr key={i} className={current ? 'is-current' : undefined} aria-current={current ? 'true' : undefined}>
                          <td>{tier.minQuantity.toLocaleString()}{next ? ` – ${(next.minQuantity - 1).toLocaleString()}` : '+'}</td>
                          <td>{formatPrice(tier.pricePerUnit)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            <p className="pd-stock">
              {inStock ? (
                <span className="chip chip-success"><i className="fa-solid fa-circle-check" aria-hidden="true"></i> In stock</span>
              ) : (
                <span className="chip chip-danger">Out of stock</span>
              )}
              {inStock && <span>{product.quantity.toLocaleString()}{unit && !/^units?$/i.test(unit) ? ` ${unit}` : ''} available</span>}
            </p>

            {action}

            <button
              type="button"
              className="btn-outline pd-share-btn"
              onClick={() => setShareOpen(true)}
              aria-haspopup="dialog"
            >
              <i className="fa-solid fa-share-nodes" aria-hidden="true"></i> Share
            </button>

            <button
              type="button"
              className="btn-outline pd-report-btn"
              onClick={() => setReporting(true)}
              aria-haspopup="dialog"
            >
              <i className="fa-solid fa-flag" aria-hidden="true"></i> Report
            </button>

            {reporting && (
              <ReportBrandModal
                targetType="PRODUCT"
                targetId={Number(product.id)}
                targetLabel={product.name}
                onClose={() => setReporting(false)}
              />
            )}

            <ShareDialog
              open={shareOpen}
              onClose={() => setShareOpen(false)}
              product={{
                id: product.id,
                name: product.name,
                price: product.price,
                image: productImages[0] || null,
                description: product.description,
                negotiated: product.negotiated,
              }}
            />

            <ListingSellerCard
              title="Sold by"
              name={product.sellerName}
              role={product.sellerRole}
              verified={product.verified}
              businessVerified={product.sellerBusinessVerified}
              location={product.location}
            >
              {!isOwner && (
                <button type="button" onClick={handleMessageSeller} className="btn-outline">
                  <i className="fa-regular fa-comments" aria-hidden="true"></i> Message seller
                </button>
              )}
            </ListingSellerCard>

            {!isOwner && (
              <section className="pd-trust" aria-labelledby="pd-trust-title">
                <h2 id="pd-trust-title">How buying works</h2>
                <ul>
                  <li><i className="fa-solid fa-lock" aria-hidden="true"></i> Pay securely online.</li>
                  <li><i className="fa-solid fa-hand-holding-dollar" aria-hidden="true"></i> AgroBaba holds your payment until you confirm your order.</li>
                  <li><i className="fa-solid fa-flag" aria-hidden="true"></i> Something wrong? Report a problem from My Orders.</li>
                </ul>
              </section>
            )}
          </div>
        </div>

        <div className="pd-details">
          <section className="pd-section" aria-labelledby="pd-about-title">
            <h2 id="pd-about-title">About this listing</h2>
            <p className="pd-description">{product.description || 'The seller hasn’t added a description yet.'}</p>
          </section>

          <section className="pd-section" aria-labelledby="pd-specs-title">
            <h2 id="pd-specs-title">Details</h2>
            <dl className="pd-specs">
              {([
                ['Category', product.category],
                ['Type', typeLabel],
                ['Size / package', product.size || 'Standard'],
                ['Sold per', unit || '—'],
                ['Minimum order', product.minOrderQuantity ? formatUnitQuantity(product.minOrderQuantity, product.unitType) : 'None'],
                ['Location', product.location || '—'],
                ['Seller', product.sellerName],
                ['Verified seller', product.verified ? 'Yes' : 'Not yet'],
              ] as [string, string][]).map(([k, v]) => (
                <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
              ))}
            </dl>
          </section>

          <section className="pd-section pd-reviews" aria-labelledby="pd-reviews-title">
            <h2 id="pd-reviews-title">Reviews{reviews.length > 0 ? ` (${reviews.length})` : ''}</h2>
            {reviews.length === 0 ? (
              <p className="pd-muted">No reviews yet.</p>
            ) : (
              <ul className="pd-review-list">
                {reviews.map((r) => (
                  <li key={r.id}>
                    <div className="pd-review-head">
                      <span className="pd-review-name">{r.reviewerHandle}</span>
                      <span className="pd-muted">{formatDate(r.createdAt)}</span>
                    </div>
                    <p className="pd-review-stars">
                      <span aria-hidden="true">{starString(r.rating)}</span>
                      <span className="visually-hidden">Rated {r.rating} out of 5</span>
                    </p>
                    {r.comment && <p className="pd-review-text">{r.comment}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {related.length > 0 && (
          <section className="pd-related" aria-labelledby="pd-related-title">
            <div className="pd-related-head">
              <h2 id="pd-related-title">More in {product.category}</h2>
              <Link
                to={product.categoryId ? `/shop?categoryId=${encodeURIComponent(product.categoryId)}` : '/shop'}
                className="btn-link"
              >
                See all
              </Link>
            </div>
            <div className="pd-related-row">
              {related.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function ProductDetailSkeleton() {
  return (
    <div className="section pd-page">
      <div className="container" role="status" aria-live="polite">
        <span className="visually-hidden">Loading listing…</span>
        <div className="pd-layout" aria-hidden="true">
          <div className="pd-media"><div className="lg lg-empty ds-skeleton" /></div>
          <div className="pd-buy">
            <Skeleton width="30%" height={22} radius={999} />
            <Skeleton width="85%" height={30} />
            <Skeleton width="55%" />
            <Skeleton width="45%" height={34} />
            <Skeleton width="100%" height={48} />
            <Skeleton width="100%" height={48} />
          </div>
        </div>
      </div>
    </div>
  );
}
