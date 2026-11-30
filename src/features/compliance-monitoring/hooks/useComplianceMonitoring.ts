import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useFeature } from "../../feature-flags/hooks/useFeatures";
import { FEATURE_ZATCA_PHASE2 } from "../../feature-flags/constants/featureCodes";
import {
  getCompanyComplianceMonitoring,
  getComplianceAlertSummary,
  listCompanyComplianceProblems,
  listPlatformComplianceCompanies,
  listPlatformComplianceDocuments,
  type MonitoringFilters,
} from "../api/complianceMonitoringApi";

// ZATCA monitoring (M2). Every query waits for zatca.phase2; the server answers tracked = false for a company not on KSA Phase 2.
export const monitoringQueryKeys = {
  all: (companyId: string) => ["compliance", "monitoring", companyId] as const,
  company: (companyId: string, filters: MonitoringFilters) => ["compliance", "monitoring", companyId, "page", filters] as const,
  problems: (companyId: string, filters: object) => ["compliance", "monitoring", companyId, "problems", filters] as const,
  alerts: (companyId: string, branchId: string | null) => ["compliance", "monitoring", companyId, "alerts", branchId ?? "all"] as const,
};

export function useCompanyComplianceMonitoring(companyId: string | null | undefined, filters: MonitoringFilters, enabled = true) {
  const { enabled: feature } = useFeature(FEATURE_ZATCA_PHASE2);
  return useQuery({
    queryKey: monitoringQueryKeys.company(companyId || "", filters),
    queryFn: () => getCompanyComplianceMonitoring(companyId!, filters),
    enabled: Boolean(feature && enabled && companyId),
  });
}

export function useComplianceProblems(companyId: string | null | undefined, filters: MonitoringFilters & { badge?: string | null }, enabled = true) {
  const { enabled: feature } = useFeature(FEATURE_ZATCA_PHASE2);
  return useInfiniteQuery({
    queryKey: monitoringQueryKeys.problems(companyId || "", filters),
    queryFn: ({ pageParam }) => listCompanyComplianceProblems(companyId!, filters, pageParam),
    initialPageParam: null as { issuedAtUtc: string; invoiceId: string } | null,
    getNextPageParam: (last) => last.next,
    enabled: Boolean(feature && enabled && companyId),
  });
}

// The banners refresh every minute. branchId: the POS asks for its branch (a POS user without Compliance.Manage may only see that).
export function useComplianceAlerts(companyId: string | null | undefined, branchId: string | null, enabled = true) {
  const { enabled: feature } = useFeature(FEATURE_ZATCA_PHASE2);
  return useQuery({
    queryKey: monitoringQueryKeys.alerts(companyId || "", branchId),
    queryFn: () => getComplianceAlertSummary(companyId!, branchId),
    enabled: Boolean(feature && enabled && companyId),
    refetchInterval: 60_000,
    retry: false,
  });
}

// ---- M3: the platform overview (platform staff; no company flag -- the server lists Phase 2 companies only)
export function usePlatformComplianceCompanies(filters: { fromUtc: string; toUtc: string; search?: string }) {
  return useInfiniteQuery({
    queryKey: ["platform", "compliance", "monitoring", "companies", filters],
    queryFn: ({ pageParam }) => listPlatformComplianceCompanies(filters, pageParam),
    initialPageParam: null as { companyName: string; companyId: string } | null,
    getNextPageParam: (last) => last.next,
  });
}

export function usePlatformComplianceDocuments(filters: { fromUtc: string; toUtc: string; companyId?: string | null; badge?: string | null }) {
  return useInfiniteQuery({
    queryKey: ["platform", "compliance", "monitoring", "documents", filters],
    queryFn: ({ pageParam }) => listPlatformComplianceDocuments(filters, pageParam),
    initialPageParam: null as { issuedAtUtc: string; invoiceId: string } | null,
    getNextPageParam: (last) => last.next,
    retry: false,
  });
}
