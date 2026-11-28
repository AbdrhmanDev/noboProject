import { useState } from "react";
import { Flag, ShieldCheck } from "lucide-react";
import AppLayout from "../../components/AppLayout";
import { ErrorState, LoadingState, StatusBadge } from "../../shared/components/ui";
import { formatDateTime } from "../../shared/utils/formatters";
import { useI18n } from "../../i18n/I18nContext";
import { PlatformAccessGate } from "../../features/platform/components/PlatformAccessGate";
import { PLATFORM_FEATURES_MANAGE } from "../../features/platform/constants/platformPermissions";
import { FeatureReasonDialog } from "../../features/feature-flags/components/FeatureReasonDialog";
import { FEATURE_STATES } from "../../features/feature-flags/constants/featureStates";
import { useFeatureChanges, usePlatformFeatures, useSetPlatformFeatureState } from "../../features/feature-flags/hooks/useFeatures";


// Platform -> Features (PLATFORM_OWNER: Platform.Features.Manage). The global state of every feature; per-company overrides live on each
// company page ("Modules & features"). Every change needs a reason and is audited.
function FeaturesContent() {
  const { t, lang } = useI18n();
  const featuresQuery = usePlatformFeatures();
  const changesQuery = useFeatureChanges({ take: 100 });
  const setState = useSetPlatformFeatureState();
  const [pending, setPending] = useState(null);
  const [error, setError] = useState("");

  if (featuresQuery.isLoading) return <LoadingState label={t("platform.loading")} />;
  if (featuresQuery.isError) return <ErrorState title={t("platform.error.title")} message={t("platform.error.message")} />;
  const features = featuresQuery.data ?? [];
  const nameOf = (feature) => (lang === "en" ? feature.nameEn : feature.nameAr);
  const byCode = Object.fromEntries(features.map((feature) => [feature.code, feature]));

  return (
    <div className="space-y-3">
      <section className="rounded-xl border border-line bg-surface p-3">
        <p className="mb-3 text-xs leading-5 text-subtle">{t("features.help")}</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-start text-subtle">
                <th className="pb-2 text-start font-medium">{t("features.col.feature")}</th>
                <th className="pb-2 text-start font-medium">{t("features.col.scope")}</th>
                <th className="pb-2 text-start font-medium">{t("features.col.state")}</th>
                <th className="pb-2 text-start font-medium">{t("features.col.overrides")}</th>
                <th className="pb-2 text-start font-medium">{t("features.col.host")}</th>
                <th className="pb-2 text-start font-medium">{t("features.col.updated")}</th>
              </tr>
            </thead>
            <tbody>
              {features.map((feature) => (
                <tr key={feature.code} className="border-t border-line align-top">
                  <td className="py-2.5">
                    <div className="font-bold text-ink">{nameOf(feature)}</div>
                    <div className="text-xs text-subtle" dir="ltr">{feature.code}</div>
                    <div className="text-xs text-muted">{feature.description}</div>
                  </td>
                  <td className="py-2.5 text-xs text-muted">{t(`features.scope.${feature.scope}`)}</td>
                  <td className="py-2.5">
                    <select
                      value={feature.state}
                      onChange={(event) => {
                        setError("");
                        setPending({ code: feature.code, state: event.target.value });
                      }}
                      className="h-9 rounded-lg border border-line bg-canvas px-2 text-sm text-ink"
                    >
                      {FEATURE_STATES.map((state) => (
                        <option key={state} value={state}>{t(`features.state.${state}`)}</option>
                      ))}
                    </select>
                    {feature.state !== feature.defaultState && (
                      <div className="mt-1 text-[11px] text-subtle">{t("features.default")}: {t(`features.state.${feature.defaultState}`)}</div>
                    )}
                  </td>
                  <td className="py-2.5 text-muted">{feature.scope === "Company" ? feature.overrideCount : "—"}</td>
                  <td className="py-2.5 text-xs">
                    {feature.requirement ? (
                      <StatusBadge tone={feature.hostSatisfied ? "success" : "danger"}>
                        {t(`features.requirement.${feature.requirement}`)}: {feature.hostSatisfied ? t("features.host.ok") : t("features.host.missing")}
                      </StatusBadge>
                    ) : "—"}
                  </td>
                  <td className="py-2.5 text-xs text-muted">{feature.updatedAtUtc ? formatDateTime(feature.updatedAtUtc) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-surface p-3">
        <h2 className="mb-2 text-sm font-black text-ink">{t("features.audit")}</h2>
        {(changesQuery.data ?? []).length === 0 ? (
          <p className="text-xs text-subtle">{t("features.auditEmpty")}</p>
        ) : (
          <ul className="space-y-1.5 text-xs">
            {changesQuery.data.map((change) => (
              <li key={change.id} className="flex flex-wrap gap-x-2 border-b border-line pb-1.5">
                <span className="text-subtle">{formatDateTime(change.changedAtUtc)}</span>
                <span className="font-bold text-ink">{byCode[change.featureCode] ? nameOf(byCode[change.featureCode]) : change.featureCode}</span>
                <span className="text-muted">
                  {t(`features.kind.${change.kind}`)}: {change.previousValue ?? "—"} → {change.newValue ?? "—"}
                  {change.companyId && <span dir="ltr"> ({change.companyId.slice(0, 8)})</span>}
                </span>
                <span className="text-ink">«{change.reason}»</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {pending && (
        <FeatureReasonDialog
          title={t("features.changeStateTitle", { name: byCode[pending.code] ? nameOf(byCode[pending.code]) : pending.code, state: t(`features.state.${pending.state}`) })}
          description={t(`features.stateHelp.${pending.state}`)}
          isPending={setState.isPending}
          error={error}
          onClose={() => setPending(null)}
          onConfirm={async (reason) => {
            try {
              await setState.mutateAsync({ code: pending.code, state: pending.state, reason });
              setPending(null);
            } catch (failure) {
              setError(failure?.message || t("platform.error.message"));
            }
          }}
        />
      )}
    </div>
  );
}

export default function PlatformFeaturesPage() {
  const { t } = useI18n();
  return (
    <AppLayout>
      <main className="odoo-root space-y-3" dir="rtl">
        <header className="rounded-xl border border-line bg-surface p-4 shadow-xl shadow-black/20">
          <div className="flex items-center gap-2 text-sm text-muted">
            <ShieldCheck size={16} className="text-accent" />
            {t("nav.platform")}
          </div>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-black text-ink"><Flag size={20} /> {t("features.title")}</h1>
          <p className="mt-0.5 text-xs text-subtle">{t("features.subtitle")}</p>
        </header>
        <PlatformAccessGate requiredPermission={PLATFORM_FEATURES_MANAGE}>
          <FeaturesContent />
        </PlatformAccessGate>
      </main>
    </AppLayout>
  );
}

