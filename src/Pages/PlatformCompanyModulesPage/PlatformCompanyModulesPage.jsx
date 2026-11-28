import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Boxes, Flag, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import AppLayout from "../../components/AppLayout";
import { ErrorState, LoadingState, StatusBadge } from "../../shared/components/ui";
import { useI18n } from "../../i18n/I18nContext";
import { PlatformAccessGate } from "../../features/platform/components/PlatformAccessGate";
import { ConfirmToggleEntitlementDialog } from "../../features/platform/components/ConfirmToggleEntitlementDialog";
import {
  useCurrentPlatformAccess,
  usePlatformCompanyDetails,
  usePlatformCompanyEntitlements,
  useSetPlatformCompanyEntitlement,
} from "../../features/platform/hooks/usePlatform";
import { PLATFORM_ENTITLEMENTS_MANAGE, PLATFORM_FEATURES_MANAGE } from "../../features/platform/constants/platformPermissions";
import { FeatureReasonDialog } from "../../features/feature-flags/components/FeatureReasonDialog";
import { usePlatformCompanyFeatures, useSetPlatformCompanyFeatureOverride } from "../../features/feature-flags/hooks/useFeatures";
import { STATE_TONE } from "../../features/feature-flags/constants/featureStates";
import { platformCompanyDetailsPath } from "../../utils/routes";

// "Modules & features": for ONE company, in one place, exactly what it can see -- its entitlements (what it bought: on/off, editable as
// on the entitlements page) and every feature flag (global state, this company's override, and the effective result for its users and
// for platform staff). Visible = feature AND entitlement AND permission.
function EntitlementsSection({ companyId, canManage }) {
  const { t } = useI18n();
  const query = usePlatformCompanyEntitlements(companyId);
  const setEntitlement = useSetPlatformCompanyEntitlement(companyId);
  const [pending, setPending] = useState(null);

  if (query.isLoading) return <LoadingState label={t("platform.loading")} />;
  if (query.isError) return <ErrorState title={t("platform.error.title")} message={t("platform.error.message")} />;
  const entitlements = query.data?.entitlements ?? [];

  return (
    <section className="rounded-xl border border-line bg-surface p-3">
      <h2 className="mb-1 flex items-center gap-2 text-sm font-black text-ink"><Boxes size={16} /> {t("modules.entitlementsTitle")}</h2>
      <p className="mb-3 text-xs text-subtle">{t("modules.entitlementsHelp")}</p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {entitlements.map((entitlement) => {
          const configuredOn = entitlement.configuredStatus === "Enabled";
          return (
            <li key={entitlement.code} className={`flex items-center justify-between gap-2 rounded-lg border border-line p-2 ${entitlement.parentCode ? "ms-4" : ""}`}>
              <span className="text-sm">
                <span className="font-bold text-ink" dir="ltr">{entitlement.code}</span>
                {!entitlement.effectiveEnabled && configuredOn && <span className="ms-2 text-[11px] text-warning">{t("platform.entitlements.unavailableParentOff")}</span>}
              </span>
              <span className="flex items-center gap-2">
                <StatusBadge tone={entitlement.effectiveEnabled ? "success" : "neutral"}>
                  {entitlement.effectiveEnabled ? t("modules.on") : t("modules.off")}
                </StatusBadge>
                {canManage && entitlement.implemented && (
                  <button
                    type="button"
                    onClick={() => setPending({ entitlement, nextEnabled: !configuredOn })}
                    className="h-8 rounded-lg border border-line px-2 text-xs font-bold text-ink hover:bg-hover"
                  >
                    {configuredOn ? t("modules.disable") : t("modules.enable")}
                  </button>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {pending && (
        <ConfirmToggleEntitlementDialog
          entitlement={pending.entitlement}
          nextEnabled={pending.nextEnabled}
          isPending={setEntitlement.isPending}
          onClose={() => setPending(null)}
          onConfirm={async () => {
            try {
              await setEntitlement.mutateAsync({ entitlementCode: pending.entitlement.code, payload: { enabled: pending.nextEnabled } });
              setPending(null);
            } catch (error) {
              toast.error(error?.message || t("platform.error.message"));
            }
          }}
        />
      )}
    </section>
  );
}

function FeaturesSection({ companyId }) {
  const { t, lang } = useI18n();
  const query = usePlatformCompanyFeatures(companyId);
  const setOverride = useSetPlatformCompanyFeatureOverride(companyId);
  const [pending, setPending] = useState(null);
  const [error, setError] = useState("");

  if (query.isLoading) return <LoadingState label={t("platform.loading")} />;
  if (query.isError) return <ErrorState title={t("platform.error.title")} message={t("platform.error.message")} />;
  const features = query.data ?? [];
  const nameOf = (feature) => (lang === "en" ? feature.nameEn : feature.nameAr);

  return (
    <section className="rounded-xl border border-line bg-surface p-3">
      <h2 className="mb-1 flex items-center gap-2 text-sm font-black text-ink"><Flag size={16} /> {t("modules.featuresTitle")}</h2>
      <p className="mb-3 text-xs text-subtle">{t("modules.featuresHelp")}</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-start text-subtle">
              <th className="pb-2 text-start font-medium">{t("features.col.feature")}</th>
              <th className="pb-2 text-start font-medium">{t("features.col.state")}</th>
              <th className="pb-2 text-start font-medium">{t("modules.override")}</th>
              <th className="pb-2 text-start font-medium">{t("modules.forUsers")}</th>
              <th className="pb-2 text-start font-medium">{t("modules.forStaff")}</th>
            </tr>
          </thead>
          <tbody>
            {features.map((feature) => (
              <tr key={feature.code} className="border-t border-line align-top">
                <td className="py-2">
                  <div className="font-bold text-ink">{nameOf(feature)}</div>
                  <div className="text-xs text-subtle" dir="ltr">{feature.code}</div>
                  {!feature.hostSatisfied && <div className="text-[11px] text-danger">{t("modules.hostMissing")}</div>}
                </td>
                <td className="py-2"><StatusBadge tone={STATE_TONE[feature.state]}>{t(`features.state.${feature.state}`)}</StatusBadge></td>
                <td className="py-2">
                  {feature.scope === "Company" ? (
                    <>
                      <select
                        value={feature.override ?? ""}
                        onChange={(event) => {
                          setError("");
                          setPending({ code: feature.code, name: nameOf(feature), mode: event.target.value || null });
                        }}
                        className="h-8 rounded-lg border border-line bg-canvas px-2 text-xs text-ink"
                      >
                        <option value="">{t("modules.noOverride")}</option>
                        <option value="ForceOn">{t("modules.forceOn")}</option>
                        <option value="ForceOff">{t("modules.forceOff")}</option>
                      </select>
                      {feature.overrideReason && <div className="mt-1 max-w-[16rem] text-[11px] text-subtle">«{feature.overrideReason}»</div>}
                    </>
                  ) : (
                    <span className="text-xs text-subtle">{t("features.scope.Platform")}</span>
                  )}
                </td>
                <td className="py-2"><StatusBadge tone={feature.enabledForCompanyUsers ? "success" : "neutral"}>{feature.enabledForCompanyUsers ? t("modules.on") : t("modules.off")}</StatusBadge></td>
                <td className="py-2"><StatusBadge tone={feature.enabledForPlatformStaff ? "success" : "neutral"}>{feature.enabledForPlatformStaff ? t("modules.on") : t("modules.off")}</StatusBadge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pending && (
        <FeatureReasonDialog
          title={t("modules.overrideTitle", { name: pending.name, mode: pending.mode ? t(`modules.${pending.mode === "ForceOn" ? "forceOn" : "forceOff"}`) : t("modules.noOverride") })}
          isPending={setOverride.isPending}
          error={error}
          onClose={() => setPending(null)}
          onConfirm={async (reason) => {
            try {
              await setOverride.mutateAsync({ code: pending.code, mode: pending.mode, reason });
              setPending(null);
            } catch (failure) {
              setError(failure?.message || t("platform.error.message"));
            }
          }}
        />
      )}
    </section>
  );
}

export default function PlatformCompanyModulesPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { companyId } = useParams();
  const accessQuery = useCurrentPlatformAccess();
  const permissions = accessQuery.data?.permissions || [];
  const details = usePlatformCompanyDetails(companyId);

  return (
    <AppLayout>
      <main className="odoo-root space-y-3" dir="rtl">
        <header className="rounded-xl border border-line bg-surface p-4 shadow-xl shadow-black/20">
          <button type="button" onClick={() => navigate(platformCompanyDetailsPath(companyId))} className="mb-2 flex items-center gap-1 text-xs font-bold text-accent">
            <ArrowLeft size={14} /> {details.data?.legalName || t("platform.details.backToCompanies")}
          </button>
          <div className="flex items-center gap-2 text-sm text-muted"><ShieldCheck size={16} className="text-accent" /> {t("nav.platform")}</div>
          <h1 className="mt-1 text-2xl font-black text-ink">{t("modules.title")}</h1>
          <p className="mt-0.5 text-xs text-subtle">{t("modules.subtitle")}</p>
        </header>
        <PlatformAccessGate requiredPermission={PLATFORM_FEATURES_MANAGE}>
          <EntitlementsSection companyId={companyId} canManage={permissions.includes(PLATFORM_ENTITLEMENTS_MANAGE)} />
          <FeaturesSection companyId={companyId} />
        </PlatformAccessGate>
      </main>
    </AppLayout>
  );
}
