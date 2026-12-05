import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getKitchenAnalytics, type KitchenAnalyticsFilters } from "../api/kitchenAnalyticsApi";

// KDS Phase 3: one request per filter change (history does not change minute to minute: cached 5 minutes).
export function useKitchenAnalytics(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  filters: KitchenAnalyticsFilters,
  enabled = true,
) {
  return useQuery({
    queryKey: ["kitchen-analytics", companyId || "", branchId || "", filters] as const,
    queryFn: () => getKitchenAnalytics(companyId as string, branchId as string, filters),
    enabled: enabled && Boolean(companyId) && Boolean(branchId) && Boolean(filters.from) && Boolean(filters.to),
    staleTime: 5 * 60 * 1000,
    placeholderData: keepPreviousData,
  });
}
