import { useMemo, useState } from "react";
import { Activity, ShieldCheck } from "lucide-react";
import AppLayout from "../../../components/AppLayout";
import { ErrorState, LoadingState } from "../../../shared/components/ui";
import { formatDateTime } from "../../../shared/utils/formatters";
import { useI18n } from "../../../i18n/I18nContext";
import { PlatformAccessGate } from "../../platform/components/PlatformAccessGate";
import { PLATFORM_COMPANIES_VIEW } from "../../platform/constants/platformPermissions";
import { usePlatformComplianceCompanies, usePlatformComplianceDocuments } from "../hooks/useComplianceMonitoring";

// ZATCA monitoring (M3): the platform staff's overview. One row per KSA Phase 2 company (regime, branches onboarded, environments, certificate
// expiry with 30/7/1-day alerts, counts, late) and a drill-down documents list (company / status / date). No invoice lines, no secrets.
const RANGES = [7, 30, 90];
const PROBLEM_BADGES = ["PreparationFailed", "AcceptedWithWarnings", "Rejected", "Unresolved"];
const ALL_BADGES = ["Pending", "Reported", "Cleared", ...PROBLEM_BADGES];
const ALERT_TONE = { None: "text-muted", Due30: "text-amber-700 dark:text-amber-300", Due7: "text-orange-700 dark:text-orange-300", Due1: "text-rose-700 dark:text-rose-300", Expired: "text-rose-700 dark:text-rose-300" };

function rangeOf(days) {
  const to = new Date();
  to.setSeconds(0, 0);
  return { fromUtc: new Date(to.getTime() - days * 86_400_000).toISOString(), toUtc: to.toISOString() };
}

function Content() {
  const { t } = useI18n();
  const [days, setDays] = useState(30);
  const [search, setSearch] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [badge, setBadge] = useState("");
  const range = useMemo(() => rangeOf(days), [days]);
  const companies = usePlatformComplianceCompanies({ ...range, search: search.trim() || undefined });
  const documents = usePlatformComplianceDocuments({ ...range, companyId: companyId || null, badge: badge || null });
  const rows = companies.data?.pages.flatMap((page) => page.items) ?? [];
  const docs = documents.data?.pages.flatMap((page) => page.items) ?? [];
  const countOf = (row, name) => row.counts.find((c) => c.badge === name)?.count ?? 0;
  const badges = companyId ? ALL_BADGES : PROBLEM_BADGES;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {RANGES.map((value) => (
          <button key={value} type="button" onClick={() => setDays(value)}
            className={`h-8 rounded-lg border px-3 text-xs font-bold ${days === value ? "border-accent bg-accent text-white" : "border-line text-ink"}`}>
            {t("zatcaMonitoring.lastDays", { days: value })}
          </button>
        ))}
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("platformZatca.search")}
          className="h-8 rounded-lg border border-line bg-surface px-2 text-xs text-ink" />
      </div>

      <section className="rounded-xl border border-line bg-surface p-3">
        <h2 className="mb-2 text-sm font-bold text-ink">{t("platformZatca.companiesTitle")}</h2>
        {companies.isLoading ? <LoadingState label={t("zatcaMonitoring.loading")} /> : companies.isError ? (
          <ErrorState title={t("zatcaMonitoring.error")} message={companies.error?.message || ""} />
        ) : rows.length === 0 ? <p className="text-xs text-muted">{t("platformZatca.noCompanies")}</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-xs" data-testid="platform-zatca-companies">
              <thead className="text-muted">
                <tr className="border-b border-line">
                  <th className="py-2 text-start">{t("platformZatca.col.company")}</th>
                  <th className="py-2 text-start">{t("platformZatca.col.regime")}</th>
                  <th className="py-2 text-start">{t("platformZatca.col.branches")}</th>
                  <th className="py-2 text-start">{t("platformZatca.col.environment")}</th>
                  <th className="py-2 text-start">{t("platformZatca.col.certificate")}</th>
                  <th className="py-2 text-start">{t("zatcaMonitoring.total")}</th>
                  <th className="py-2 text-start">{t("zatcaStatus.badge.Rejected")}</th>
                  <th className="py-2 text-start">{t("zatcaStatus.badge.Unresolved")}</th>
                  <th className="py-2 text-start">{t("zatcaStatus.badge.PreparationFailed")}</th>
                  <th className="py-2 text-start">{t("zatcaStatus.late")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.companyId} className={`cursor-pointer border-b border-line/60 hover:bg-hover ${companyId === row.companyId ? "bg-hover" : ""}`}
                    onClick={() => { setCompanyId(companyId === row.companyId ? "" : row.companyId); setBadge(""); }}>
                    <td className="py-2 font-bold text-ink">{row.companyName}</td>
                    <td className="py-2">{row.billingRegime || "-"}</td>
                    <td className="py-2">{t("platformZatca.onboardedOf", { onboarded: row.onboardedBranches, total: row.activeBranches })}</td>
                    <td className="py-2">{row.environments.length ? row.environments.join(", ") : "-"}</td>
                    <td className={`py-2 font-bold ${ALERT_TONE[row.certificateAlert] || "text-muted"}`}>
                      {row.certificateExpiresAtUtc
                        ? `${formatDateTime(row.certificateExpiresAtUtc)} · ${row.certificateAlert === "Expired" ? t("zatcaAlerts.certificateExpired") : t("zatcaMonitoring.daysLeft", { days: row.certificateDaysLeft ?? 0 })}`
                        : "-"}
                    </td>
                    <td className="py-2">{row.total}</td>
                    <td className="py-2 text-rose-700 dark:text-rose-300">{countOf(row, "Rejected")}</td>
                    <td className="py-2 text-violet-700 dark:text-violet-300">{countOf(row, "Unresolved")}</td>
                    <td className="py-2 text-orange-700 dark:text-orange-300">{countOf(row, "PreparationFailed")}</td>
                    <td className="py-2 font-bold text-rose-700 dark:text-rose-300">{row.late}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {companies.hasNextPage && (
          <button type="button" onClick={() => companies.fetchNextPage()} disabled={companies.isFetchingNextPage}
            className="mt-2 h-8 w-full rounded-lg border border-line text-xs font-bold text-ink disabled:opacity-50">{t("zatcaMonitoring.loadMore")}</button>
        )}
      </section>

      <section className="rounded-xl border border-line bg-surface p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
            <Activity size={16} /> {t("platformZatca.documentsTitle")}
            {companyId && <span className="text-muted">· {rows.find((row) => row.companyId === companyId)?.companyName}</span>}
          </h2>
          <div className="flex flex-wrap gap-1">
            {["", ...badges].map((name) => (
              <button key={name || "all"} type="button" onClick={() => setBadge(name)}
                className={`h-7 rounded-full border px-2.5 text-[11px] font-bold ${badge === name ? "border-accent bg-accent text-white" : "border-line text-ink"}`}>
                {name ? t(`zatcaStatus.badge.${name}`) : t("zatcaMonitoring.allProblems")}
              </button>
            ))}
          </div>
        </div>
        {documents.isLoading ? <LoadingState label={t("zatcaMonitoring.loading")} /> : documents.isError ? (
          <ErrorState title={t("zatcaMonitoring.error")} message={documents.error?.message || ""} />
        ) : docs.length === 0 ? <p className="py-3 text-center text-xs text-muted">{t("zatcaMonitoring.problemsEmpty")}</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-xs" data-testid="platform-zatca-documents">
              <thead className="text-muted">
                <tr className="border-b border-line">
                  <th className="py-2 text-start">{t("platformZatca.col.company")}</th>
                  <th className="py-2 text-start">{t("zatcaMonitoring.col.invoice")}</th>
                  <th className="py-2 text-start">{t("zatcaMonitoring.col.branch")}</th>
                  <th className="py-2 text-start">{t("zatcaMonitoring.col.time")}</th>
                  <th className="py-2 text-start">{t("zatcaMonitoring.col.status")}</th>
                  <th className="py-2 text-start">{t("zatcaMonitoring.col.attempts")}</th>
                  <th className="py-2 text-start">{t("zatcaMonitoring.col.zatca")}</th>
                </tr>
              </thead>
              <tbody>
                {docs.map(({ companyName, document: doc }) => (
                  <tr key={doc.invoiceId} className="border-b border-line/60 align-top">
                    <td className="py-2">{companyName}</td>
                    <td className="py-2 font-bold" dir="ltr">{doc.invoiceNumber}</td>
                    <td className="py-2">{doc.branchName}</td>
                    <td className="py-2">{formatDateTime(doc.issuedAtUtc)}</td>
                    <td className="py-2">
                      {t(`zatcaStatus.badge.${doc.badge}`)}
                      {doc.isLate && <span className="ms-1 rounded-full bg-rose-600 px-1.5 text-[10px] text-white">{t("zatcaStatus.late")}</span>}
                      {doc.isSimulation && <span className="ms-1 text-[10px] text-muted">{t("zatcaStatus.simulation")}</span>}
                      {doc.handledAtUtc && <div className="text-[10px] text-emerald-700 dark:text-emerald-300">{t("zatcaMonitoring.handledInfo", { when: formatDateTime(doc.handledAtUtc), who: doc.handledBy || "-" })}</div>}
                    </td>
                    <td className="py-2">{doc.submissionAttempts}</td>
                    <td className="max-w-[340px] py-2" dir="auto">
                      {doc.code && <div className="font-bold" dir="ltr">{doc.code}</div>}
                      {doc.message && <div className="text-muted">{doc.message}</div>}
                      {doc.warnings?.map((warning) => <div key={warning} className="text-amber-700 dark:text-amber-300" dir="ltr">{warning}</div>)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {documents.hasNextPage && (
          <button type="button" onClick={() => documents.fetchNextPage()} disabled={documents.isFetchingNextPage}
            className="mt-2 h-8 w-full rounded-lg border border-line text-xs font-bold text-ink disabled:opacity-50">{t("zatcaMonitoring.loadMore")}</button>
        )}
      </section>
    </div>
  );
}

export function PlatformComplianceMonitoringPage() {
  const { t } = useI18n();
  return (
    <AppLayout>
      <main className="odoo-root space-y-3">
        <header className="rounded-xl border border-line bg-surface p-4">
          <div className="flex items-center gap-2 text-sm text-muted"><ShieldCheck size={16} className="text-accent" /> {t("nav.platform")}</div>
          <h1 className="mt-1 text-2xl font-black text-ink">{t("platformZatca.title")}</h1>
          <p className="mt-0.5 text-xs text-subtle">{t("platformZatca.subtitle")}</p>
        </header>
        <PlatformAccessGate requiredPermission={PLATFORM_COMPANIES_VIEW}>
          <Content />
        </PlatformAccessGate>
      </main>
    </AppLayout>
  );
}
