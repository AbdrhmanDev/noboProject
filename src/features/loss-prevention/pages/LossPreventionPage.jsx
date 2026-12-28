import { useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import AppLayout from "../../../components/AppLayout";
import { useI18n } from "../../../i18n/I18nContext";
import { useCompany } from "../../companies/context/CompanyContext";
import { useBranch } from "../../branches/context/BranchContext";
import { BlockState, Button, ControlPanel, FieldInput, FillBody, FillPage, KpiTile, formatNumber } from "../../../shared/components/kit";
import { formatDateTime } from "../../../shared/utils/formatters";
import { presetRange, rangeError } from "../../kitchen-analytics/utils/analyticsFormat";
import { ROUTES } from "../../../utils/routes";
import { OrderLink } from "../../sales/components/OrderLink";
import { useLossEvents, useLossReport } from "../api/lossPreventionApi";
import { LossAlertsView } from "../components/LossAlertsView";
import { LossSettingsView } from "../components/LossSettingsView";
import { CsvButton } from "../../../shared/components/CsvButton";
import { lossEmployeeCsvColumns, lossEventCsvColumns, lossShiftCsvColumns } from "../utils/lossCsv";

const PRESETS = ["today", "7d", "30d", "custom"];
const VIEWS = ["alerts", "shifts", "employees", "settings"];
// ?tab=alerts (Needs attention links here); the report by shift otherwise.
const initialView = () => {
  const tab = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("tab");
  return VIEWS.includes(tab) ? tab : "shifts";
};
const money = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), 2));
const pct = (value) => (value === null || value === undefined ? "—" : `${formatNumber(Number(value), 1)}%`);
const when = (iso) => (iso ? formatDateTime(iso) : "—");

/** "متداخل" / "خارج الورديات" / "by time": how an event found its shift (owner decision 1). Own shows nothing. */
function MatchBadge({ match }) {
  const { t } = useI18n();
  if (match === "Own") return null;
  return (
    <span className={`rounded px-1 text-xs ${match === "Overlapping" ? "bg-raised font-bold text-danger" : "border border-line text-muted"}`} data-match={match}
      title={t(`lossPrevention.match.${match}.hint`)}>
      {t(`lossPrevention.match.${match}`)}
    </span>
  );
}

// A number that opens the events behind it.
function Drill({ value, count, onOpen, label, danger = false }) {
  if (!count) return <span className="kit-num text-muted" dir="ltr">—</span>;
  return (
    <button type="button" className={`kit-num underline decoration-dotted underline-offset-2 ${danger ? "text-danger" : "text-ink"}`} dir="ltr" onClick={onOpen} aria-label={label}>
      {money(value)} <span className="text-xs text-muted">({count})</span>
    </button>
  );
}

function TotalsCells({ totals, open, name }) {
  const { t } = useI18n();
  const numeric = "py-1 text-end";
  const over = (value) => value != null && Number(value) > 0;
  return (
    <>
      <td className={`${numeric} kit-num`} dir="ltr">{money(totals.sales)}</td>
      <td className={numeric}><Drill value={totals.refundValue} count={totals.refundCount} onOpen={() => open("Refund")} label={`${t("lossPrevention.col.refunds")} ${name}`} /></td>
      <td className={numeric}><Drill value={totals.voidValue} count={totals.voidCount} onOpen={() => open("Void")} label={`${t("lossPrevention.col.voids")} ${name}`} /></td>
      <td className={`${numeric} kit-num font-bold`} dir="ltr">{pct(totals.refundVoidPercent)}</td>
      <td className={numeric}><Drill value={totals.discountValue} count={totals.discountCount} onOpen={() => open("Discount")} label={`${t("lossPrevention.col.discounts")} ${name}`} /></td>
      <td className={numeric}><Drill value={totals.wasteValue} count={totals.wasteCount} onOpen={() => open("Waste")} label={`${t("lossPrevention.col.waste")} ${name}`} /></td>
      <td className={numeric}>
        <Drill value={totals.countVarianceValue} count={totals.countCount} onOpen={() => open("Count")} label={`${t("lossPrevention.col.counts")} ${name}`}
          danger={Number(totals.countVarianceValue) < 0} />
      </td>
      <td className={`${numeric} kit-num ${Number(totals.cashVarianceAmount) < 0 ? "text-danger" : ""}`} dir="ltr">{money(totals.cashVarianceAmount)}</td>
      <td className={numeric}>{over(totals.overlappingCount) && <span className="text-xs text-danger" title={t("lossPrevention.match.Overlapping.hint")}>{t("lossPrevention.overlapping", { count: totals.overlappingCount })}</span>}</td>
    </>
  );
}

function HeaderCells() {
  const { t } = useI18n();
  const numeric = "py-1 text-end";
  return (
    <>
      <th scope="col" className={numeric}>{t("lossPrevention.col.sales")}</th>
      <th scope="col" className={numeric}>{t("lossPrevention.col.refunds")}</th>
      <th scope="col" className={numeric}>{t("lossPrevention.col.voids")}</th>
      <th scope="col" className={numeric}>{t("lossPrevention.col.refundVoidPercent")}</th>
      <th scope="col" className={numeric}>{t("lossPrevention.col.discounts")}</th>
      <th scope="col" className={numeric}>{t("lossPrevention.col.waste")}</th>
      <th scope="col" className={numeric}>{t("lossPrevention.col.counts")}</th>
      <th scope="col" className={numeric}>{t("lossPrevention.col.cashVariance")}</th>
      <th scope="col" className={numeric}><span className="sr-only">{t("lossPrevention.col.notes")}</span></th>
    </>
  );
}

function EventsPanel({ title, filter, period, onClose }) {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const query = useLossEvents(currentCompanyId, currentBranchId, period.from, period.to, filter);
  const rows = query.data ?? [];
  const status = query.isLoading ? "loading" : query.isError ? "error" : "ready";
  return (
    <section className="kit-frame kit-surface border border-line px-3 py-2" data-testid="loss-events">
      <header className="mb-1 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-ink">{title}</h2>
        <span className="flex-1" />
        {rows.length > 0 && <CsvButton fileName={`loss-events-${period.from}-${period.to}`} columns={lossEventCsvColumns(t)} rows={rows} />}
        <Button size="sm" variant="link" icon={<X size={14} />} onClick={onClose} aria-label={t("lossPrevention.events.close")} />
      </header>
      <BlockState status={status} errorMessage={query.error?.message} rows={3}>
        {rows.length === 0 ? (
          <p className="py-3 text-center text-sm text-muted">{t("lossPrevention.events.none")}</p>
        ) : (
          <table className="w-full border-collapse text-sm" aria-label={title}>
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th scope="col" className="py-1 text-start">{t("lossPrevention.events.at")}</th>
                <th scope="col" className="py-1 text-start">{t("lossPrevention.events.kind")}</th>
                <th scope="col" className="py-1 text-start">{t("lossPrevention.events.employee")}</th>
                <th scope="col" className="py-1 text-start">{t("lossPrevention.events.approvedBy")}</th>
                <th scope="col" className="py-1 text-start">{t("lossPrevention.events.reference")}</th>
                <th scope="col" className="py-1 text-start">{t("lossPrevention.events.reason")}</th>
                <th scope="col" className="py-1 text-end">{t("lossPrevention.events.value")}</th>
                <th scope="col" className="py-1 text-start">{t("lossPrevention.events.shift")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className="border-b border-line last:border-b-0" data-event={row.kind}>
                  <td className="py-1 text-xs text-muted" dir="ltr">{when(row.atUtc)}</td>
                  <td className="py-1 text-ink">
                    {t(`lossPrevention.kind.${row.kind}`)}
                    {row.isCash && <span className="ms-1 text-xs text-muted">· {t("lossPrevention.cash")}</span>}
                  </td>
                  <td className="py-1 text-ink">{row.employeeName ?? "—"}</td>
                  <td className="py-1 text-muted">{row.approvedByName ?? "—"}</td>
                  <td className="py-1 text-muted" dir="ltr">{row.reference ? <OrderLink salesOrderId={row.salesOrderId}>{row.reference}</OrderLink> : "—"}</td>
                  <td className="py-1 text-muted" dir="auto">{row.reason ?? "—"}</td>
                  <td className="py-1 text-end kit-num" dir="ltr">{money(row.value)}</td>
                  <td className="py-1"><MatchBadge match={row.shiftMatch} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </BlockState>
    </section>
  );
}

/**
 * Item 8a -- loss prevention: a branch's shifts and employees over a period -- sales (payments received), refunds, voids (cancellations
 * after the kitchen started included) and their share of the sales, discounts, posted waste, posted counts and the cash variance. Every
 * number opens its events. Waste and counts sit in the shift open when they were posted (the oldest one when several were: "متداخل"), or
 * "خارج الورديات". Owner or Reports.LossPrevention + flag reports.lossPrevention.
 */
export function LossPreventionPage() {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const [preset, setPreset] = useState("7d");
  const [custom, setCustom] = useState(() => presetRange("7d"));
  const [view, setView] = useState(initialView);
  const [drill, setDrill] = useState(null);
  const period = preset === "custom" ? custom : presetRange(preset);
  const invalid = preset === "custom" ? rangeError(custom.from, custom.to) : null;
  const reportView = view === "shifts" || view === "employees";
  const query = useLossReport(currentCompanyId, currentBranchId, period.from, period.to, !invalid && reportView);
  const data = query.data;
  const total = data?.total;
  const status = invalid || !reportView ? "ready" : query.isLoading ? "loading" : query.isError ? "error" : "ready";
  const shiftName = (row) => (row.shiftId ? `${row.terminalName ?? ""} · ${row.openedByName ?? ""}` : t("lossPrevention.outsideShifts"));
  const openShift = (row) => (kind) =>
    setDrill({ title: `${shiftName(row)} — ${t(`lossPrevention.kind.${kind}`)}`, filter: row.shiftId ? { shift: row.shiftId, kind } : { outside: true, kind } });
  const openEmployee = (row) => (kind) =>
    setDrill({ title: `${row.name ?? "—"} — ${t(`lossPrevention.kind.${kind}`)}`, filter: { employee: row.userId, kind } });

  return (
    <AppLayout activePath={ROUTES.LOSS_PREVENTION} kit fill>
      <FillPage className="gap-3">
        <ControlPanel breadcrumbs={[{ label: t("nav.sales") }, { label: t("lossPrevention.title") }]} />
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {view !== "settings" && <div className="flex overflow-hidden rounded-md border border-line" role="group" aria-label={t("inventoryAnalytics.filter.period")}>
            {PRESETS.map((value) => (
              <button key={value} type="button" aria-pressed={preset === value} onClick={() => { setPreset(value); setDrill(null); }}
                className={`px-2.5 py-1 text-xs font-bold ${preset === value ? "bg-accent text-white" : "bg-surface text-muted hover:text-ink"}`}>
                {t(`lossPrevention.preset.${value}`)}
              </button>
            ))}
          </div>}
          {view !== "settings" && preset === "custom" && (
            <>
              <FieldInput type="date" value={custom.from} max={custom.to} aria-label={t("inventoryAnalytics.filter.from")}
                onChange={(event) => setCustom((current) => ({ ...current, from: event.target.value }))} />
              <FieldInput type="date" value={custom.to} min={custom.from} aria-label={t("inventoryAnalytics.filter.to")}
                onChange={(event) => setCustom((current) => ({ ...current, to: event.target.value }))} />
            </>
          )}
          <nav className="flex overflow-hidden rounded-md border border-line" role="tablist">
            {VIEWS.map((value) => (
              <button key={value} type="button" role="tab" aria-selected={view === value} onClick={() => setView(value)}
                className={`px-2.5 py-1 text-xs font-bold ${view === value ? "bg-accent text-white" : "bg-surface text-muted hover:text-ink"}`}>
                {t(`lossPrevention.view.${value}`)}
              </button>
            ))}
          </nav>
          {data && reportView && <span className="text-xs text-muted" dir="auto">{t("lossPrevention.subtitle", { from: data.fromDay, to: data.toDay })}</span>}
        </div>

        {invalid && (
          <div className="flex items-center gap-2 rounded-md border border-line bg-raised px-3 py-2 text-sm text-ink">
            <AlertTriangle size={15} aria-hidden="true" />{t(invalid, { max: 92 })}
          </div>
        )}

        {view === "alerts" && !invalid && <LossAlertsView period={period} />}
        {view === "settings" && <LossSettingsView />}

        {reportView && <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          <KpiTile label={t("lossPrevention.kpi.sales")} value={money(total?.sales)} status={status} />
          <KpiTile label={t("lossPrevention.kpi.refundsVoids")} value={total ? money(Number(total.refundValue) + Number(total.voidValue)) : "—"}
            title={total ? pct(total.refundVoidPercent) : undefined} status={status} />
          <KpiTile label={t("lossPrevention.kpi.refundVoidPercent")} value={pct(total?.refundVoidPercent)} status={status} />
          <KpiTile label={t("lossPrevention.kpi.discounts")} value={money(total?.discountValue)} title={total ? pct(total.discountPercent) : undefined} status={status} />
          <KpiTile label={t("lossPrevention.kpi.waste")} value={money(total?.wasteValue)} status={status} />
          <KpiTile label={t("lossPrevention.kpi.cashVariance")} value={money(total?.cashVarianceAmount)} status={status} />
        </div>}

        {reportView && <FillBody>
          <BlockState status={status} errorMessage={query.error?.message} rows={6}>
            {data && (data.shifts.length === 0 && data.employees.length === 0) ? (
              <div className="rounded-md border border-line bg-surface px-4 py-6 text-center text-sm text-muted" data-testid="loss-empty">
                <b className="block text-ink">{t("lossPrevention.empty.title")}</b>
                {t("lossPrevention.empty.message")}
              </div>
            ) : data ? (
              <div className="flex flex-col gap-3">
                <section className="kit-frame kit-surface overflow-x-auto border border-line px-3 py-2">
                  <div className="mb-1 flex justify-end">
                    {view === "shifts"
                      ? <CsvButton fileName={`loss-shifts-${data.fromDay}-${data.toDay}`} columns={lossShiftCsvColumns(t)} rows={data.shifts} />
                      : <CsvButton fileName={`loss-employees-${data.fromDay}-${data.toDay}`} columns={lossEmployeeCsvColumns(t)} rows={data.employees} />}
                  </div>
                  {view === "shifts" ? (
                    <table className="w-full border-collapse text-sm" aria-label={t("lossPrevention.view.shifts")}>
                      <thead>
                        <tr className="border-b border-line text-xs text-muted">
                          <th scope="col" className="py-1 text-start">{t("lossPrevention.col.shift")}</th>
                          <th scope="col" className="py-1 text-start">{t("lossPrevention.col.openedAt")}</th>
                          <HeaderCells />
                        </tr>
                      </thead>
                      <tbody>
                        {data.shifts.map((row) => (
                          <tr key={row.shiftId ?? "outside"} className="border-b border-line last:border-b-0" data-shift={row.shiftId ?? "outside"}>
                            <td className="py-1 text-ink">
                              {row.shiftId ? (<><b>{row.terminalName ?? "—"}</b> <span className="text-xs text-muted">{row.openedByName ?? ""}</span></>) : (
                                <span className="text-muted">{t("lossPrevention.outsideShifts")}</span>
                              )}
                              {row.status === "Open" && <span className="ms-1 text-xs text-success">{t("lossPrevention.open")}</span>}
                            </td>
                            <td className="py-1 text-xs text-muted" dir="ltr">{row.shiftId ? `${when(row.openedAtUtc)} → ${row.closedAtUtc ? when(row.closedAtUtc) : "…"}` : ""}</td>
                            <TotalsCells totals={row.totals} open={openShift(row)} name={shiftName(row)} />
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <table className="w-full border-collapse text-sm" aria-label={t("lossPrevention.view.employees")}>
                      <thead>
                        <tr className="border-b border-line text-xs text-muted">
                          <th scope="col" className="py-1 text-start">{t("lossPrevention.col.employee")}</th>
                          <th scope="col" className="py-1 text-end">{t("lossPrevention.col.shifts")}</th>
                          <HeaderCells />
                        </tr>
                      </thead>
                      <tbody>
                        {data.employees.map((row) => (
                          <tr key={row.userId} className="border-b border-line last:border-b-0" data-employee={row.name ?? row.userId}>
                            <td className="py-1 font-bold text-ink">{row.name ?? "—"}</td>
                            <td className="py-1 text-end kit-num" dir="ltr">{row.shiftCount}</td>
                            <TotalsCells totals={row.totals} open={openEmployee(row)} name={row.name ?? ""} />
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  <p className="pt-2 text-xs text-muted">{t("lossPrevention.rule")}</p>
                </section>
                {drill && <EventsPanel title={drill.title} filter={drill.filter} period={period} onClose={() => setDrill(null)} />}
              </div>
            ) : null}
          </BlockState>
        </FillBody>}
      </FillPage>
    </AppLayout>
  );
}

export default LossPreventionPage;
