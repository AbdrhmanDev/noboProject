import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Activity } from "lucide-react";
import AppLayout from "../../../components/AppLayout";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "../../../shared/components/ui";
import { formatDateTime } from "../../../shared/utils/formatters";
import { useI18n } from "../../../i18n/I18nContext";
import { useCompany } from "../../companies/context/CompanyContext";
import { useHasPermission } from "../../companies/hooks/useCompanies";
import { useMyBranches } from "../../branches/hooks/useBranches";
import { COMPLIANCE_MANAGE_PERMISSION } from "../../authorization/constants/applicationPermissions";
import { useOnboardingOverview } from "../../compliance-settings/hooks/useCompanyCompliance";
import { ROUTES, salesOrderDetailsPath } from "../../../utils/routes";
import { monitoringQueryKeys, useCompanyComplianceMonitoring, useComplianceProblems } from "../hooks/useComplianceMonitoring";
import { markComplianceDocumentHandled } from "../api/complianceMonitoringApi";

// ZATCA monitoring (M2): the company's ZATCA page (Compliance.Manage, zatca.phase2). Counts per status for a range, the late Simplified
// documents (past 24h), the paged problem list (failed / warnings / rejected / unresolved) and each branch's certificate expiry.
const BADGES = ["Pending", "PreparationFailed", "Reported", "Cleared", "AcceptedWithWarnings", "Rejected", "Unresolved"];
const PROBLEM_BADGES = ["PreparationFailed", "AcceptedWithWarnings", "Rejected", "Unresolved"];
const RANGES = [7, 30, 90];
const BADGE_TONE = {
  Pending: "text-sky-700 dark:text-sky-300",
  PreparationFailed: "text-orange-700 dark:text-orange-300",
  Reported: "text-emerald-700 dark:text-emerald-300",
  Cleared: "text-emerald-700 dark:text-emerald-300",
  AcceptedWithWarnings: "text-amber-700 dark:text-amber-300",
  Rejected: "text-rose-700 dark:text-rose-300",
  Unresolved: "text-violet-700 dark:text-violet-300",
};
const ALERT_TONE = { None: "text-muted", Due30: "text-amber-700 dark:text-amber-300", Due7: "text-orange-700 dark:text-orange-300", Due1: "text-rose-700 dark:text-rose-300", Expired: "text-rose-700 dark:text-rose-300" };

function rangeOf(days) {
  const to = new Date();
  to.setSeconds(0, 0);
  const from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000);
  return { fromUtc: from.toISOString(), toUtc: to.toISOString() };
}

// "Mark as handled" for a rejected document: a required note, then the row shows when and why (and the banner stops counting it).
function MarkHandled({ companyId, item, t }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (item.handledAtUtc) {
    return (
      <div className="mt-1 text-[11px] text-emerald-700 dark:text-emerald-300" data-testid="handled-info">
        {t("zatcaMonitoring.handledInfo", { when: formatDateTime(item.handledAtUtc), who: item.handledBy || "-" })}
        {item.handledNote && <div className="text-muted" dir="auto">{item.handledNote}</div>}
      </div>
    );
  }
  if (!item.canMarkHandled) return null;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-1 h-7 rounded-lg border border-line px-2 text-[11px] font-bold text-ink hover:bg-hover">
        {t("zatcaMonitoring.markHandled")}
      </button>
    );
  }
  const submit = async () => {
    if (!note.trim()) return setError(t("zatcaMonitoring.noteRequired"));
    setBusy(true);
    setError("");
    try {
      await markComplianceDocumentHandled(companyId, item.invoiceId, note.trim());
      queryClient.invalidateQueries({ queryKey: monitoringQueryKeys.all(companyId) });
    } catch (failure) {
      setError(failure?.message || t("zatcaMonitoring.markHandledFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-1 space-y-1">
      <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder={t("zatcaMonitoring.notePlaceholder")}
        className="h-14 w-full min-w-[220px] rounded-lg border border-line bg-surface p-2 text-[11px] text-ink" />
      <div className="flex gap-1">
        <button type="button" disabled={busy} onClick={submit} className="h-7 rounded-lg bg-accent px-2 text-[11px] font-bold text-white disabled:opacity-50">{t("zatcaMonitoring.confirmHandled")}</button>
        <button type="button" onClick={() => setOpen(false)} className="h-7 rounded-lg border border-line px-2 text-[11px] text-ink">{t("zatcaStatus.close")}</button>
      </div>
      {error && <div className="text-[11px] text-rose-700 dark:text-rose-300">{error}</div>}
    </div>
  );
}

function DocumentTable({ items, t, emptyText, companyId }) {
  if (!items?.length) return <p className="py-3 text-center text-xs text-muted">{emptyText}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-xs">
        <thead className="text-muted">
          <tr className="border-b border-line text-start">
            <th className="py-2 text-start">{t("zatcaMonitoring.col.invoice")}</th>
            <th className="py-2 text-start">{t("zatcaMonitoring.col.branch")}</th>
            <th className="py-2 text-start">{t("zatcaMonitoring.col.time")}</th>
            <th className="py-2 text-start">{t("zatcaMonitoring.col.status")}</th>
            <th className="py-2 text-start">{t("zatcaMonitoring.col.attempts")}</th>
            <th className="py-2 text-start">{t("zatcaMonitoring.col.zatca")}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.invoiceId} className="border-b border-line/60 align-top">
              <td className="py-2">
                <Link to={salesOrderDetailsPath(item.salesOrderId)} className="font-bold text-accent hover:underline" dir="ltr">{item.invoiceNumber}</Link>
                <div className="text-[11px] text-subtle">{t(`salesOrders.invoice.type.${item.invoiceType}`)}</div>
              </td>
              <td className="py-2">{item.branchName}</td>
              <td className="py-2">{formatDateTime(item.issuedAtUtc)}</td>
              <td className="py-2">
                <span className={`font-bold ${BADGE_TONE[item.badge] || ""}`}>{t(`zatcaStatus.badge.${item.badge}`)}</span>
                {item.isLate && <span className="ms-1 rounded-full bg-rose-600 px-1.5 text-[10px] text-white">{t("zatcaStatus.late")}</span>}
                {item.isSimulation && <span className="ms-1 text-[10px] text-muted">{t("zatcaStatus.simulation")}</span>}
              </td>
              <td className="py-2">{item.submissionAttempts}</td>
              <td className="max-w-[360px] py-2" dir="auto">
                {item.code && <div className="font-bold" dir="ltr">{item.code}</div>}
                {item.message && <div className="text-muted">{item.message}</div>}
                {item.warnings?.map((warning) => <div key={warning} className="text-amber-700 dark:text-amber-300" dir="ltr">{warning}</div>)}
                {companyId && <MarkHandled companyId={companyId} item={item} t={t} />}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ComplianceMonitoringPage() {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const permission = useHasPermission(currentCompanyId, COMPLIANCE_MANAGE_PERMISSION);
  const canManage = permission.hasPermission;
  const branches = useMyBranches(currentCompanyId, canManage);

  const [days, setDays] = useState(30);
  const [branchId, setBranchId] = useState("");
  const [badge, setBadge] = useState("");
  const range = useMemo(() => rangeOf(days), [days]);
  const filters = useMemo(() => ({ ...range, branchId: branchId || null }), [range, branchId]);

  const page = useCompanyComplianceMonitoring(currentCompanyId, filters, canManage);
  const problems = useComplianceProblems(currentCompanyId, { ...filters, badge: badge || null }, canManage && Boolean(page.data?.tracked));
  const overview = useOnboardingOverview(currentCompanyId, canManage && Boolean(page.data?.tracked));
  const certificateRows = (overview.data?.branches ?? []).filter((row) => !branchId || row.branchId === branchId);
  const countOf = (name) => page.data?.counts.find((c) => c.badge === name)?.count ?? 0;
  const problemItems = problems.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <AppLayout activePath={ROUTES.COMPLIANCE_MONITORING}>
      <div className="space-y-4">
        <PageHeader title={t("zatcaMonitoring.title")} />
        {permission.isLoading || page.isLoading ? (
          <LoadingState label={t("zatcaMonitoring.loading")} />
        ) : !canManage ? (
          <ErrorState title={t("zatcaMonitoring.forbidden")} message="" />
        ) : page.isError ? (
          <ErrorState title={t("zatcaMonitoring.error")} message={page.error?.message || ""} />
        ) : !page.data?.tracked ? (
          <EmptyState title={t("zatcaMonitoring.notTrackedTitle")} message={t("zatcaMonitoring.notTrackedMessage")} />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2" data-testid="zatca-monitoring-filters">
              {RANGES.map((value) => (
                <button key={value} type="button" onClick={() => setDays(value)}
                  className={`h-8 rounded-lg border px-3 text-xs font-bold ${days === value ? "border-accent bg-accent text-white" : "border-line text-ink"}`}>
                  {t("zatcaMonitoring.lastDays", { days: value })}
                </button>
              ))}
              <select value={branchId} onChange={(event) => setBranchId(event.target.value)} className="h-8 rounded-lg border border-line bg-surface px-2 text-xs text-ink">
                <option value="">{t("zatcaMonitoring.allBranches")}</option>
                {(branches.data ?? []).map((branch) => <option key={branch.branchId} value={branch.branchId}>{branch.name}</option>)}
              </select>
            </div>

            <section className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8" data-testid="zatca-monitoring-counts">
              <div className="rounded-xl border border-line bg-raised p-3">
                <div className="text-[11px] text-muted">{t("zatcaMonitoring.total")}</div>
                <div className="text-xl font-black text-ink">{page.data.total}</div>
              </div>
              {BADGES.map((name) => (
                <button key={name} type="button" disabled={!PROBLEM_BADGES.includes(name)} onClick={() => setBadge(badge === name ? "" : name)}
                  className={`rounded-xl border bg-raised p-3 text-start ${badge === name ? "border-accent" : "border-line"} disabled:cursor-default`}>
                  <div className="text-[11px] text-muted">{t(`zatcaStatus.badge.${name}`)}</div>
                  <div className={`text-xl font-black ${BADGE_TONE[name]}`}>{countOf(name)}</div>
                </button>
              ))}
            </section>

            <section className="rounded-xl border border-line bg-raised p-3">
              <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-ink">
                <Activity size={16} /> {t("zatcaMonitoring.lateTitle")} <span className="text-rose-700 dark:text-rose-300">({page.data.lateCount})</span>
              </h2>
              <DocumentTable items={page.data.late} t={t} emptyText={t("zatcaMonitoring.lateEmpty")} />
            </section>

            <section className="rounded-xl border border-line bg-raised p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-ink">{t("zatcaMonitoring.problemsTitle")}</h2>
                <div className="flex flex-wrap gap-1">
                  {["", ...PROBLEM_BADGES].map((name) => (
                    <button key={name || "all"} type="button" onClick={() => setBadge(name)}
                      className={`h-7 rounded-full border px-2.5 text-[11px] font-bold ${badge === name ? "border-accent bg-accent text-white" : "border-line text-ink"}`}>
                      {name ? t(`zatcaStatus.badge.${name}`) : t("zatcaMonitoring.allProblems")}
                    </button>
                  ))}
                </div>
              </div>
              {problems.isLoading ? <LoadingState label={t("zatcaMonitoring.loading")} /> : (
                <DocumentTable items={problemItems} t={t} emptyText={t("zatcaMonitoring.problemsEmpty")} companyId={currentCompanyId} />
              )}
              {problems.hasNextPage && (
                <button type="button" onClick={() => problems.fetchNextPage()} disabled={problems.isFetchingNextPage}
                  className="mt-2 h-8 w-full rounded-lg border border-line text-xs font-bold text-ink disabled:opacity-50">
                  {t("zatcaMonitoring.loadMore")}
                </button>
              )}
            </section>

            <section className="rounded-xl border border-line bg-raised p-3">
              <h2 className="mb-2 text-sm font-bold text-ink">{t("zatcaMonitoring.certificatesTitle")}</h2>
              {certificateRows.length === 0 ? <p className="text-xs text-muted">{t("zatcaMonitoring.certificatesEmpty")}</p> : (
                <ul className="divide-y divide-line text-xs">
                  {certificateRows.map((row) => {
                    const csid = row.productionCsid;
                    return (
                      <li key={row.branchId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <span className="font-bold text-ink">{row.branchName} <span className="text-muted">{row.unit?.environment ? `· ${row.unit.environment}` : ""}</span></span>
                        {csid?.expiresAtUtc ? (
                          <span className={`font-bold ${ALERT_TONE[csid.alert] || "text-muted"}`}>
                            {formatDateTime(csid.expiresAtUtc)} · {csid.alert === "Expired" ? t("zatcaAlerts.certificateExpired") : t("zatcaMonitoring.daysLeft", { days: csid.daysLeft ?? 0 })}
                          </span>
                        ) : <span className="text-muted">{t("zatcaMonitoring.noCertificate")}</span>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </AppLayout>
  );
}
