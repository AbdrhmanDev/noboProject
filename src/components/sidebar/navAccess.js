import { useCompany } from "../../features/companies/context/CompanyContext";
import {
  hasEffectivePermission,
  isEntitlementEnabled,
  useCompanyEntitlements,
  useCompanyPermissions,
} from "../../features/companies/hooks/useCompanies";
import { useMyFeatures } from "../../features/feature-flags/hooks/useFeatures";
import { useCurrentPlatformAccess } from "../../features/platform/hooks/usePlatform";

// Everything the navigation needs to decide what a user sees, read once: the current company, the user's
// effective permissions in it, the company's entitlements, the user's feature flags and the user's platform
// (NOBO staff) access. Nothing is stored here -- every value comes straight from the query cache, which
// AuthProvider clears whenever the signed-in user changes, so a new login never sees the previous user's menu.
export function buildNavAccess({ companyId, permissions, entitlements, features, platform }) {
  return {
    companyId: companyId || null,
    hasCompany: Boolean(companyId),
    isOwner: Boolean(permissions?.isOwner),
    salesOrderVisibilityScope: permissions?.salesOrderVisibilityScope,
    hasPermission: (permission) => hasEffectivePermission(permissions, permission),
    hasEntitlement: (code) => isEntitlementEnabled(entitlements, code),
    // Same rule as useFeature(): a gated item stays hidden while the flags are still loading.
    featureOn: (code) => !code || (features.isEnabled(code) && !features.isLoading),
    isPlatformStaff: Boolean(platform?.isPlatformStaff),
    hasPlatformPermission: (permission) => (platform?.permissions || []).includes(permission),
  };
}

export function useNavAccess() {
  const { currentCompanyId } = useCompany();
  const permissionQuery = useCompanyPermissions(currentCompanyId);
  const entitlementQuery = useCompanyEntitlements(currentCompanyId);
  const features = useMyFeatures();
  const platformQuery = useCurrentPlatformAccess();
  return buildNavAccess({
    companyId: currentCompanyId,
    permissions: permissionQuery.data,
    entitlements: entitlementQuery.data,
    features,
    platform: platformQuery.data,
  });
}

// A plain NAV_ITEMS entry (utils/navItems): company selected AND any of its permissions AND its entitlement
// AND its feature flag, and not hidden for a member limited to their own sales orders.
export function isNavItemVisible(item, access) {
  const requiredPermissions = item.permissions || (item.permission ? [item.permission] : []);
  const hasEntitlement = !item.entitlement || access.hasEntitlement(item.entitlement);
  const hasPermission = requiredPermissions.length === 0 || requiredPermissions.some((permission) => access.hasPermission(permission));
  const hiddenForOwnScope = Boolean(item.hideWhenOwnSalesScope) && access.salesOrderVisibilityScope === "Own";
  return access.hasCompany && hasPermission && hasEntitlement && !hiddenForOwnScope && access.featureOn(item.feature);
}
