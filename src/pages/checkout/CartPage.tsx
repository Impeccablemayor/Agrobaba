import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../../contexts/CartContext';
import { formatPrice } from '../../lib/format';
import { groupCartBySeller } from '../../lib/cart';
import { formatUnitQuantity } from '../../lib/units';
import { OptimizedImage } from '../../components/common/OptimizedImage';
import { Breadcrumb } from '../../components/Breadcrumb';
import { EmptyState } from '../../components/ui/EmptyState';
import { RowsSkeleton } from '../../components/ui/Skeleton';
import type { CartItem } from '../../types';

export default function CartPage() {
  const navigate = useNavigate();
  const { cart, total, loading, removeFromCart, updateQuantity, refreshCart } = useCart();
  const sellerGroups = groupCartBySeller(cart);
  const [checkingStock, setCheckingStock] = useState(true);

  // Stock and listing status can change after an item was added (sold out, archived, order rules
  // tightened). Re-read the cart on arrival so each line carries the server's current verdict.
  useEffect(() => {
    let active = true;
    void refreshCart().finally(() => { if (active) setCheckingStock(false); });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per visit
  }, []);

  const issueCount = cart.filter((item) => item.issue).length;
  const itemCount = cart.length;

  return (
    <div className="section co-page">
      <div className="container">
        <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Cart' }]} />

        <header className="co-head">
          <p className="page-eyebrow">Checkout</p>
          <h1>Your cart</h1>
          {itemCount > 0 && (
            <p>
              {itemCount} item{itemCount !== 1 ? 's' : ''}
              {sellerGroups.length > 1 ? ` from ${sellerGroups.length} sellers` : ''}
            </p>
          )}
        </header>

        {cart.length === 0 ? (
          loading ? (
            <RowsSkeleton rows={3} label="Loading your cart…" />
          ) : (
            <EmptyState
              icon="fa-cart-shopping"
              title="Your cart is empty"
              action={(
                <>
                  <Link to="/shop" className="btn-primary">Browse the marketplace</Link>
                  <Link to="/demands/new" className="btn-outline">Post a buyer demand</Link>
                </>
              )}
            >
              Add produce, inputs or equipment from the shop. Can’t find what you need? Post a demand and let sellers come to you.
            </EmptyState>
          )
        ) : (
          <div className="co-layout">
            <div className="co-main">
              {sellerGroups.length > 1 && (
                <p className="co-note">
                  <i className="fa-solid fa-truck" aria-hidden="true"></i>
                  Each seller packs and sends their part separately, so items may arrive at different times.
                </p>
              )}

              {sellerGroups.map((group) => {
                const groupTotal = group.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
                const headingId = `cart-seller-${group.sellerId}`;
                return (
                  <section key={group.sellerId} className="co-seller" aria-labelledby={headingId}>
                    <div className="co-seller-head">
                      <h2 id={headingId}><span className="co-seller-from">From</span> {group.sellerName}</h2>
                      <span className="co-seller-total">{formatPrice(groupTotal)}</span>
                    </div>
                    <ul className="co-lines">
                      {group.items.map((item) => (
                        <CartLine
                          key={item.id}
                          item={item}
                          onRemove={() => void removeFromCart(item.id)}
                          onQuantity={(q) => void updateQuantity(item.id, q)}
                        />
                      ))}
                    </ul>
                  </section>
                );
              })}

              <Link to="/shop" className="btn-link co-continue">
                <i className="fa-solid fa-arrow-left" aria-hidden="true"></i> Continue shopping
              </Link>
            </div>

            <aside className="co-summary" aria-labelledby="cart-summary-title">
              <h2 id="cart-summary-title">Summary</h2>
              <dl className="co-rows">
                <div><dt>Items ({itemCount})</dt><dd>{formatPrice(total)}</dd></div>
                <div><dt>Delivery</dt><dd className="co-muted">Chosen at checkout</dd></div>
                <div className="co-total"><dt>Total so far</dt><dd>{formatPrice(total)}</dd></div>
              </dl>

              {issueCount > 0 && (
                <p role="status" className="co-alert co-alert-danger">
                  <i className="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
                  {issueCount === 1 ? '1 item needs' : `${issueCount} items need`} attention before checkout.
                </p>
              )}
              <button
                type="button"
                onClick={() => navigate('/checkout')}
                disabled={checkingStock || issueCount > 0}
                className="btn-primary co-cta"
              >
                {checkingStock
                  ? <><i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Checking stock…</>
                  : issueCount > 0 ? 'Fix your cart to continue' : 'Continue to checkout'}
              </button>
              <p className="co-small">You’ll choose delivery and pay securely on the next step.</p>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}

function CartLine({ item, onRemove, onQuantity }: { item: CartItem; onRemove: () => void; onQuantity: (q: number) => void }) {
  const min = item.minOrderQuantity || 1;
  const step = item.incrementQuantity || 1;
  const max = Math.min(item.available ?? Number.MAX_SAFE_INTEGER, item.maxOrderQuantity ?? Number.MAX_SAFE_INTEGER);
  const issueId = `cart-issue-${item.id}`;
  const qtyId = `cart-qty-${item.id}`;
  return (
    <li className={`co-line${item.issue ? ' has-issue' : ''}`}>
      <Link to={`/shop/product/${item.productId}`} className="co-line-img" tabIndex={-1} aria-hidden="true">
        {item.image ? (
          <OptimizedImage src={item.image} targetWidth={128} targetHeight={128} crop="fill" alt="" />
        ) : (
          <i className="fa-solid fa-seedling"></i>
        )}
      </Link>
      <div className="co-line-body">
        <div className="co-line-top">
          <div className="co-line-info">
            <Link to={`/shop/product/${item.productId}`} className="co-line-name">{item.name}</Link>
            <p className="co-line-meta">
              {formatPrice(item.price)}{item.unit ? ` per ${item.unit}` : ' each'}
              {item.size && item.size !== 'Standard' ? ` · Size: ${item.size}` : ''}
            </p>
            {item.acceptedQuoteId && (
              <span className="chip chip-success co-chip"><i className="fa-solid fa-handshake" aria-hidden="true"></i> Agreed price from quote</span>
            )}
          </div>
          <p className="co-line-total">{formatPrice(item.price * item.quantity)}</p>
        </div>

        {item.issue && (
          <p id={issueId} role="alert" className="co-alert co-alert-danger">
            <i className="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> {item.issue}
          </p>
        )}

        <div className="co-line-actions">
          {item.acceptedQuoteId ? (
            // A locked quote's quantity is part of the agreed deal, so it is shown read-only.
            <p className="co-line-qty-fixed">Quantity: <strong>{formatUnitQuantity(item.quantity, item.unit)}</strong></p>
          ) : (
            <div className="co-qty">
              <label htmlFor={qtyId} className="visually-hidden">Quantity of {item.name}</label>
              <div className="qty-stepper qty-stepper-sm">
                <button type="button" onClick={() => onQuantity(item.quantity - step)} disabled={item.quantity - step < min} aria-label={`Decrease quantity of ${item.name}`}>
                  <i className="fa-solid fa-minus" aria-hidden="true"></i>
                </button>
                <input
                  id={qtyId}
                  type="number"
                  inputMode="numeric"
                  // Bounded by live stock and the listing's order rules.
                  min={min}
                  max={max}
                  step={step}
                  value={item.quantity}
                  aria-invalid={item.issue ? true : undefined}
                  aria-describedby={item.issue ? issueId : undefined}
                  onChange={(e) => onQuantity(Number(e.target.value))}
                />
                <button type="button" onClick={() => onQuantity(item.quantity + step)} disabled={item.quantity + step > max} aria-label={`Increase quantity of ${item.name}`}>
                  <i className="fa-solid fa-plus" aria-hidden="true"></i>
                </button>
              </div>
              {item.unit && <span className="co-line-unit">{item.unit}</span>}
            </div>
          )}
          <button type="button" className="co-remove" onClick={onRemove} aria-label={`Remove ${item.name} from cart`}>
            <i className="fa-solid fa-trash" aria-hidden="true"></i> Remove
          </button>
        </div>
      </div>
    </li>
  );
}
