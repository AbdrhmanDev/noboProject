import { useQuery } from "@tanstack/react-query";
import { useFeature } from "../../feature-flags/hooks/useFeatures";
import { FEATURE_ZATCA_PHASE2 } from "../../feature-flags/constants/featureCodes";
import { getOrderDocumentsCompliance } from "../api/complianceMonitoringApi";

export const orderComplianceQueryKey = (companyId: string, branchId: string, salesOrderId: string) =>
  ["compliance", "order", companyId, branchId, salesOrderId] as const;

// ZATCA monitoring (M1): the order's documents' ZATCA status, asked only while zatca.phase2 is enabled for the company.
export function useOrderCompliance(companyId?: string | null, branchId?: string | null, salesOrderId?: string | null, hasDocuments = true) {
  const { enabled } = useFeature(FEATURE_ZATCA_PHASE2);
  return useQuery({
    queryKey: orderComplianceQueryKey(companyId || "", branchId || "", salesOrderId || ""),
    queryFn: () => getOrderDocumentsCompliance(companyId!, branchId!, salesOrderId!),
    enabled: Boolean(enabled && hasDocuments && companyId && branchId && salesOrderId),
    staleTime: 15_000,
    retry: false,
  });
}
