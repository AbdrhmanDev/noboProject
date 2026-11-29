import { httpClient } from "../../../shared/api/httpClient";
import type {
  CompanyComplianceChangeResult,
  CompanyComplianceStatus,
  DisableCompanyComplianceRequest,
  IssueProductionCsidResult,
  OnboardingChecksSummary,
  OnboardingOverview,
  RenewProductionCsidResult,
  SubmitOnboardingOtpResult,
} from "../types/companyCompliance.types";

// The three real endpoints, exactly as mapped by Nobo.Api.Compliance.CompanyComplianceEndpoints --
// no other route, no invented contract.
function statusUrl(companyId: string) {
  return `/api/companies/${companyId}/compliance/status`;
}

export async function getCompanyComplianceStatus(companyId: string) {
  const response = await httpClient.get<CompanyComplianceStatus>(statusUrl(companyId));
  return response.data;
}

export async function enableCompanyCompliance(companyId: string) {
  const response = await httpClient.post<CompanyComplianceChangeResult>(
    `/api/companies/${companyId}/compliance/enable`,
    {},
  );
  return response.data;
}

export async function disableCompanyCompliance(
  companyId: string,
  payload: DisableCompanyComplianceRequest = {},
) {
  const response = await httpClient.post<CompanyComplianceChangeResult>(
    `/api/companies/${companyId}/compliance/disable`,
    payload,
  );
  return response.data;
}

// ---------------------------------------------------------------- Phase 2c: the onboarding page
// Each step is ONE request. The ZATCA steps wait for ZATCA (the server's own client timeout is 90 s, the checks may send up to six documents),
// so they allow longer than the default.
const ZATCA_STEP_TIMEOUT = 120_000;
const CHECKS_TIMEOUT = 600_000;

function unitOnboardingUrl(companyId: string, unitId: string) {
  return `/api/companies/${companyId}/compliance/generation-units/${unitId}/onboarding`;
}

// Phase 2c: the branch's OWN compliance setting (Compliance.Manage). Enabling validates the branch's readiness; disabling waits until the
// branch's documents are finished (Compliance.BranchHasUnfinishedDocuments).
export async function enableBranchCompliance(companyId: string, branchId: string) {
  const response = await httpClient.post(`/api/companies/${companyId}/branches/${branchId}/compliance/enable`, {});
  return response.data;
}

export async function disableBranchCompliance(companyId: string, branchId: string, reason?: string) {
  const response = await httpClient.post(`/api/companies/${companyId}/branches/${branchId}/compliance/disable`, { reason: reason || null });
  return response.data;
}

export async function getOnboardingOverview(companyId: string) {
  const response = await httpClient.get<OnboardingOverview>(`/api/companies/${companyId}/compliance/onboarding`);
  return response.data;
}

// The unit's environment is the one this deployment can onboard (overview.availableEnvironment): never chosen by the user.
export async function createBranchUnit(companyId: string, branchId: string, name: string, environment: string) {
  const unit = await httpClient.post<{ id: string }>(`/api/companies/${companyId}/compliance/generation-units`, { name, environment });
  await httpClient.put(`/api/companies/${companyId}/branches/${branchId}/compliance/generation-unit`, { generationUnitId: unit.data.id });
  return unit.data;
}

// The OTP travels once, as a 6-digit STRING (leading zeros kept, never converted to a number), and is never stored by the page.
export async function submitOnboardingOtp(companyId: string, unitId: string, otp: string) {
  const response = await httpClient.post<SubmitOnboardingOtpResult>(`${unitOnboardingUrl(companyId, unitId)}/otp`, { otp }, { timeout: ZATCA_STEP_TIMEOUT });
  return response.data;
}

export async function restartOnboarding(companyId: string, unitId: string) {
  const response = await httpClient.post(`${unitOnboardingUrl(companyId, unitId)}/restart`, {});
  return response.data;
}

export async function runOnboardingChecks(companyId: string, unitId: string) {
  const response = await httpClient.post<OnboardingChecksSummary>(`${unitOnboardingUrl(companyId, unitId)}/compliance-checks`, {}, { timeout: CHECKS_TIMEOUT });
  return response.data;
}

export async function issueOnboardingProductionCsid(companyId: string, unitId: string) {
  const response = await httpClient.post<IssueProductionCsidResult>(`${unitOnboardingUrl(companyId, unitId)}/production-csid`, {}, { timeout: ZATCA_STEP_TIMEOUT });
  return response.data;
}

export async function renewProductionCsid(companyId: string, unitId: string, otp: string) {
  const response = await httpClient.post<RenewProductionCsidResult>(`${unitOnboardingUrl(companyId, unitId)}/renewal`, { otp }, { timeout: ZATCA_STEP_TIMEOUT });
  return response.data;
}
