import { BarChart3, ChefHat, Flame, Settings } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { useCompany } from "../../companies/context/CompanyContext";
import { useEntitlements, useHasPermission } from "../../companies/hooks/useCompanies";
import { ENTITLEMENT_RESTAURANT_KITCHEN } from "../../companies/constants/entitlementCodes";
import { ROUTES } from "../../../utils/routes";
import { NavGroup } from "../../../components/NavGroup";
import { useFeature } from "../../feature-flags/hooks/useFeatures";
import { FEATURE_KITCHEN_ANALYTICS } from "../../feature-flags/constants/featureCodes";

const KITCHEN_VIEW_PERMISSION = "Kitchen.View";
const KITCHEN_MANAGE_PERMISSION = "Kitchen.Manage";
const KITCHEN_ANALYTICS_PERMISSION = "Kitchen.Analytics";

// Kitchen now has its own standalone backend boundary (RESTAURANT.KITCHEN -- see
// CreateKitchenStationHandler and friends), not just indirect protection via the RESTAURANT root,
// so nav visibility checks the capability directly rather than the root app.
export function KitchenNavGroup({ activePath, navigate, variant = "desktop", collapsed = false }) {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const viewPermissionQuery = useHasPermission(currentCompanyId, KITCHEN_VIEW_PERMISSION);
  const managePermissionQuery = useHasPermission(currentCompanyId, KITCHEN_MANAGE_PERMISSION);
  const analyticsPermissionQuery = useHasPermission(currentCompanyId, KITCHEN_ANALYTICS_PERMISSION);
  const analyticsFeature = useFeature(FEATURE_KITCHEN_ANALYTICS);
  const { hasCapability } = useEntitlements(currentCompanyId);
  const companyOwnsKitchen = hasCapability(ENTITLEMENT_RESTAURANT_KITCHEN);

  const canViewOperations =
    Boolean(currentCompanyId) && companyOwnsKitchen && viewPermissionQuery.hasPermission;
  const canViewConfiguration =
    Boolean(currentCompanyId) && companyOwnsKitchen && managePermissionQuery.hasPermission;
  // KDS Phase 3: behind the kitchen.analytics flag (Internal) and Kitchen.Analytics
  const canViewAnalytics =
    Boolean(currentCompanyId) && companyOwnsKitchen && analyticsFeature.enabled && !analyticsFeature.isLoading &&
    analyticsPermissionQuery.hasPermission;

  const items = [
    {
      to: ROUTES.KITCHEN,
      labelKey: "nav.kitchenOperations",
      icon: Flame,
      visible: canViewOperations,
    },
    {
      to: ROUTES.KITCHEN_ANALYTICS,
      labelKey: "nav.kitchenAnalytics",
      icon: BarChart3,
      visible: canViewAnalytics,
    },
    {
      to: ROUTES.KITCHEN_ADMIN,
      labelKey: "nav.kitchenConfiguration",
      icon: Settings,
      visible: canViewConfiguration,
    },
  ];

  if (variant === "mobile") {
    const target = items.find((item) => item.visible);
    if (!target) return null;

    const isActive = activePath === target.to;
    return (
      <button
        type="button"
        onClick={() => navigate(target.to)}
        className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
          isActive ? "border-blue-400/50 bg-blue-500/20 text-white" : "border-white/10 bg-white/5 text-gray-300"
        }`}
      >
        <ChefHat size={14} />
        {t("nav.kitchen")}
      </button>
    );
  }

  return (
    <NavGroup
      icon={ChefHat}
      labelKey="nav.kitchen"
      activePath={activePath}
      navigate={navigate}
      items={items}
      shortcutAction="navigation.kitchen"
      collapsed={collapsed}
    />
  );
}
