import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../auth/hooks/useAuth";
import { useCompany } from "../../companies/context/CompanyContext";
import {
  getMyFeatures,
  getPlatformCompanyFeatures,
  listFeatureChanges,
  listPlatformFeatures,
  setPlatformCompanyFeatureOverride,
  setPlatformFeatureState,
  type FeatureState,
} from "../api/featuresApi";

// Keyed by user AND company: flags of one user or company are never served to another (the whole cache is also cleared whenever the
// signed-in user changes, see AuthProvider).
export const featureQueryKeys = {
  mine: (userId: string, companyId: string | null) => ["features", "me", userId, companyId ?? "none"] as const,
  platform: ["platform", "features"] as const,
  company: (companyId: string) => ["platform", "features", "company", companyId] as const,
  changes: (filters: object) => ["platform", "features", "changes", filters] as const,
};

export function useMyFeatures() {
  const { user } = useAuth();
  const { currentCompanyId } = useCompany();
  const query = useQuery({
    queryKey: featureQueryKeys.mine(user?.userId ?? "anonymous", currentCompanyId ?? null),
    queryFn: () => getMyFeatures(currentCompanyId ?? null),
    enabled: Boolean(user?.userId),
    staleTime: 60 * 1000,
  });
  const enabled = new Set(query.data?.enabled ?? []);
  return { isLoading: query.isLoading, isError: query.isError, isEnabled: (code: string) => enabled.has(code) };
}

// Hidden while loading (a gated item never flashes in and out); `isLoading` lets a route show a loader instead.
export function useFeature(code: string | null | undefined) {
  const features = useMyFeatures();
  return { enabled: !code || features.isEnabled(code), isLoading: Boolean(code) && features.isLoading };
}

// ---- PLATFORM_OWNER

export function usePlatformFeatures(enabled = true) {
  return useQuery({ queryKey: featureQueryKeys.platform, queryFn: listPlatformFeatures, enabled });
}

export function useSetPlatformFeatureState() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (v: { code: string; state: FeatureState; reason: string }) => setPlatformFeatureState(v.code, v.state, v.reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["features"] });
      queryClient.invalidateQueries({ queryKey: featureQueryKeys.platform });
    },
  });
}

export function usePlatformCompanyFeatures(companyId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: featureQueryKeys.company(companyId || ""),
    queryFn: () => getPlatformCompanyFeatures(companyId as string),
    enabled: Boolean(companyId) && enabled,
  });
}

export function useSetPlatformCompanyFeatureOverride(companyId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (v: { code: string; mode: "ForceOn" | "ForceOff" | null; reason: string }) =>
      setPlatformCompanyFeatureOverride(v.code, companyId as string, v.mode, v.reason),
    onSuccess: (data) => {
      queryClient.setQueryData(featureQueryKeys.company(companyId || ""), data);
      queryClient.invalidateQueries({ queryKey: ["features"] });
      queryClient.invalidateQueries({ queryKey: featureQueryKeys.platform });
    },
  });
}

export function useFeatureChanges(filters: { code?: string; companyId?: string; take?: number }, enabled = true) {
  return useQuery({ queryKey: featureQueryKeys.changes(filters), queryFn: () => listFeatureChanges(filters), enabled });
}
