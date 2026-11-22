import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCategories } from '../../hooks/queries/useCategories';
import { useDemands } from '../../hooks/queries/useDemands';
import { DEMAND_CATEGORY_ICONS } from '../../lib/constants';
import { DemandCard } from '../../components/DemandCard';
import { SearchSuggest } from '../../components/SearchSuggest';
import { getSearchSuggestions, type SuggestGroup, type Suggestion } from '../../lib/search';
import { Breadcrumb } from '../../components/Breadcrumb';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { CardGridSkeleton } from '../../components/ui/Skeleton';

export default function DemandBoardPage() {
  const navigate = useNavigate();
  const [categoryId, setCategoryId] = useState('all');
  const [inputValue, setInputValue] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [sort, setSort] = useState('newest');
  const [noResultsHints, setNoResultsHints] = useState<SuggestGroup[]>([]);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const { data: categories = [] } = useCategories();
  const {
    data: demands = [],
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useDemands({ categoryId: categoryId === 'all' ? undefined : categoryId, search: submittedQuery });

  const categoryPills = useMemo(() => {
    const level2 = categories.filter((c) => c.level === 2);
    return [
      { key: 'all', label: 'All', icon: 'fa-border-all' },
      ...level2.map((c) => ({ key: c.id, label: c.name, icon: DEMAND_CATEGORY_ICONS[c.name] || DEMAND_CATEGORY_ICONS.default })),
    ];
  }, [categories]);

  useEffect(() => {
    if (!isLoading && demands.length === 0 && submittedQuery.trim()) {
      void getSearchSuggestions(submittedQuery.trim(), 'demands').then((hints) => {
        setNoResultsHints(hints.filter((g) => g.type === 'category' || g.type === 'popular'));
      });
    } else {
      setNoResultsHints([]);
    }
  }, [isLoading, demands.length, submittedQuery]);

  function handleSearch(value: string) {
    setInputValue(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setSubmittedQuery(value), 300);
  }

  function submitSearch(value: string) {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setInputValue(value);
    setSubmittedQuery(value);
  }

  function goToDemand(item: Suggestion) {
    navigate(`/demands/${item.value}`);
  }

  const sortedDemands = useMemo(() => {
    let list = [...demands];
    if (sort === 'budget-high') list = list.sort((a, b) => b.budget - a.budget);
    else if (sort === 'budget-low') list = list.sort((a, b) => a.budget - b.budget);
    else if (sort === 'responses') list = list.sort((a, b) => (b.responses?.length || 0) - (a.responses?.length || 0));
    return list;
  }, [demands, sort]);

  const count = sortedDemands.length;
  const hints = noResultsHints.flatMap((g) => g.items).slice(0, 6);
  const filtered = categoryId !== 'all' || submittedQuery.trim() !== '';

  return (
    <div className="section dm-page">
      <div className="container">
        <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Demand Board' }]} />

        <header className="dm-head">
          <div className="dm-head-text">
            <h1>Demand Board</h1>
            <p>What buyers across Nigeria are looking for right now. Sellers respond with their own listings.</p>
          </div>
          <Link to="/demands/new" className="btn-primary">
            <i className="fa-solid fa-plus" aria-hidden="true"></i> Post a demand
          </Link>
        </header>

        <ol className="dm-steps" aria-label="How the Demand Board works">
          <li><span className="dm-step-n" aria-hidden="true">1</span><span><strong>Buyers post a demand:</strong> what they need, how much, their budget, location and deadline.</span></li>
          <li><span className="dm-step-n" aria-hidden="true">2</span><span><strong>Sellers respond</strong> with one of their own listings and a message.</span></li>
          <li><span className="dm-step-n" aria-hidden="true">3</span><span><strong>The buyer accepts</strong> the best response. It becomes an order, paid through Flutterwave.</span></li>
        </ol>

        <div className="dm-tools">
          <div className="shop-search dm-search" role="search">
            <SearchSuggest
              value={inputValue}
              onChange={handleSearch}
              onSubmit={submitSearch}
              onSelectResult={goToDemand}
              scope="demands"
              ariaLabel="Search demands"
              placeholder="Search demands: crop, item or place"
            />
            {isFetching && !isLoading && (
              <span className="shop-search-busy" aria-hidden="true"><i className="fa-solid fa-spinner fa-spin"></i></span>
            )}
          </div>
          <div className="shop-sort">
            <label htmlFor="dm-sort">Sort</label>
            <select id="dm-sort" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="newest">Newest first</option>
              <option value="budget-high">Budget: high to low</option>
              <option value="budget-low">Budget: low to high</option>
              <option value="responses">Most responses</option>
            </select>
          </div>
        </div>

        <div className="shop-subcats dm-cats" role="group" aria-label="Filter by category">
          {categoryPills.map((p) => (
            <button
              key={p.key}
              type="button"
              className={`shop-subcat${categoryId === p.key ? ' is-active' : ''}`}
              aria-pressed={categoryId === p.key}
              onClick={() => setCategoryId(p.key)}
            >
              <i className={`fa-solid ${p.icon}`} aria-hidden="true"></i> {p.label}
            </button>
          ))}
        </div>

        <p className="shop-count dm-count" aria-live="polite">
          {isLoading ? 'Loading demands…' : isFetching ? 'Updating demands…' : `${count} demand${count !== 1 ? 's' : ''}${submittedQuery.trim() ? ` for “${submittedQuery.trim()}”` : ''}`}
        </p>

        {isLoading ? (
          <CardGridSkeleton count={6} label="Loading demands…" />
        ) : isError ? (
          <div className="empty-cart dm-state">
          <ErrorState title="Demands couldn’t load" message="The server may still be waking up. Check your connection and try again." onRetry={() => void refetch()} />
          </div>
        ) : count === 0 ? (
          <div className="empty-cart dm-state">
          <EmptyState
            icon="fa-clipboard-list"
            title={filtered ? 'No demands match' : 'No open demands yet'}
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
                  {filtered && <button type="button" className="btn-outline" onClick={() => { setCategoryId('all'); submitSearch(''); }}>Show all demands</button>}
                  <Link to="/demands/new" className="btn-primary">Post a demand</Link>
                </div>
              </div>
            )}
          >
            {filtered ? 'Try another word or category.' : 'Be the first: tell sellers what you need and let them come to you.'}
          </EmptyState>
          </div>
        ) : (
          <div className="demand-grid">
            {sortedDemands.map((d) => <DemandCard key={d.id} demand={d} />)}
          </div>
        )}
      </div>
    </div>
  );
}
