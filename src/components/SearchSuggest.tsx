import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { getSearchSuggestions, type Suggestion, type SuggestGroup, type SuggestGroupType } from '../lib/search';

interface SearchSuggestProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  onSelectResult?: (item: Suggestion, groupType: SuggestGroupType) => void;
  scope?: 'products' | 'demands';
  placeholder?: string;
  inputClassName?: string;
  autoFocus?: boolean;
  /** Accessible name for the input when no visible <label> is attached (screen readers). */
  ariaLabel?: string;
}

const GROUP_CONFIG: Record<SuggestGroupType, { icon: string; color: string }> = {
  category: { icon: 'fa-tag', color: 'var(--primary)' },
  product: { icon: 'fa-box', color: 'var(--primary)' },
  demand: { icon: 'fa-clipboard-list', color: 'var(--accent)' },
  location: { icon: 'fa-location-dot', color: 'var(--earth-brown-light)' },
  popular: { icon: 'fa-fire', color: 'var(--accent)' },
};

export function SearchSuggest({ value, onChange, onSubmit, onSelectResult, scope = 'products', placeholder, inputClassName, autoFocus, ariaLabel }: SearchSuggestProps) {
  const [groups, setGroups] = useState<SuggestGroup[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const listId = useId();
  const [highlighted, setHighlighted] = useState(-1);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const abortRef = useRef<AbortController | undefined>(undefined);
  const containerRef = useRef<HTMLDivElement>(null);

  const visibleGroups = groups.filter((g) => g.items.length > 0);
  const flatItems = visibleGroups.flatMap((g) => g.items.map((item) => ({ item, groupType: g.type })));

  useEffect(() => {
    if (value.trim().length < 2) {
      setGroups([]);
      setIsOpen(false);
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    abortRef.current?.abort();
    debounceRef.current = setTimeout(() => {
      const controller = new AbortController();
      abortRef.current = controller;
      void getSearchSuggestions(value.trim(), scope, controller.signal).then((result) => {
        if (controller.signal.aborted) return;
        setGroups(result);
        setIsOpen(result.some((g) => g.items.length > 0));
        setHighlighted(-1);
      });
    }, 200);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [value, scope]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setIsOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function selectItem(item: Suggestion, groupType: SuggestGroupType) {
    setIsOpen(false);
    if ((groupType === 'product' || groupType === 'demand') && onSelectResult) {
      onSelectResult(item, groupType);
      return;
    }
    onChange(item.label);
    onSubmit(item.label);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!isOpen || flatItems.length === 0) {
      if (e.key === 'Enter') onSubmit(value);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlighted((h) => Math.min(h + 1, flatItems.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlighted((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const picked = highlighted >= 0 ? flatItems[highlighted] : undefined;
      if (picked) selectItem(picked.item, picked.groupType);
      else { setIsOpen(false); onSubmit(value); }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  }

  let runningIndex = -1;

  return (
    <div ref={containerRef} style={{ position: 'relative', flex: 1 }}>
      <input
        type="text"
        className={inputClassName}
        placeholder={placeholder}
        aria-label={ariaLabel}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isOpen && visibleGroups.length > 0}
        aria-controls={isOpen && visibleGroups.length > 0 ? listId : undefined}
        aria-activedescendant={isOpen && highlighted >= 0 ? `${listId}-${highlighted}` : undefined}
        value={value}
        autoFocus={autoFocus}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        onFocus={() => { if (visibleGroups.length > 0) setIsOpen(true); }}
      />
      {isOpen && visibleGroups.length > 0 && (
        <div className="ds-suggest" id={listId} role="listbox">
          {visibleGroups.map((group) => (
            <div key={group.type}>
              <div className="ds-suggest-group" role="presentation">
                {group.label}
              </div>
              {group.items.map((item) => {
                runningIndex += 1;
                const idx = runningIndex;
                return (
                  <button
                    key={`${group.type}-${item.value}`}
                    type="button"
                    id={`${listId}-${idx}`}
                    role="option"
                    aria-selected={idx === highlighted}
                    tabIndex={-1}
                    className={`ds-suggest-item${idx === highlighted ? ' is-active' : ''}`}
                    onMouseDown={(e) => { e.preventDefault(); selectItem(item, group.type); }}
                  >
                    <i className={`fa-solid ${GROUP_CONFIG[group.type].icon}`} style={{ color: GROUP_CONFIG[group.type].color }} aria-hidden="true"></i>
                    {item.label}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
