import { api } from './api';
import type { Demand, Product } from '../types';

// These are optional homepage enhancements. A slow/cold backend or an offline device must
// degrade quietly to an empty rail — not interrupt the visitor with a "Failed to fetch"
// toast (which is what Lighthouse's throttled run surfaced as a CLS contributor).
export async function getRecommendedProducts(): Promise<Product[]> {
  try {
    return await api.get<Product[]>('/api/home/recommended');
  } catch {
    return [];
  }
}

export async function getMatchingDemands(): Promise<Demand[]> {
  try {
    return await api.get<Demand[]>('/api/home/matching-demands');
  } catch {
    return [];
  }
}
