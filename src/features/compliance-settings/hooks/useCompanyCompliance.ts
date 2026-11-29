import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  disableCompanyCompliance,
  enableCompanyCompliance,
  createBranchUnit,
  disableBranchCompliance,
  enableBranchCompliance,
  getCompanyComplianceStatus,
  getOnboardingOverview,
  issueOnboardingProductionCsid,
  renewProductionCsid,
  restartOnboarding,
  runOnboardingChecks,
  submitOnboardingOtp,
} from "../api/companyComplianceApi";
import type { DisableCompanyComplianceRequest } from "../types/companyCompliance.types";

// "companyCompliance" (not "complianceStatus") so a later branch-level compliance feature can use
// its own, clearly distinct key prefix without ever colliding with or being invalidated by this
// one -- company-level and branch-level enablement are different concepts (see the page's own
// comment) and must never share a cache key just because they both start with "compliance".
export const companyComplianceQueryKeys = {
  status: (companyId: string) => ["companyCompliance", "status", companyId] as const,
};

export function useCompanyComplianceStatus(companyId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: companyComplianceQueryKeys.status(companyId || ""),
    queryFn: () => getCompanyComplianceStatus(companyId as string),
    enabled: Boolean(companyId) && enabled,
  });
}

function invalidate(queryClient: ReturnType<typeof useQueryClient>, companyId: string | null | undefined) {
  if (!companyId) return;
  queryClient.invalidateQueries({ queryKey: companyComplianceQueryKeys.status(companyId) });
  // No branch-level compliance query exists yet anywhere in this frontend (verified by source
  // inspection before writing this feature) -- there is nothing else to invalidate today. Once a
  // branch-level compliance screen is built, its query key(s) belong here too, so re-enabling or
  // disabling the company master immediately refreshes what that screen shows.
}

export function useEnableCompanyCompliance(companyId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => enableCompanyCompliance(companyId as string),
    onSuccess: (result) => {
      queryClient.setQueryData(companyComplianceQueryKeys.status(companyId || ""), result.status);
      invalidate(queryClient, companyId);
    },
  });
}

export function useDisableCompanyCompliance(companyId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: DisableCompanyComplianceRequest = {}) =>
      disableCompanyCompliance(companyId as string, payload),
    onSuccess: (result) => {
      queryClient.setQueryData(companyComplianceQueryKeys.status(companyId || ""), result.status);
      invalidate(queryClient, companyId);
    },
  });
}

// ---------------------------------------------------------------- Phase 2c: the onboarding page

export const onboardingQueryKeys = {
  overview: (companyId: string) => ["companyCompliance", "onboarding", companyId] as const,
};

export function useOnboardingOverview(companyId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: onboardingQueryKeys.overview(companyId || ""),
    queryFn: () => getOnboardingOverview(companyId as string),
    enabled: Boolean(companyId) && enabled,
  });
}

// Every step refreshes the overview (and the company status, which the switch reads) whether it succeeded or not: a failed ZATCA step
// still changes what the page must show (a rejected check, an unresolved attempt).
function useOnboardingStep<TVariables, TResult>(companyId: string | null | undefined, step: (variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: step,
    onSettled: () => {
      if (!companyId) return;
      queryClient.invalidateQueries({ queryKey: onboardingQueryKeys.overview(companyId) });
      invalidate(queryClient, companyId);
    },
  });
}

// Phase 2c: a branch's own compliance setting, from the ZATCA page (refreshes the overview and the company status like every step).
export function useSetBranchCompliance(companyId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ branchId, enable, reason }: { branchId: string; enable: boolean; reason?: string }) =>
      enable ? enableBranchCompliance(companyId as string, branchId) : disableBranchCompliance(companyId as string, branchId, reason),
    onSettled: () => {
      if (!companyId) return;
      queryClient.invalidateQueries({ queryKey: onboardingQueryKeys.overview(companyId) });
      queryClient.invalidateQueries({ queryKey: companyComplianceQueryKeys.status(companyId) });
    },
  });
}

export function useCreateBranchUnit(companyId: string | null | undefined) {
  return useOnboardingStep(companyId, (v: { branchId: string; name: string; environment: string }) =>
    createBranchUnit(companyId as string, v.branchId, v.name, v.environment));
}

export function useSubmitOnboardingOtp(companyId: string | null | undefined) {
  return useOnboardingStep(companyId, (v: { unitId: string; otp: string }) => submitOnboardingOtp(companyId as string, v.unitId, v.otp));
}

export function useRestartOnboarding(companyId: string | null | undefined) {
  return useOnboardingStep(companyId, (v: { unitId: string }) => restartOnboarding(companyId as string, v.unitId));
}

export function useRunOnboardingChecks(companyId: string | null | undefined) {
  return useOnboardingStep(companyId, (v: { unitId: string }) => runOnboardingChecks(companyId as string, v.unitId));
}

export function useIssueOnboardingProductionCsid(companyId: string | null | undefined) {
  return useOnboardingStep(companyId, (v: { unitId: string }) => issueOnboardingProductionCsid(companyId as string, v.unitId));
}

export function useRenewProductionCsid(companyId: string | null | undefined) {
  return useOnboardingStep(companyId, (v: { unitId: string; otp: string }) => renewProductionCsid(companyId as string, v.unitId, v.otp));
}
