import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useCategories } from '../../hooks/queries/useCategories';
import { useStates } from '../../hooks/queries/useLocations';
import { useProductsPage } from '../../hooks/queries/useProducts';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { ProductCard } from '../../components/ProductCard';
import { ProductRequestForm } from '../../components/ProductRequestForm';
import { SearchSuggest } from '../../components/SearchSuggest';
import { CategorySidebar } from '../../components/CategorySidebar';
import { Breadcrumb } from '../../components/Breadcrumb';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Pagination } from '../../components/ui/Pagination';
import { CardGridSkeleton } from '../../components/ui/Skeleton';
import { getChildren, getSections } from '../../lib/categories';
import { formatPrice } from '../../lib/format';
import { getSearchSuggestions, type SuggestGroup, type Suggestion } from '../../lib/search';
import {
  DEFAULT_MARKETPLACE_FILTERS, hasActiveMarketplaceFilters, type MarketplaceFilters,
} from '../../lib/marketplaceFilters';
import type { Category } from '../../types';

function priceOrNull(value: string): number | null {
  if (value.trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

const PAGE_SIZE = 24;

const SORT_OPTIONS: [string, string][] = [
  ['newest', 'Newest first'],
  ['price-low', 'Price: low to high'],
  ['price-high', 'Price: high to low'],
  ['rating', 'Highest rated'],
  ['popular', 'Most popular'],
];

const LISTING_TYPE_LABELS: Record<MarketplaceFilters['listingType'], string> = {
  all: 'Products and services', product: 'Products only', service: 'Services only',
};
const SELLER_ROLE_LABELS: Record<MarketplaceFilters['sellerRole'], string> = {
  all: 'All sellers', farmer: 'Farmers', 'agro-dealer': 'Agro-dealers', 'service-provider': 'Service providers',
};

/** One removable refinement shown above the results ("Oyo ×"). */
interface ActiveChip { key: string; label: string; onRemove: () => void }

export default function ShopPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlSearch = searchParams.get('search') || '';
  const urlCategoryId = searchParams.get('categoryId') || 'all';
  const isDesktop = useMediaQuery('(min-width: 1024px)');

  const [sectionId, setSectionId] = useState('all');
  const [categoryId, setCategoryId] = useState('all');
  const [inputValue, setInputValue] = useState(urlSearch);
  const [submittedQuery, setSubmittedQuery] = useState(urlSearch);
  const [sort, setSort] = useState('newest');
  const [noResultsHints, setNoResultsHints] = useState<SuggestGroup[]>([]);
  const [requestOpen, setRequestOpen] = useState(false);
  const [filters, setFilters] = useState<MarketplaceFilters>(DEFAULT_MARKETPLACE_FILTERS);
  const [minPriceInput, setMinPriceInput] = useState('');
  const [maxPriceInput, setMaxPriceInput] = useState('');
  const [page, setPage] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const { data: states = [] } = useStates();
  const updateFilter = <K extends keyof MarketplaceFilters>(key: K, value: MarketplaceFilters[K]) =>
    setFilters((prev) => ({ ...prev, [key]: value }));

  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const { data: categories = [] } = useCategories();

  useEffect(() => {
    if (urlCategoryId === 'all') {
      setSectionId('all');
      setCategoryId('all');
      return;
    }

    const selected = categories.find((category) => category.id === urlCategoryId);
    if (!selected) return;

    const parent = selected.level === 1
      ? selected
      : categories.find((category) => category.id === selected.parentId);
    const section = parent?.level === 1
      ? parent
      : categories.find((category) => category.id === parent?.parentId);

    setSectionId(section?.id || 'all');
    setCategoryId(selected.level === 1 ? 'all' : selected.id);
  }, [categories, urlCategoryId]);

  useEffect(() => {
    if (urlSearch !== submittedQuery) {
      setInputValue(urlSearch);
      setSubmittedQuery(urlSearch);
    }
  }, [urlSearch, submittedQuery]);

  // The phone filter sheet has no place on a desktop layout (filters sit in the sidebar there).
  useEffect(() => {
    if (isDesktop) setSheetOpen(false);
  }, [isDesktop]);

  const activeCategoryId = categoryId !== 'all' ? categoryId : (sectionId !== 'all' ? sectionId : undefined);

  const effectiveFilters = useMemo<MarketplaceFilters>(() => ({
    ...filters, minPrice: priceOrNull(minPriceInput), maxPrice: priceOrNull(maxPriceInput),
  }), [filters, minPriceInput, maxPriceInput]);
  const deferredFilters = useDeferredValue(effectiveFilters);
  const filtersActive = hasActiveMarketplaceFilters(effectiveFilters);

  // Reset to page 0 whenever query, category, sort, or refinements change.
  useEffect(() => {
    setPage(0);
    setRequestOpen(false);
  }, [activeCategoryId, submittedQuery, sort, deferredFilters]);

  const {
    data: productPage,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useProductsPage({
    page,
    size: PAGE_SIZE,
    type: deferredFilters.listingType,
    categoryId: activeCategoryId,
    search: submittedQuery,
    minPrice: deferredFilters.minPrice,
    maxPrice: deferredFilters.maxPrice,
    sellerRole: deferredFilters.sellerRole,
    state: deferredFilters.state,
    verifiedOnly: deferredFilters.verifiedOnly,
    sort,
  });

  const pagedProducts = productPage?.content ?? [];
  const totalPages = productPage?.totalPages ?? 1;
  const resultCount = productPage?.totalElements ?? 0;

  useEffect(() => {
    if (!isLoading && !isError && resultCount === 0 && submittedQuery.trim()) {
      void getSearchSuggestions(submittedQuery.trim(), 'products').then((hints) => {
        setNoResultsHints(hints.filter((g) => g.type === 'category' || g.type === 'popular'));
      });
    } else {
      setNoResultsHints([]);
    }
  }, [isLoading, isError, resultCount, submittedQuery]);

  function handleSelectSection(id: string) {
    setSectionId(id);
    setCategoryId('all');
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (id === 'all') next.delete('categoryId'); else next.set('categoryId', id);
      return next;
    });
  }

  function handleSelectCategory(newSectionId: string, newCategoryId: string) {
    setSectionId(newSectionId);
    setCategoryId(newCategoryId);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('categoryId', newCategoryId);
      return next;
    });
  }

  function handleSearch(value: string) {
    setInputValue(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => submitSearch(value), 300);
  }

  function submitSearch(value: string) {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setInputValue(value);
    setSubmittedQuery(value);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set('search', value); else next.delete('search');
      return next;
    }, { replace: true });
  }

  function goToProduct(item: Suggestion) {
    navigate(`/shop/product/${item.value}`);
  }

  // "Unfiltered + empty" means the backend returned nothing at all (likely asleep), which shows
  // the retry state; an empty result caused only by refinements shows "no listings found".
  const isUnfilteredView = !submittedQuery.trim() && categoryId === 'all' && sectionId === 'all' && !filtersActive;

  function clearRefinements() {
    setFilters(DEFAULT_MARKETPLACE_FILTERS);
    setMinPriceInput('');
    setMaxPriceInput('');
  }

  function resetFilters() {
    clearRefinements();
    setSectionId('all');
    setCategoryId('all');
    setInputValue('');
    setSubmittedQuery('');
    setSort('newest');
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('categoryId');
      next.delete('search');
      return next;
    });
  }

  const sections = useMemo(() => getSections(categories), [categories]);
  const section = useMemo(
    () => (sectionId !== 'all' ? categories.find((c) => c.id === sectionId) : undefined),
    [categories, sectionId],
  );
  const subcategory = useMemo(
    () => (categoryId !== 'all' ? categories.find((c) => c.id === categoryId) : undefined),
    [categories, categoryId],
  );
  const sectionChildren = useMemo(
    () => (section ? getChildren(categories, section.id) : []),
    [categories, section],
  );

  // Removable chips for everything that narrows the results (search is shown in the search box).
  const chips: ActiveChip[] = [];
  if (section) chips.push({ key: 'section', label: section.name, onRemove: () => handleSelectSection('all') });
  if (subcategory) chips.push({ key: 'category', label: subcategory.name, onRemove: () => handleSelectSection(sectionId) });
  if (filters.listingType !== 'all') chips.push({ key: 'type', label: LISTING_TYPE_LABELS[filters.listingType], onRemove: () => updateFilter('listingType', 'all') });
  if (filters.sellerRole !== 'all') chips.push({ key: 'role', label: SELLER_ROLE_LABELS[filters.sellerRole], onRemove: () => updateFilter('sellerRole', 'all') });
  if (filters.state) chips.push({ key: 'state', label: filters.state, onRemove: () => updateFilter('state', '') });
  if (effectiveFilters.minPrice != null) chips.push({ key: 'min', label: `From ${formatPrice(effectiveFilters.minPrice)}`, onRemove: () => setMinPriceInput('') });
  if (effectiveFilters.maxPrice != null) chips.push({ key: 'max', label: `Up to ${formatPrice(effectiveFilters.maxPrice)}`, onRemove: () => setMaxPriceInput('') });
  if (filters.verifiedOnly) chips.push({ key: 'verified', label: 'Verified sellers', onRemove: () => updateFilter('verifiedOnly', false) });

  const countText = isLoading
    ? 'Loading listings…'
    : isFetching
      ? 'Updating listings…'
      : `${resultCount} listing${resultCount !== 1 ? 's' : ''}${submittedQuery.trim() ? ` for “${submittedQuery.trim()}”` : ''}`;

  const filterFields = (idPrefix: string, withCategory: boolean) => (
    <FilterFields
      idPrefix={idPrefix}
      filters={filters}
      updateFilter={updateFilter}
      states={states}
      minPriceInput={minPriceInput}
      maxPriceInput={maxPriceInput}
      onMinPrice={setMinPriceInput}
      onMaxPrice={setMaxPriceInput}
      category={withCategory ? (
        <CategoryFields
          idPrefix={idPrefix}
          sections={sections}
          sectionId={sectionId}
          categoryId={categoryId}
          sectionChildren={sectionChildren}
          onSelectSection={handleSelectSection}
          onSelectCategory={handleSelectCategory}
        />
      ) : null}
    />
  );

  let results: ReactNode;
  if (isLoading) {
    results = <CardGridSkeleton count={6} label="Loading listings…" />;
  } else if (isError || (resultCount === 0 && isUnfilteredView)) {
    results = (
      <ErrorState
        title="Listings couldn’t load"
        message="The server may still be waking up, which can take up to a minute. Check your connection and try again."
        onRetry={() => void refetch()}
      />
    );
  } else if (resultCount === 0) {
    const hints = noResultsHints.flatMap((g) => g.items).slice(0, 6);
    const trimmedSearch = submittedQuery.trim();
    results = (
      <EmptyState
        icon="fa-magnifying-glass"
        title={trimmedSearch ? `No products found for “${trimmedSearch}”` : 'No listings match these filters'}
        action={(
          <div className="shop-empty-actions">
            {hints.length > 0 && (
              <div className="shop-hints" role="group" aria-label="Suggested searches">
                {hints.map((item) => (
                  <button key={item.value} type="button" className="shop-hint" onClick={() => submitSearch(item.label)}>
                    <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i> {item.label}
                  </button>
                ))}
              </div>
            )}
            <div className="shop-empty-buttons">
              <button
                type="button"
                onClick={() => setRequestOpen((open) => !open)}
                className="btn-primary"
              >
                <i className="fa-solid fa-plus" aria-hidden="true"></i> {requestOpen ? 'Hide request form' : 'Request this product'}
              </button>
              <button type="button" onClick={resetFilters} className="btn-outline">Clear search and filters</button>
              <Link to="/demands/new" className="btn-secondary">Post a buyer demand</Link>
            </div>
            {requestOpen && (
              <ProductRequestForm
                initialQuery={trimmedSearch}
                onCancel={() => setRequestOpen(false)}
              />
            )}
          </div>
        )}
      >
        {trimmedSearch
          ? 'Can’t find what you’re looking for? Request this product and our team will help source it.'
          : 'Try another spelling or a wider category. Still can’t find it? Request the product or post a buyer demand.'}
      </EmptyState>
    );
  } else {
    results = (
      <>
        <div className="shop-grid">
          {pagedProducts.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
        <Pagination
          page={productPage?.number ?? page}
          totalPages={totalPages}
          totalItems={resultCount}
          itemLabel="listings"
          onChange={(nextPage) => {
            setPage(nextPage);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      </>
    );
  }

  return (
    <div className="section shop-page">
      <div className="container">
        <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Shop' }]} />

        <header className="shop-head">
          <p className="page-eyebrow">The marketplace</p>
          <h1>{subcategory?.name || section?.name || 'Shop agricultural products'}</h1>
          <p>Listings from farmers, agro-dealers and service providers across Nigeria.</p>
        </header>

        <div className="shop-layout-v2">
          {isDesktop && (
            <aside className="shop-aside" aria-label="Categories and filters">
              <CategorySidebar
                categories={categories}
                sectionId={sectionId}
                categoryId={categoryId}
                onSelectSection={handleSelectSection}
                onSelectCategory={handleSelectCategory}
              />
              <section className="shop-aside-filters" aria-labelledby="shop-filters-title">
                <div className="shop-aside-head">
                  <h2 id="shop-filters-title">Filters</h2>
                  {filtersActive && (
                    <button type="button" className="btn-link" onClick={clearRefinements}>Clear</button>
                  )}
                </div>
                {filterFields('shop-f', false)}
              </section>
            </aside>
          )}

          <div className="shop-main">
            <div className="shop-search" role="search">
              <SearchSuggest
                value={inputValue}
                onChange={handleSearch}
                onSubmit={submitSearch}
                onSelectResult={goToProduct}
                scope="products"
                ariaLabel="Search listings"
                placeholder="Search crops, inputs, services…"
              />
              {isFetching && !isLoading && (
                <span className="shop-search-busy" aria-hidden="true"><i className="fa-solid fa-spinner fa-spin"></i></span>
              )}
            </div>

            {!isDesktop && sectionChildren.length > 0 && section && (
              <div className="shop-subcats" role="group" aria-label={`Narrow ${section.name}`}>
                <button
                  type="button"
                  className={`shop-subcat${categoryId === 'all' ? ' is-active' : ''}`}
                  aria-pressed={categoryId === 'all'}
                  onClick={() => handleSelectSection(section.id)}
                >
                  All {section.name}
                </button>
                {sectionChildren.map((child) => (
                  <button
                    key={child.id}
                    type="button"
                    className={`shop-subcat${categoryId === child.id ? ' is-active' : ''}`}
                    aria-pressed={categoryId === child.id}
                    onClick={() => handleSelectCategory(section.id, child.id)}
                  >
                    {child.name}
                  </button>
                ))}
              </div>
            )}

            <div className="shop-toolbar">
              <p className="shop-count" aria-live="polite">{countText}</p>
              <div className="shop-toolbar-actions">
                {!isDesktop && (
                  <button
                    ref={filterButtonRef}
                    type="button"
                    className={`btn-outline btn-sm shop-filter-btn${chips.length ? ' is-active' : ''}`}
                    aria-haspopup="dialog"
                    aria-expanded={sheetOpen}
                    onClick={() => setSheetOpen(true)}
                  >
                    <i className="fa-solid fa-sliders" aria-hidden="true"></i> Filters
                    {chips.length > 0 && <span className="shop-filter-count" aria-label={`${chips.length} active`}>{chips.length}</span>}
                  </button>
                )}
                <div className="shop-sort">
                  <label htmlFor="shop-sort">Sort</label>
                  <select id="shop-sort" value={sort} onChange={(e) => setSort(e.target.value)}>
                    {SORT_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </div>
              </div>
            </div>

            {chips.length > 0 && (
              <ul className="shop-active" aria-label="Active filters">
                {chips.map((chip) => (
                  <li key={chip.key}>
                    <button type="button" className="shop-active-chip" onClick={chip.onRemove} aria-label={`Remove filter: ${chip.label}`}>
                      {chip.label} <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                    </button>
                  </li>
                ))}
                {chips.length > 1 && (
                  <li><button type="button" className="btn-link shop-clear-all" onClick={resetFilters}>Clear all</button></li>
                )}
              </ul>
            )}

            {results}
          </div>
        </div>
      </div>

      {sheetOpen && !isDesktop && (
        <FilterSheet
          resultCount={resultCount}
          loading={isLoading || isFetching}
          onClose={() => setSheetOpen(false)}
          onClear={resetFilters}
          returnFocusRef={filterButtonRef}
        >
          {filterFields('shop-sheet', true)}
        </FilterSheet>
      )}
    </div>
  );
}

function CategoryFields({
  idPrefix, sections, sectionId, categoryId, sectionChildren, onSelectSection, onSelectCategory,
}: {
  idPrefix: string;
  sections: Category[];
  sectionId: string;
  categoryId: string;
  sectionChildren: Category[];
  onSelectSection: (id: string) => void;
  onSelectCategory: (sectionId: string, categoryId: string) => void;
}) {
  return (
    <>
      <div className="form-group">
        <label htmlFor={`${idPrefix}-section`}>Category</label>
        <select id={`${idPrefix}-section`} value={sectionId} onChange={(e) => onSelectSection(e.target.value)}>
          <option value="all">All categories</option>
          {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      {sectionId !== 'all' && sectionChildren.length > 0 && (
        <div className="form-group">
          <label htmlFor={`${idPrefix}-category`}>Type</label>
          <select
            id={`${idPrefix}-category`}
            value={categoryId}
            onChange={(e) => (e.target.value === 'all' ? onSelectSection(sectionId) : onSelectCategory(sectionId, e.target.value))}
          >
            <option value="all">All types</option>
            {sectionChildren.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      )}
    </>
  );
}

function FilterFields({
  idPrefix, filters, updateFilter, states, minPriceInput, maxPriceInput, onMinPrice, onMaxPrice, category,
}: {
  idPrefix: string;
  filters: MarketplaceFilters;
  updateFilter: <K extends keyof MarketplaceFilters>(key: K, value: MarketplaceFilters[K]) => void;
  states: { id: number; name: string }[];
  minPriceInput: string;
  maxPriceInput: string;
  onMinPrice: (value: string) => void;
  onMaxPrice: (value: string) => void;
  category: ReactNode;
}) {
  return (
    <div className="shop-filter-fields">
      {category}
      <div className="form-group">
        <label htmlFor={`${idPrefix}-type`}>Listing type</label>
        <select id={`${idPrefix}-type`} value={filters.listingType} onChange={(e) => updateFilter('listingType', e.target.value as MarketplaceFilters['listingType'])}>
          {Object.entries(LISTING_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <div className="form-group">
        <label htmlFor={`${idPrefix}-role`}>Listed by</label>
        <select id={`${idPrefix}-role`} value={filters.sellerRole} onChange={(e) => updateFilter('sellerRole', e.target.value as MarketplaceFilters['sellerRole'])}>
          {Object.entries(SELLER_ROLE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <div className="form-group">
        <label htmlFor={`${idPrefix}-state`}>Seller’s state</label>
        <select id={`${idPrefix}-state`} value={filters.state} onChange={(e) => updateFilter('state', e.target.value)}>
          <option value="">Anywhere in Nigeria</option>
          {states.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
        </select>
      </div>
      <fieldset className="shop-price">
        <legend>Price (₦)</legend>
        <div className="shop-price-row">
          <div>
            <label htmlFor={`${idPrefix}-min`}>Minimum</label>
            <input id={`${idPrefix}-min`} type="number" min="0" inputMode="numeric" placeholder="Any" value={minPriceInput} onChange={(e) => onMinPrice(e.target.value)} />
          </div>
          <div>
            <label htmlFor={`${idPrefix}-max`}>Maximum</label>
            <input id={`${idPrefix}-max`} type="number" min="0" inputMode="numeric" placeholder="Any" value={maxPriceInput} onChange={(e) => onMaxPrice(e.target.value)} />
          </div>
        </div>
        <p className="form-help">Listings with a negotiable price are hidden while a price is set.</p>
      </fieldset>
      <label className="shop-check" htmlFor={`${idPrefix}-verified`}>
        <input id={`${idPrefix}-verified`} type="checkbox" checked={filters.verifiedOnly} onChange={(e) => updateFilter('verifiedOnly', e.target.checked)} />
        <span>Verified sellers only</span>
      </label>
    </div>
  );
}

/** Phone/tablet filters: a bottom sheet dialog. Escape or the backdrop closes it, focus stays
 *  inside while open and returns to the Filters button afterwards. Filters apply as you change them. */
function FilterSheet({
  resultCount, loading, onClose, onClear, returnFocusRef, children,
}: {
  resultCount: number;
  loading: boolean;
  onClose: () => void;
  onClear: () => void;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  // Latest onClose without re-running the open/close effect (which moves focus) on every render.
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  useEffect(() => {
    const returnTo = returnFocusRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.querySelector<HTMLElement>('.shop-sheet-close')?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), select, input, a[href], [tabindex]:not([tabindex="-1"])',
      ));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      returnTo?.focus();
    };
  }, [returnFocusRef]);

  return createPortal(
    <div className="shop-sheet-root">
      <div className="shop-sheet-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="shop-sheet" role="dialog" aria-modal="true" aria-labelledby="shop-sheet-title" ref={panelRef}>
        <div className="shop-sheet-head">
          <h2 id="shop-sheet-title">Filters</h2>
          <button type="button" className="shop-sheet-close" onClick={onClose} aria-label="Close filters">
            <i className="fa-solid fa-xmark" aria-hidden="true"></i>
          </button>
        </div>
        <div className="shop-sheet-body">{children}</div>
        <div className="shop-sheet-foot">
          <button type="button" className="btn-outline" onClick={onClear}>Clear all</button>
          <button type="button" className="btn-primary" onClick={onClose}>
            {loading ? 'Show results' : `Show ${resultCount} listing${resultCount !== 1 ? 's' : ''}`}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
