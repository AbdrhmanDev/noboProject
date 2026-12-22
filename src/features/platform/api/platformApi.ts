import { httpClient } from "../../../shared/api/httpClient";
import type {
  AssignPlatformStaffRoleRequest,
  CurrentPlatformAccess,
  PlatformCompanyDetails,
  PlatformCompanyDetailsFilters,
  PlatformCompanyEntitlement,
  PlatformCompanyEntitlementsResponse,
  PlatformCompanyListFilters,
  PlatformCompanyListResponse,
  PlatformStaffMember,
  SetPlatformCompanyEntitlementRequest,
} from "../types/platform.types";

// Mirrors the backend's hard limit exactly (GetPlatformCompaniesHandler.HandleAsync ->
// "PlatformCompanyList.PageSizeInvalid" -- Page size must be between 1 and 100, the same MaxPageSize
// convention every other paginated list endpoint in this backend uses). NOT a frontend-invented
// number: any caller of getPlatformCompanies must stay at or below this value or the backend
// returns HTTP 400.
export const PLATFORM_COMPANY_LIST_MAX_PAGE_SIZE = 100;

function compactParams(filters: object) {
  return Object.fromEntries(
    Object.entries(filters).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  );
}

// Phase 2a: "NotInUse" | "Available" | "KeyMissing" | "KeyMismatch" -- never key material.
export async function getComplianceKeyHealth() {
  const response = await httpClient.get<{ status: string; requiresAttention: boolean }>("/api/platform/compliance/key-health");
  return response.data;
}

export async function getCurrentPlatformAccess() {
  const response = await httpClient.get<CurrentPlatformAccess>("/api/platform/me/access");
  return response.data;
}

export async function getPlatformCompanies(filters: PlatformCompanyListFilters = {}) {
  const response = await httpClient.get<PlatformCompanyListResponse>("/api/platform/companies", {
    params: compactParams(filters),
  });
  return response.data;
}

export async function getPlatformCompanyDetails(
  companyId: string,
  filters: PlatformCompanyDetailsFilters = {},
) {
  const response = await httpClient.get<PlatformCompanyDetails>(
    `/api/platform/companies/${companyId}`,
    { params: compactParams(filters) },
  );
  return response.data;
}

export async function getPlatformCompanyEntitlements(companyId: string) {
  const response = await httpClient.get<PlatformCompanyEntitlementsResponse>(
    `/api/platform/companies/${companyId}/entitlements`,
  );
  return response.data;
}

export async function setPlatformCompanyEntitlement(
  companyId: string,
  entitlementCode: string,
  payload: SetPlatformCompanyEntitlementRequest,
) {
  const response = await httpClient.put<PlatformCompanyEntitlement>(
    `/api/platform/companies/${companyId}/entitlements/${entitlementCode}`,
    payload,
  );
  return response.data;
}

export async function getPlatformStaff() {
  const response = await httpClient.get<PlatformStaffMember[]>("/api/platform/staff");
  return response.data;
}

export async function assignPlatformStaffRole(payload: AssignPlatformStaffRoleRequest) {
  const response = await httpClient.post<PlatformStaffMember>("/api/platform/staff/assign", payload);
  return response.data;
}

export async function revokePlatformStaffRole(userId: string, roleCode: string) {
  const response = await httpClient.delete<{ revoked: boolean }>(
    `/api/platform/staff/${userId}/roles/${roleCode}`,
  );
  return response.data;
}

// ---------------------------------------------------------------- NOBO support creates customer companies (customers do not self-register)

export type CustomerCompanyAddressInput = {
  countryCode?: string | null;
  city: string;
  district?: string | null;
  street?: string | null;
  buildingNumber?: string | null;
  additionalNumber?: string | null;
  postalCode?: string | null;
  shortAddress?: string | null;
};

export type CreateCustomerCompanyRequest = {
  legalName: string;
  tradeName: string;
  taxNumber?: string | null;
  commercialRegistrationNumber: string;
  businessSectorId: string;
  billingRegime: "NotVatRegistered" | "KsaPhase1";
  pricesIncludeVat?: boolean | null;
  registeredAddress: CustomerCompanyAddressInput;
  firstBranch: { name: string; code: string; phone?: string | null; address: CustomerCompanyAddressInput };
  ownerName: string;
  ownerEmail: string;
  primaryPhone?: string | null;
};

export type CompanyOwnerInvitation = {
  invitationId: string;
  companyId: string;
  ownerEmail: string;
  kind: "SetPassword" | "ExistingAccount";
  status: "Pending" | "Accepted" | "Expired";
  createdAtUtc: string;
  expiresAtUtc: string | null;
  lastSentAtUtc: string | null;
  sendCount: number;
  lastDeliveryFailed: boolean;
  acceptedAtUtc: string | null;
};

export type CreateCustomerCompanyResult = {
  companyId: string;
  registrationId: string;
  profileVersionNumber: number;
  branchId: string;
  ownerUserId: string;
  ownerAccountCreated: boolean;
  invitation: CompanyOwnerInvitation;
};

export async function createCustomerCompany(payload: CreateCustomerCompanyRequest) {
  const response = await httpClient.post<CreateCustomerCompanyResult>("/api/platform/companies", payload);
  return response.data;
}

// null when the company has no owner invitation (204: created before this flow existed).
export async function getCompanyOwnerInvitation(companyId: string) {
  const response = await httpClient.get<CompanyOwnerInvitation | "">(`/api/platform/companies/${companyId}/owner-invitation`);
  return response.status === 204 || !response.data ? null : (response.data as CompanyOwnerInvitation);
}

// SelfHosted only (no e-mail): a new set-password link for the owner, valid one hour, returned once. Platform Owner only.
export type OwnerSetPasswordLink = { companyId: string; ownerEmail: string; setPasswordUrl: string; expiresAtUtc: string };

export async function revealCompanyOwnerSetPasswordLink(companyId: string) {
  const response = await httpClient.post<OwnerSetPasswordLink>(`/api/platform/companies/${companyId}/owner-invitation/one-time-link`, {});
  return response.data;
}

// SelfHosted only, Platform Owner only: sets a new password for the company owner (typed twice) and signs that account out everywhere.
export type SetCompanyOwnerPasswordResult = { companyId: string; ownerEmail: string; revokedSessionCount: number };

export async function setCompanyOwnerPassword(companyId: string, payload: { newPassword: string; confirmPassword: string }) {
  const response = await httpClient.post<SetCompanyOwnerPasswordResult>(`/api/platform/companies/${companyId}/owner-password`, payload);
  return response.data;
}

export async function resendCompanyOwnerInvitation(companyId: string) {
  const response = await httpClient.post<CompanyOwnerInvitation>(`/api/platform/companies/${companyId}/owner-invitation/resend`, {});
  return response.data;
}
