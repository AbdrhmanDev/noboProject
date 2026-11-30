import { ClipboardList, Flag, LayoutDashboard, ShieldAlert, ShieldCheck, Users } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { useCurrentPlatformAccess } from "../hooks/usePlatform";
import { PLATFORM_COMPANIES_VIEW, PLATFORM_FEATURES_MANAGE, PLATFORM_REGISTRATIONS_VIEW, PLATFORM_STAFF_VIEW } from "../constants/platformPermissions";
import { ROUTES } from "../../../utils/routes";
import { NavGroup } from "../../../components/NavGroup";

// NOT tenant navigation -- unlike every other NavGroup in this app, this one does NOT depend on
// currentCompanyId at all (a NOBO staff member does not need any company selected, or even any
// CompanyMembership, to use the Control Plane). Visibility is gated purely on platform staff
// status/permissions; a normal Company user (including a Company Owner) never sees any of this.
export function PlatformNavGroup({ activePath, navigate, variant = "desktop", collapsed = false }) {
  const { t } = useI18n();
  const accessQuery = useCurrentPlatformAccess();
  const isPlatformStaff = Boolean(accessQuery.data?.isPlatformStaff);
  const canViewStaff = (accessQuery.data?.permissions || []).includes(PLATFORM_STAFF_VIEW);
  const canViewRegistrations = (accessQuery.data?.permissions || []).includes(PLATFORM_REGISTRATIONS_VIEW);
  const canManageFeatures = (accessQuery.data?.permissions || []).includes(PLATFORM_FEATURES_MANAGE);
  const canViewCompanies = (accessQuery.data?.permissions || []).includes(PLATFORM_COMPANIES_VIEW);

  // Overview uses the same PLATFORM_COMPANIES_VIEW-backed data as before (Customers moved to CrmNavGroup) -- gated on bare
  // platform staff status, same as the pre-existing Companies item was, not a new permission.
  const items = [
    {
      to: ROUTES.PLATFORM_OVERVIEW,
      labelKey: "nav.platformOverview",
      icon: LayoutDashboard,
      visible: isPlatformStaff,
    },
    {
      to: ROUTES.PLATFORM_STAFF,
      labelKey: "nav.platformStaff",
      icon: Users,
      visible: canViewStaff,
    },
    {
      to: ROUTES.PLATFORM_REGISTRATIONS,
      labelKey: "nav.platformRegistrations",
      icon: ClipboardList,
      visible: canViewRegistrations,
    },
    {
      // ZATCA monitoring (M3): per-company ZATCA overview and drill-down
      to: ROUTES.PLATFORM_COMPLIANCE_MONITORING,
      labelKey: "nav.platformZatca",
      icon: ShieldAlert,
      visible: canViewCompanies,
    },
    {
      to: ROUTES.PLATFORM_FEATURES,
      labelKey: "nav.platformFeatures",
      icon: Flag,
      visible: canManageFeatures,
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
        <ShieldCheck size={14} />
        {t("nav.platform")}
      </button>
    );
  }

  return (
    <NavGroup
      icon={ShieldCheck}
      labelKey="nav.platform"
      activePath={activePath}
      navigate={navigate}
      items={items}
      collapsed={collapsed}
    />
  );
}
