import { httpClient } from "../../../shared/api/httpClient";

export type MyFeatures = { companyId: string | null; enabled: string[] };

export type FeatureState = "Off" | "Internal" | "Selected" | "Everyone";

export type PlatformFeature = {
  code: string;
  nameAr: string;
  nameEn: string;
  description: string;
  scope: "Company" | "Platform";
  state: FeatureState;
  defaultState: FeatureState;
  requirement: string | null;
  hostSatisfied: boolean;
  overrideCount: number;
  updatedAtUtc: string | null;
};

export type CompanyFeature = {
  code: string;
  nameAr: string;
  nameEn: string;
  scope: "Company" | "Platform";
  state: FeatureState;
  override: "ForceOn" | "ForceOff" | null;
  overrideReason: string | null;
  overrideSetAtUtc: string | null;
  hostSatisfied: boolean;
  enabledForCompanyUsers: boolean;
  enabledForPlatformStaff: boolean;
};

export type FeatureChange = {
  id: string;
  featureCode: string;
  companyId: string | null;
  kind: "StateChanged" | "OverrideSet" | "OverrideRemoved";
  previousValue: string | null;
  newValue: string | null;
  reason: string;
  changedByUserId: string;
  changedAtUtc: string;
};

// The frontend's single source for feature flags (evaluated on the server, host configuration included).
export async function getMyFeatures(companyId: string | null) {
  const response = await httpClient.get<MyFeatures>("/api/me/features", { params: companyId ? { companyId } : undefined });
  return response.data;
}

// ---- PLATFORM_OWNER (Platform.Features.Manage)

export async function listPlatformFeatures() {
  return (await httpClient.get<PlatformFeature[]>("/api/platform/features")).data;
}

export async function setPlatformFeatureState(code: string, state: FeatureState, reason: string) {
  return (await httpClient.put<PlatformFeature>(`/api/platform/features/${encodeURIComponent(code)}/state`, { state, reason })).data;
}

export async function getPlatformCompanyFeatures(companyId: string) {
  return (await httpClient.get<CompanyFeature[]>(`/api/platform/features/companies/${companyId}`)).data;
}

// mode null removes the override.
export async function setPlatformCompanyFeatureOverride(code: string, companyId: string, mode: "ForceOn" | "ForceOff" | null, reason: string) {
  return (await httpClient.put<CompanyFeature[]>(`/api/platform/features/${encodeURIComponent(code)}/companies/${companyId}`, { mode, reason })).data;
}

export async function listFeatureChanges(filters: { code?: string; companyId?: string; take?: number } = {}) {
  return (await httpClient.get<FeatureChange[]>("/api/platform/features/changes", { params: filters })).data;
}
