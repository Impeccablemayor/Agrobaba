import { api } from './api';
import type { Category, Role } from '../types';

interface ApiCategory {
  id: number;
  code: string;
  name: string;
  parentId: number | null;
  section: string;
  level: number;
  allowedListingKinds: string[];
  sortOrder: number;
  createdBy?: string | null;
  status?: string;
  active?: boolean;
}

function mapCategory(c: ApiCategory): Category {
  return {
    id: String(c.id),
    code: c.code,
    name: c.name,
    parentId: c.parentId != null ? String(c.parentId) : null,
    section: c.section,
    level: c.level as Category['level'],
    allowedListingKinds: c.allowedListingKinds as Category['allowedListingKinds'],
    sortOrder: c.sortOrder,
    createdBy: c.createdBy ?? null,
    status: c.status ?? 'APPROVED',
    active: c.active ?? true,
  };
}

/** Fetches fresh categories every call. Caching is delegated to TanStack Query (see useCategories). */
export async function getCategories(): Promise<Category[]> {
  try {
    const data = await api.get<ApiCategory[]>('/api/categories');
    return (data || []).map(mapCategory).sort((a, b) => a.sortOrder - b.sortOrder);
  } catch {
    return [];
  }
}

export interface CreateCategoryInput {
  name: string;
  parentId: string | number;
  subcategoryName?: string;
}

export async function createCategory(input: CreateCategoryInput): Promise<Category> {
  const data = await api.post<ApiCategory>('/api/categories', {
    name: input.name,
    parentId: Number(input.parentId),
    subcategoryName: input.subcategoryName?.trim() || undefined,
  });
  return mapCategory(data);
}

export async function adminGetCategories(): Promise<Category[]> {
  const data = await api.get<ApiCategory[]>('/api/admin/categories');
  return (data || []).map(mapCategory);
}

export async function adminUpdateCategory(
  id: string | number,
  updates: { name: string; status?: string; active?: boolean }
): Promise<Category> {
  const data = await api.put<ApiCategory>(`/api/admin/categories/${id}`, updates);
  return mapCategory(data);
}

export async function adminDeleteCategory(id: string | number): Promise<void> {
  await api.delete(`/api/admin/categories/${id}`);
}

export function getSections(categories: Category[]): Category[] {
  return categories.filter((c) => c.level === 1);
}

export function getChildren(categories: Category[], parentId: string): Category[] {
  return categories.filter((c) => c.parentId === parentId);
}

export function findCategory(categories: Category[], id: string): Category | undefined {
  return categories.find((c) => c.id === id);
}

export function hasChildren(categories: Category[], id: string): boolean {
  return categories.some((c) => c.parentId === id);
}

/** Resolves a stable level-1 section code (e.g. "produce", "services") to its current numeric
 *  category id, so links can target `/shop?categoryId=<id>` without hardcoding database ids. */
export function getSectionIdByCode(categories: Category[], code: string): string | undefined {
  return categories.find((c) => c.level === 1 && c.code === code)?.id;
}

/**
 * Display name of a top-level section, from the database (the names the shop sidebar shows), so the
 * header bar, footer and home page never drift from it. `fallback` is used until categories load.
 */
export function getSectionNameByCode(categories: Category[], code: string, fallback: string): string {
  return categories.find((c) => c.level === 1 && c.code === code)?.name || fallback;
}

/** Which top-level sections a role's "post a listing" form should default to / offer. */
const ROLE_SECTIONS: Partial<Record<Role, string[]>> = {
  farmer: ['produce', 'value_added', 'livestock'],
  'agro-dealer': ['inputs', 'equipment'],
  'service-provider': ['services'],
};

export function getSectionsForRole(categories: Category[], role: Role): Category[] {
  const allowed = ROLE_SECTIONS[role];
  const sections = getSections(categories);
  if (!allowed) return sections; // admin, buyer -> everything
  return sections.filter((s) => allowed.includes(s.code));
}

/** Section codes a role's "post a listing" form should restrict to - undefined means no restriction (admin). */
export function getAllowedSectionCodesForRole(role: Role): string[] | undefined {
  return ROLE_SECTIONS[role];
}
