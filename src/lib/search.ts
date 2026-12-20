import { api } from './api';

export interface Suggestion {
  label: string;
  value: string;
  image?: string | null;
}

export type SuggestGroupType = 'category' | 'product' | 'demand' | 'location' | 'popular';

export interface SuggestGroup {
  type: SuggestGroupType;
  label: string;
  items: Suggestion[];
}

interface SuggestResponse {
  categories: Suggestion[];
  items: Suggestion[];
  locations: Suggestion[];
  popular: Suggestion[];
}

const SUGGEST_CACHE_TTL_MS = 30_000;
const suggestCache = new Map<string, { groups: SuggestGroup[]; cachedAt: number }>();

export async function getSearchSuggestions(
  query: string,
  scope: 'products' | 'demands' = 'products',
  signal?: AbortSignal,
): Promise<SuggestGroup[]> {
  const normalized = query.trim().toLowerCase();
  if (normalized.length < 2) return [];

  const cacheKey = `${scope}|${normalized}`;
  const cached = suggestCache.get(cacheKey);
  if (cached && Date.now() - cached.cachedAt < SUGGEST_CACHE_TTL_MS) {
    return cached.groups;
  }

  try {
    const params = new URLSearchParams({ q: query.trim(), scope });
    const data = await api.get<SuggestResponse>(`/api/search/suggest?${params.toString()}`, signal);
    const groups: SuggestGroup[] = [
      { type: 'category', label: 'Categories', items: data.categories || [] },
      { type: scope === 'demands' ? 'demand' : 'product', label: scope === 'demands' ? 'Demands' : 'Listings', items: data.items || [] },
      { type: 'location', label: 'Locations', items: data.locations || [] },
      { type: 'popular', label: 'Popular Searches', items: data.popular || [] },
    ];
    if (suggestCache.size >= 100) {
      const oldestKey = suggestCache.keys().next().value;
      if (oldestKey) suggestCache.delete(oldestKey);
    }
    suggestCache.set(cacheKey, { groups, cachedAt: Date.now() });
    return groups;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return [];
    // Autocomplete is a nicety, not core functionality - fail silently rather than toasting typing interruptions.
    return [];
  }
}
