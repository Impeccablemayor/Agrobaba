import { api } from './api';
import type { Product } from '../types';

/** Corporate Brand Partnership Programme — client data types and API helpers.
 *  Mirrors the backend DTOs in BrandDtos.java. */

export interface BrandSummary {
  id: number;
  slug: string;
  name: string;
  tagline: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  categories: string | null;
  verified: boolean;
  featured: boolean;
}

export interface BrandDetail {
  id: number;
  slug: string;
  name: string;
  legalName: string | null;
  tagline: string | null;
  description: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  websiteUrl: string | null;
  contactEmail: string | null;
  categories: string | null;
  verified: boolean;
  featured: boolean;
  productCount: number;
  /** Products sold directly by the brand owner's seller account. */
  brandProducts: Product[];
  /** Products offered by independent AgroBaba sellers under this brand tag. */
  resellerProducts: Product[];
}

export interface BrandApplicationRequest {
  legalName: string;
  brandName: string;
  businessRegNo?: string;
  categories?: string;
  websiteUrl?: string;
  contactEmail: string;
  contactPhone?: string;
  description?: string;
  authorisationNote?: string;
  participationModel?: 'SELF_MANAGED' | 'AGROBABA_MANAGED' | 'HYBRID';
}

export type BrandApplicationStatus = 'PENDING' | 'NEEDS_INFO' | 'APPROVED' | 'REJECTED';

export type BrandComplaintReason = 'COUNTERFEIT' | 'IMPERSONATION' | 'MISLEADING_CLAIM' | 'OTHER';
export type BrandComplaintStatus = 'PENDING' | 'UPHELD' | 'DISMISSED';

export interface BrandComplaint {
  id: number;
  complainantUserId: number;
  complainantName: string | null;
  targetType: 'BRAND' | 'PRODUCT';
  targetId: number;
  brandId: number | null;
  brandSlug: string | null;
  brandName: string | null;
  reason: BrandComplaintReason;
  details: string;
  evidenceUrl: string | null;
  status: BrandComplaintStatus;
  resolutionNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export const BRAND_COMPLAINT_REASON_LABEL: Record<BrandComplaintReason, string> = {
  COUNTERFEIT: 'Counterfeit product',
  IMPERSONATION: 'Brand impersonation',
  MISLEADING_CLAIM: 'Misleading product claim',
  OTHER: 'Other',
};

export type BrandDocType =
  | 'CAC_CERTIFICATE'
  | 'DIRECTOR_ID'
  | 'AUTHORISATION_LETTER'
  | 'PRODUCT_EVIDENCE'
  | 'NAFDAC_SON_CERT'
  | 'OTHER';

export interface BrandApplicationDocument {
  id: number;
  docType: BrandDocType;
  url: string;
  filename: string | null;
  uploadedAt: string;
}

export type BrandApplicationEventAction =
  | 'SUBMITTED'
  | 'DOCUMENT_UPLOADED'
  | 'RESUBMITTED'
  | 'INFO_REQUESTED'
  | 'APPROVED'
  | 'REJECTED';

export interface BrandApplicationEvent {
  id: number;
  action: BrandApplicationEventAction;
  actorUserId: number | null;
  actorName: string | null;
  note: string | null;
  at: string;
}

export interface BrandApplication {
  id: number;
  applicantUserId: number;
  applicantName: string | null;
  applicantEmail: string | null;
  legalName: string;
  brandName: string;
  businessRegNo: string | null;
  categories: string | null;
  websiteUrl: string | null;
  contactEmail: string;
  contactPhone: string | null;
  description: string | null;
  authorisationNote: string | null;
  participationModel: 'SELF_MANAGED' | 'AGROBABA_MANAGED' | 'HYBRID';
  status: BrandApplicationStatus;
  reviewNote: string | null;
  brandId: number | null;
  brandSlug: string | null;
  createdAt: string;
  reviewedAt: string | null;
  documents: BrandApplicationDocument[];
  events: BrandApplicationEvent[];
}

export { splitCategories } from './brandUtils';
import { splitCategories as _sc } from './brandUtils';
// Re-export kept so existing imports from this module continue to work. The actual function
// lives in brandUtils so unit tests can import it without pulling in the API layer.
void _sc;

export interface BrandStorefrontUpdateRequest {
  tagline?: string | null;
  description?: string | null;
  logoUrl?: string | null;
  coverImageUrl?: string | null;
  websiteUrl?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  categories?: string | null;
}

export const brandsApi = {
  listPublic: () => api.get<BrandSummary[]>('/api/brands'),
  getBySlug: (slug: string) => api.get<BrandDetail>(`/api/brands/${encodeURIComponent(slug)}`),
  apply: (req: BrandApplicationRequest) => api.post<BrandApplication>('/api/corporate/apply', req),
  myApplications: () => api.get<BrandApplication[]>('/api/corporate/my-applications'),
  uploadDocument: (applicationId: number, doc: { docType: BrandDocType; url: string; filename?: string }) =>
    api.post<BrandApplication>(`/api/corporate/applications/${applicationId}/documents`, doc),
  myBrand: () => api.get<BrandDetail | null>('/api/brands/mine'),
  fileComplaint: (req: {
    targetType: 'BRAND' | 'PRODUCT';
    targetId: number;
    reason: 'COUNTERFEIT' | 'IMPERSONATION' | 'MISLEADING_CLAIM' | 'OTHER';
    details: string;
    evidenceUrl?: string | null;
  }) => api.post<BrandComplaint>('/api/brand-complaints', req),
  myComplaints: () => api.get<BrandComplaint[]>('/api/brand-complaints/mine'),
  adminListComplaints: (status?: 'PENDING' | 'UPHELD' | 'DISMISSED') =>
    api.get<BrandComplaint[]>(`/api/admin/brands/complaints${status ? `?status=${status}` : ''}`),
  adminResolveComplaint: (id: number, decision: 'UPHELD' | 'DISMISSED', note?: string) =>
    api.post<BrandComplaint>(`/api/admin/brands/complaints/${id}/resolve`, { decision, note: note || null }),
  updateMyBrand: (req: BrandStorefrontUpdateRequest) => api.put<BrandDetail>('/api/brands/mine', req),
  attachProduct: (productId: number) =>
    api.post<BrandDetail>(`/api/brands/mine/products/${productId}/attach`, {}),
  detachProduct: (productId: number) =>
    api.post<BrandDetail>(`/api/brands/mine/products/${productId}/detach`, {}),
  adminList: (status?: BrandApplicationStatus) =>
    api.get<BrandApplication[]>(`/api/admin/brands/applications${status ? `?status=${status}` : ''}`),
  adminApprove: (id: number, reviewNote?: string) =>
    api.post<BrandApplication>(`/api/admin/brands/applications/${id}/approve`, { reviewNote: reviewNote || null }),
  adminReject: (id: number, reviewNote?: string) =>
    api.post<BrandApplication>(`/api/admin/brands/applications/${id}/reject`, { reviewNote: reviewNote || null }),
  adminRequestInfo: (id: number, reviewNote?: string) =>
    api.post<BrandApplication>(`/api/admin/brands/applications/${id}/request-info`, { reviewNote: reviewNote || null }),
};

export const BRAND_EVENT_LABEL: Record<BrandApplicationEventAction, string> = {
  SUBMITTED: 'Application submitted',
  DOCUMENT_UPLOADED: 'Document uploaded',
  RESUBMITTED: 'Resubmitted with new information',
  INFO_REQUESTED: 'Reviewer requested more information',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
};

export const BRAND_DOC_TYPE_LABEL: Record<BrandDocType, string> = {
  CAC_CERTIFICATE: 'CAC certificate',
  DIRECTOR_ID: 'Director / representative ID',
  AUTHORISATION_LETTER: 'Authorisation letter',
  PRODUCT_EVIDENCE: 'Product evidence (invoice, packaging, catalogue)',
  NAFDAC_SON_CERT: 'NAFDAC / SON certificate',
  OTHER: 'Other supporting document',
};
