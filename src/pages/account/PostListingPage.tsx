import { useState, type FormEvent } from 'react';
import { AccountLayout } from '../../components/account/AccountLayout';
import { EmptyState } from '../../components/ui/EmptyState';
import { RowsSkeleton } from '../../components/ui/Skeleton';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { StateCitySelect } from '../../components/StateCitySelect';
import { useAuth } from '../../contexts/AuthContext';
import { MAX_LISTING_IMAGES } from '../../lib/products';
import { UNIT_TYPES, unitLabel, type UnitType } from '../../lib/units';
import { getAllowedSectionCodesForRole, findCategory, hasChildren } from '../../lib/categories';
import { useCategories } from '../../hooks/queries/useCategories';
import { useProduct, useServiceListing } from '../../hooks/queries/useProducts';
import { useAddProduct, useUpdateProduct } from '../../hooks/mutations/useProductMutations';
import { ServiceListingForm } from './ServiceListingForm';
import { showToast } from '../../lib/toastBus';
import { CategoryPicker } from '../../components/CategoryPicker';
import { ListingImagePicker } from '../../components/ListingImagePicker';
import { prefillFromUser, type LocationPrefill } from '../../lib/locationSelect';
import { locationLine, type LocationSelection } from '../../lib/locations';
import type { Product, ProductType, Role, SafeUser } from '../../types';

interface RoleConfig {
  type: ProductType;
  pageTitle: string;
  editTitle: string;
  subtitle: string;
  breadcrumb: string;
  nameLabel: string;
  namePlaceholder: string;
  priceLabel: string;
  descLabel: string;
  descPlaceholder: string;
  submitLabel: string;
  units: string[];
  showSize: boolean;
}

const CONFIG: Partial<Record<Role, RoleConfig>> = {
  farmer: {
    type: 'produce',
    pageTitle: 'Post a listing',
    editTitle: 'Edit listing',
    subtitle: 'List your crops, livestock, fish or processed farm goods for buyers to find and purchase directly.',
    breadcrumb: 'Post Listing',
    nameLabel: 'Listing name',
    namePlaceholder: 'e.g. Fresh Tomatoes — Grade A, 50kg bag',
    priceLabel: 'Price (₦)',
    descLabel: 'Description',
    descPlaceholder: 'Describe your listing — variety or breed, grade, age/weight, harvest date, delivery options...',
    submitLabel: 'Publish listing',
    units: ['bag', 'kg', 'tonne', 'crate', 'basket', 'bundle', 'piece', 'litre', 'head', 'bird'],
    showSize: true,
  },
  'agro-dealer': {
    type: 'product',
    pageTitle: 'Post a product',
    editTitle: 'Edit product',
    subtitle: 'List your agro inputs, equipment, or supplies for farmers and buyers.',
    breadcrumb: 'Post Product',
    nameLabel: 'Product name',
    namePlaceholder: 'e.g. NPK Fertilizer UREA 50kg — Premium Grade',
    priceLabel: 'Price (₦)',
    descLabel: 'Product description',
    descPlaceholder: 'Describe your product — brand, specifications, usage, certification...',
    submitLabel: 'Publish product',
    units: ['bag', 'bottle', 'litre', 'kg', 'piece', 'unit', 'carton', 'set'],
    showSize: true,
  },
  admin: {
    type: 'product',
    pageTitle: 'Post a listing',
    editTitle: 'Edit listing',
    subtitle: 'Posted under the Agrobaba Official store — your admin account stays private, buyers won’t see it’s you.',
    breadcrumb: 'Post Listing',
    nameLabel: 'Listing name',
    namePlaceholder: 'e.g. NPK Fertilizer UREA 50kg — Premium Grade',
    priceLabel: 'Price (₦)',
    descLabel: 'Description',
    descPlaceholder: 'Describe the listing — variety, specifications, usage, delivery options...',
    submitLabel: 'Publish listing',
    units: ['bag', 'bottle', 'litre', 'kg', 'piece', 'unit', 'carton', 'set', 'tonne', 'crate', 'basket', 'bundle', 'session', 'hour', 'day', 'acre', 'visit', 'project'],
    showSize: true,
  },
};

/** Saved product locations are "City, State" (see locationLine); split them back into a
 *  name-based prefill - StateCitySelect matches names to its catalogue. */
function prefillFromLocationText(text: string | null | undefined, fallback: LocationPrefill): LocationPrefill {
  const parts = (text || '').split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return fallback;
  return { stateId: null, stateName: parts[1], cityId: null, cityName: parts[0] };
}

export interface ListingEditTarget {
  product: Product;
}

/** /account/post-listing (create) and /account/listings/:id/edit (edit). Products use ListingForm;
 *  services use the dedicated ServiceListingForm (they publish through /api/services). */
export default function PostListingPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const editing = Boolean(id);
  const { data: product, isLoading: productLoading } = useProduct(id);
  const isServiceEdit = product?.type === 'service';
  const { data: service, isLoading: serviceLoading } = useServiceListing(id, editing && isServiceEdit);

  if (!user) return null;
  if (!editing) return user.role === 'service-provider' ? <ServiceListingForm user={user} /> : <ListingForm user={user} />;

  if (productLoading || (isServiceEdit && serviceLoading)) {
    return (
      <AccountLayout title="Edit listing" crumbs={[{ label: 'My listings', href: '/account/my-listings' }]} width="narrow">
        <RowsSkeleton rows={4} label="Loading your listing…" />
      </AccountLayout>
    );
  }
  const canEdit = product && (String(product.sellerId) === String(user.id) || user.role === 'admin');
  if (!product || !canEdit || (isServiceEdit && !service)) {
    return (
      <AccountLayout title="Edit listing" crumbs={[{ label: 'My listings', href: '/account/my-listings' }]} width="narrow">
        <EmptyState
          icon={!product ? 'fa-box-open' : 'fa-lock'}
          title={!product ? 'Listing not found' : 'You can only edit your own listings'}
          action={<Link to="/account/my-listings" className="btn-primary">Back to my listings</Link>}
        />
      </AccountLayout>
    );
  }
  if (isServiceEdit) return <ServiceListingForm user={user} existing={service} />;
  return <ListingForm user={user} edit={{ product }} />;
}

function ListingForm({ user, edit }: { user: SafeUser; edit?: ListingEditTarget }) {
  const navigate = useNavigate();
  const { data: categories = [] } = useCategories();
  const addProductMutation = useAddProduct();
  const updateProductMutation = useUpdateProduct();

  const existing = edit?.product;
  // An admin editing someone's listing must use the listing's flow, not the admin config.
  const roleForForm: Role = existing
    ? (existing.type === 'produce' ? 'farmer' : user.role)
    : user.role;

  const initialLocation: LocationPrefill = existing
      ? prefillFromLocationText(existing.location, prefillFromUser(user))
      : prefillFromUser(user);

  const [name, setName] = useState(existing?.name ?? '');
  const [categoryId, setCategoryId] = useState<string | null>(existing?.categoryId != null ? String(existing.categoryId) : null);
  const [price, setPrice] = useState(existing?.price != null ? String(existing.price) : '');
  const [quantity, setQuantity] = useState(existing ? String(existing.quantity ?? 1) : '1');
  const [unit, setUnit] = useState(existing?.unit ?? '');
  const [unitType, setUnitType] = useState('');
  const [minOrderQuantity, setMinOrderQuantity] = useState('');
  const [maxOrderQuantity, setMaxOrderQuantity] = useState('');
  const [incrementQuantity, setIncrementQuantity] = useState('');
  const [priceTiers, setPriceTiers] = useState<{ minQuantity: string; pricePerUnit: string }[]>([]);
  const [negotiated, setNegotiated] = useState(existing?.negotiated ?? false);
  const [size, setSize] = useState(existing?.size || 'Standard');
  const [location, setLocation] = useState<LocationSelection>({
    stateId: initialLocation.stateId ?? null,
    stateName: initialLocation.stateName ?? null,
    cityId: initialLocation.cityId ?? null,
    cityName: initialLocation.cityName ?? null,
  });
  const [discount, setDiscount] = useState(existing ? String(existing.discount ?? 0) : '0');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [images, setImages] = useState<string[]>(() => {
    if (existing) return (existing.images?.length ? existing.images : existing.image ? [existing.image] : []).slice(0, MAX_LISTING_IMAGES);
    return [];
  });
  const [submitting, setSubmitting] = useState(false);

  if (!CONFIG[roleForForm]) {
    return (
      <AccountLayout title="Post a listing" width="narrow">
        <EmptyState
          icon="fa-clipboard-list"
          title="Buyers post demands, not listings"
          action={(
            <>
              <Link to="/demands/new" className="btn-primary">Post a demand</Link>
              <Link to="/shop" className="btn-outline">Browse the marketplace</Link>
            </>
          )}
        >
          Tell sellers what you need and they’ll respond with their listings.
        </EmptyState>
      </AccountLayout>
    );
  }

  const c = CONFIG[roleForForm]!;
  const isEdit = Boolean(existing);
  // Category and negotiated-vs-fixed pricing are locked after publishing (the backend edit
  // contract excludes them to protect quotes, carts and checkout).
  const categoryLocked = isEdit;
  const effectiveUnit = unit || c.units[0];
  const unitOptions = c.units.includes(effectiveUnit) ? c.units : [effectiveUnit, ...c.units];
  const allowedSections = getAllowedSectionCodesForRole(roleForForm);
  const existingCategoryName = existing?.category;

  function addPriceTierRow() {
    setPriceTiers((rows) => [...rows, { minQuantity: '', pricePerUnit: '' }]);
  }

  function updatePriceTierRow(index: number, field: 'minQuantity' | 'pricePerUnit', value: string) {
    setPriceTiers((rows) => rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  }

  function removePriceTierRow(index: number) {
    setPriceTiers((rows) => rows.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (!categoryLocked) {
      if (!categoryId) {
        showToast('Please select a category.', 'error');
        return;
      }
      const selected = findCategory(categories, categoryId);
      if (!selected || hasChildren(categories, categoryId)) {
        showToast('Please pick a specific subcategory, not a broader category.', 'error');
        return;
      }
    }
    if (!negotiated && !price) {
      showToast('Please set a price, or mark this listing as negotiated.', 'error');
      return;
    }
    if (!location.cityName || !location.stateName) {
      showToast('Please select your state and city.', 'error');
      return;
    }
    const locationText = locationLine(location.cityName, location.stateName);
    setSubmitting(true);

    let ok = false;
    if (isEdit) {
      ok = Boolean(await updateProductMutation.mutateAsync({
        id: existing!.id,
        data: {
          name: name.trim(),
          description,
          price: existing!.negotiated ? (price ? Number(price) : null) : Number(price),
          quantity: Number(quantity) || 1,
          unit: effectiveUnit,
          location: locationText,
          size: c.showSize ? size : 'Standard',
          discount: Number(discount) || 0,
          images,
        },
      }));
    } else {
      const selected = findCategory(categories, categoryId!)!;
      ok = Boolean(await addProductMutation.mutateAsync({
        name, categoryId, listingKind: selected.allowedListingKinds[0], price: price || undefined, quantity, unit: effectiveUnit,
        size: c.showSize ? size : 'Standard', location: locationText, discount, description,
        type: c.type, images,
        unitType: unitType || null,
        minOrderQuantity: minOrderQuantity || null,
        maxOrderQuantity: maxOrderQuantity || null,
        incrementQuantity: incrementQuantity || null,
        priceTiers: negotiated ? [] : priceTiers.filter((t) => t.minQuantity && t.pricePerUnit),
        negotiated,
      }));
    }
    if (ok) {
      navigate('/account/my-listings');
      return;
    }
    setSubmitting(false);
  }

  return (
    <AccountLayout
      title={isEdit ? c.editTitle : c.pageTitle}
      description={isEdit ? `Update the details buyers see for “${existing!.name}”.` : c.subtitle}
      crumbs={isEdit ? [{ label: 'My listings', href: '/account/my-listings' }] : undefined}
      width="narrow"
    >
      <form onSubmit={handleSubmit} className="acct-form listing-form">
        <h2>Photos and name</h2>
        <p>Clear photos of the real item help buyers decide.</p>
        <ListingImagePicker images={images} onChange={setImages} max={MAX_LISTING_IMAGES} label="Listing photos" />

        <div className="form-group">
          <label htmlFor="pl-name">{c.nameLabel}</label>
          <input id="pl-name" type="text" placeholder={c.namePlaceholder} required maxLength={200} value={name} onChange={(e) => setName(e.target.value)} />
        </div>

        {categoryLocked ? (
          <div className="form-group">
            <label htmlFor="pl-category">Category</label>
            <input id="pl-category" type="text" value={existingCategoryName || '—'} disabled aria-describedby="pl-category-help" />
            <p className="form-help" id="pl-category-help">The category can’t be changed after publishing. To list under another category, post a new listing.</p>
          </div>
        ) : (
          <CategoryPicker allowedSections={allowedSections} value={categoryId} onChange={setCategoryId} />
        )}

        <hr className="acct-divider" />
        <h2>Price and stock</h2>
        <p>Buyers see the price per unit.</p>

        {!isEdit && (
          <label className="acct-check listing-negotiated" htmlFor="negotiated-check">
            <input type="checkbox" id="negotiated-check" checked={negotiated} onChange={(e) => setNegotiated(e.target.checked)} />
            <span>
              <strong>Price on request</strong>
              <span className="form-help">No fixed price: buyers ask you for a quote instead of buying directly.</span>
            </span>
          </label>
        )}
        {isEdit && negotiated && (
          <p className="form-help">Price on request: buyers ask you for a quote. This can’t be switched to a fixed price after publishing.</p>
        )}

        <div className="acct-grid-2">
          <div className="form-group">
            <label htmlFor="pl-price">
              {c.priceLabel}{negotiated && <span className="label-optional"> (optional guide price)</span>}
            </label>
            <input
              id="pl-price" type="number" inputMode="decimal" min="0" placeholder={negotiated ? '' : 'e.g. 8500'}
              required={!negotiated} value={price} onChange={(e) => setPrice(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label htmlFor="pl-unit">Sold per</label>
            <select id="pl-unit" value={effectiveUnit} onChange={(e) => setUnit(e.target.value)}>
              {unitOptions.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>
        </div>
        <div className="acct-grid-2">
          <div className="form-group">
            <label htmlFor="pl-qty">Quantity available</label>
            <input id="pl-qty" type="number" inputMode="numeric" min="1" placeholder="e.g. 100" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          </div>
          {c.showSize && (
            <div className="form-group">
              <label htmlFor="pl-size">Size or package</label>
              <input id="pl-size" type="text" placeholder="e.g. 50kg bag" maxLength={80} value={size} onChange={(e) => setSize(e.target.value)} />
            </div>
          )}
        </div>
        {!isEdit && (
          <div className="form-group">
            <label htmlFor="pl-min">Minimum order <span className="label-optional">(optional)</span></label>
            <input id="pl-min" type="number" inputMode="numeric" min="1" placeholder="e.g. 10" value={minOrderQuantity} onChange={(e) => setMinOrderQuantity(e.target.value)} aria-describedby="pl-min-help" />
            <p className="form-help" id="pl-min-help">The least a buyer can order. Leave blank if there is no minimum.</p>
          </div>
        )}
        <div className="form-group">
          <label htmlFor="pl-discount">Discount (%) <span className="label-optional">(optional)</span></label>
          <input id="pl-discount" type="number" inputMode="numeric" min="0" max="90" value={discount} onChange={(e) => setDiscount(e.target.value)} aria-describedby="pl-discount-help" />
          <p className="form-help" id="pl-discount-help">Leave at 0 for no discount. Discounted items appear in Flash Deals.</p>
        </div>

        {!isEdit && (
          <details className="listing-more">
            <summary>More bulk order rules <span className="label-optional">(optional)</span></summary>
            <p className="form-help">For bulk listings that need a unit type, order steps, or a maximum order. Leave blank for a simple listing.</p>
            <div className="acct-grid-2">
              <div className="form-group">
                <label htmlFor="pl-unittype">Unit type</label>
                <select id="pl-unittype" value={unitType} onChange={(e) => setUnitType(e.target.value)}>
                  <option value="">None</option>
                  {UNIT_TYPES.map((u: UnitType) => <option key={u} value={u}>{unitLabel(u)}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="pl-step">Order in steps of</label>
                <input id="pl-step" type="number" inputMode="numeric" min="1" value={incrementQuantity} onChange={(e) => setIncrementQuantity(e.target.value)} />
              </div>
              <div className="form-group">
                <label htmlFor="pl-max">Maximum order</label>
                <input id="pl-max" type="number" inputMode="numeric" min="1" value={maxOrderQuantity} onChange={(e) => setMaxOrderQuantity(e.target.value)} />
              </div>
            </div>
          </details>
        )}

        {!isEdit && !negotiated && (
          <details className="listing-more" open={priceTiers.length > 0}>
            <summary>Bulk prices <span className="label-optional">(optional)</span></summary>
            <p className="form-help">A lower price per unit for bigger orders. Each tier must be cheaper than the base price and the tier before it.</p>
            {priceTiers.map((tier, i) => (
              <fieldset className="listing-tier" key={i}>
                <legend className="visually-hidden">Bulk price {i + 1}</legend>
                <div className="form-group">
                  <label htmlFor={`pl-tier-q-${i}`}>From quantity</label>
                  <input id={`pl-tier-q-${i}`} type="number" inputMode="numeric" min="1" value={tier.minQuantity} onChange={(e) => updatePriceTierRow(i, 'minQuantity', e.target.value)} />
                </div>
                <div className="form-group">
                  <label htmlFor={`pl-tier-p-${i}`}>Price per unit (₦)</label>
                  <input id={`pl-tier-p-${i}`} type="number" inputMode="decimal" min="0" step="0.01" value={tier.pricePerUnit} onChange={(e) => updatePriceTierRow(i, 'pricePerUnit', e.target.value)} />
                </div>
                <button type="button" className="btn-outline btn-sm acct-btn-danger listing-tier-remove" onClick={() => removePriceTierRow(i)}>
                  Remove<span className="visually-hidden"> bulk price {i + 1}</span>
                </button>
              </fieldset>
            ))}
            <button type="button" className="btn-outline btn-sm" onClick={addPriceTierRow}>
              <i className="fa-solid fa-plus" aria-hidden="true"></i> Add a bulk price
            </button>
          </details>
        )}

        <hr className="acct-divider" />
        <h2>Location and description</h2>
        <p>Where the item is, and what buyers should know.</p>
        <div className="acct-grid-2">
          <StateCitySelect
            idPrefix="post-listing"
            fieldClassName="form-group"
            initial={initialLocation}
            required
            cityLabel="City"
            onChange={setLocation}
          />
        </div>
        <div className="form-group">
          <label htmlFor="pl-desc">{c.descLabel}</label>
          <textarea id="pl-desc" rows={5} placeholder={c.descPlaceholder} required maxLength={5000} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>

        <div className="acct-form-actions">
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting
              ? <><i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> {isEdit ? 'Saving…' : 'Publishing…'}</>
              : (isEdit ? 'Save changes' : c.submitLabel)}
          </button>
          <Link to={isEdit ? '/account/my-listings' : '/account'} className="btn-outline">Cancel</Link>
        </div>
      </form>

      {!isEdit && (
        <section className="ds-notice is-info listing-tips" aria-labelledby="listing-tips-title">
          <i className="fa-solid fa-lightbulb ds-notice-icon" aria-hidden="true"></i>
          <div className="ds-notice-body">
            <h2 className="ds-notice-title" id="listing-tips-title">Tips for a good listing</h2>
            <ul>
              <li>Add up to {MAX_LISTING_IMAGES} clear, well-lit photos of the actual item, from different angles.</li>
              <li>Pick the most specific category so buyers find you in search and filters.</li>
              <li>Write an honest, detailed description.</li>
              <li>Check similar listings in the shop before setting your price.</li>
              <li>Reply to messages quickly to close more deals.</li>
            </ul>
          </div>
        </section>
      )}
    </AccountLayout>
  );
}
