import { Building2, ClipboardCheck, Contact, Handshake, HeartPulse, Headset, ReceiptText, TrendingUp, Workflow } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { useCurrentPlatformAccess } from "../../platform/hooks/usePlatform";
import { PLATFORM_REGISTRATIONS_VIEW } from "../../platform/constants/platformPermissions";
import { ROUTES } from "../../../utils/routes";
import { NavGroup } from "../../../components/NavGroup";
import { useFeature } from "../../feature-flags/hooks/useFeatures";
import { FEATURE_CRM } from "../../feature-flags/constants/featureCodes";

// NOBO's own CRM, for selling NOBO to businesses: like PlatformNavGroup it is NOT tenant navigation
// and is visible to platform staff only. Items run in the order of the customer journey, after the
// existing customers ("Customers") and the prospective ones ("Leads").
export function CrmNavGroup({ activePath, navigate, variant = "desktop", collapsed = false }) {
  const { t } = useI18n();
  const accessQuery = useCurrentPlatformAccess();
  const isPlatformStaff = Boolean(accessQuery.data?.isPlatformStaff);
  const canViewRegistrations = (accessQuery.data?.permissions || []).includes(PLATFORM_REGISTRATIONS_VIEW);
  // CRM pages run on sample data: they need the crm feature flag (Internal today) on top of platform staff access.
  const crm = useFeature(FEATURE_CRM);
  const crmOn = crm.enabled && !crm.isLoading;

  const items = [
    { to: ROUTES.PLATFORM_COMPANIES, labelKey: "nav.platformCustomers", icon: Building2, visible: isPlatformStaff },
    { to: ROUTES.CRM_LEADS, labelKey: "nav.crmLeads", icon: Contact, visible: isPlatformStaff && crmOn },
    { to: ROUTES.CRM_DEALS, labelKey: "nav.crmDeals", icon: Handshake, visible: isPlatformStaff && crmOn },
    { to: ROUTES.CRM_REGISTRATION_PIPELINE, labelKey: "nav.crmRegistrationPipeline", icon: Workflow, visible: canViewRegistrations && crmOn },
    { to: ROUTES.CRM_ONBOARDING, labelKey: "nav.crmOnboarding", icon: ClipboardCheck, visible: isPlatformStaff && crmOn },
    { to: ROUTES.CRM_HEALTH, labelKey: "nav.crmHealth", icon: HeartPulse, visible: isPlatformStaff && crmOn },
    { to: ROUTES.CRM_SUBSCRIPTIONS, labelKey: "nav.crmSubscriptions", icon: ReceiptText, visible: isPlatformStaff && crmOn },
    { to: ROUTES.CRM_UPSELL, labelKey: "nav.crmUpsell", icon: TrendingUp, visible: isPlatformStaff && crmOn },
    // Support tickets live in the sidebar's own "Support" section (SupportNavItems).
  ];

  if (variant === "mobile") {
    const target = items.find((item) => item.visible);
    if (!target) return null;

    const isActive = items.some((item) => item.visible && item.to === activePath);
    return (
      <button
        type="button"
        onClick={() => navigate(target.to)}
        className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
          isActive ? "border-blue-400/50 bg-blue-500/20 text-white" : "border-white/10 bg-white/5 text-gray-300"
        }`}
      >
        <Headset size={14} />
        {t("nav.crm")}
      </button>
    );
  }

  return <NavGroup icon={Headset} labelKey="nav.crm" activePath={activePath} navigate={navigate} items={items} collapsed={collapsed} />;
}
