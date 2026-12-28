import { useState } from "react";
import { AlertTriangle, CheckCircle2, Download, Info } from "lucide-react";
import { ItemLinks } from "../../inventory/components/ItemLinks";
import { useI18n } from "../../../i18n/I18nContext";
import { useCompany } from "../../companies/context/CompanyContext";
import { useBranch } from "../../branches/context/BranchContext";
import { useOperationalInventoryLocations } from "../../inventory/hooks/useInventory";
import { BlockState, Button, FieldInput, FillBody, KpiTile, formatNumber } from "../../../shared/components/kit";
import { downloadCsv } from "../../../shared/utils/csv";
import { businessDaysAgo } from "../../../shared/utils/businessDay";
import { presetRange, rangeError } from "../../kitchen-analytics/utils/analyticsFormat";
import { useCogs, useDaysOnHand, useSlowStock, useTurnover } from "../api/inventoryAnalyticsApi";
import { lastDays } from "../utils/prices";
import {
  COGS_FLOW, COGS_USE, MAX_TURNOVER_DAYS, cogsCsvColumns, daysOnHandCsvColumns, errorCode, isBalanced, lossesOf, scopeOf, slowStockCsvColumns,
  turnoverCsvColumns, turnoverRangeError, wholeNumber,
} from "../utils/stockHealth";

// Inventory Phase 4.4 -- COGS, days on hand, dead / slow stock, for the current branch, one of its locations, or the whole company.

const SELECT = "h-8 rounded-md border border-line bg-canvas px-2 text-sm text-ink";
const NUMERIC = "py-1 text-end kit-num";
const money = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), 2));
const qty = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), Number.isInteger(Number(value)) ? 0 : 3));
const days = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), 1));
const pct = (value) => (value === null || value === undefined ? "—" : `${formatNumber(Number(value), 1)}%`);
const date = (utc) => (utc ? utc.slice(0, 10) : "—");

/** The branch / location / company select (locations of the current branch; the company needs every branch -- refused otherwise). */
export function ScopeSelect({ value, onChange }) {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const locations = useOperationalInventoryLocations(currentCompanyId, currentBranchId).data ?? [];
  return (
    <select className={SELECT} value={value} aria-label={t("inventoryAnalytics.stock.scope")} onChange={(event) => onChange(event.target.value)}>
      <option value="branch">{t("inventoryAnalytics.stock.scope.branch")}</option>
      {locations.map((location) => (
        <option key={location.inventoryLocationId} value={`loc:${location.inventoryLocationId}`}>
          {t("inventoryAnalytics.stock.scope.location", { name: location.name })}
        </option>
      ))}
      <option value="company">{t("inventoryAnalytics.stock.scope.company")}</option>
    </select>
  );
}

export function CsvButton({ fileName, columns, rows }) {
  const { t } = useI18n();
  return (
    <Button size="sm" icon={<Download size={14} />} disabled={!rows?.length} onClick={() => downloadCsv(fileName, columns, rows)}>
      {t("inventory.analysis.csv")}
    </Button>
  );
}

export function Denied({ error }) {
  const { t } = useI18n();
  const code = errorCode(error);
  if (code !== "InventoryReport.AllBranchesDenied") return null;
  return <p className="py-3 text-sm text-muted" data-testid="stock-denied">{t("inventoryAnalytics.stock.scope.denied")}</p>;
}

export function CostMissingNote({ show, count }) {
  const { t } = useI18n();
  if (!show) return null;
  return (
    <div className="flex items-center gap-2 rounded-md border border-line bg-raised px-3 py-2 text-sm text-ink" data-testid="stock-cost-missing">
      <AlertTriangle size={15} aria-hidden="true" />
      {count ? t("inventoryAnalytics.stock.costMissing.lines", { count }) : t("inventoryAnalytics.stock.costMissing")}
    </div>
  );
}

/** A row's not-costed mark: the icon and how many of its lines had no cost (without a value, or at cost 0 -- the stock ledger's rule). */
export function UncostedMark({ missing, count }) {
  const { t } = useI18n();
  if (!missing) return null;
  const label = count ? t("inventoryAnalytics.ledger.uncosted", { count }) : t("inventoryAnalytics.stock.costMissing");
  return (
    <span className="inline-flex items-center gap-0.5 text-xs text-danger" title={label} aria-label={label} data-testid="uncosted-mark" data-count={count ?? 0}>
      <AlertTriangle size={13} aria-hidden="true" />
      {count ? <span dir="ltr">{count}</span> : null}
    </span>
  );
}

const COGS_PRESETS = ["7d", "30d", "90d", "custom"];

function cogsRange(preset, custom) {
  if (preset === "custom") return custom;
  return preset === "90d" ? lastDays(90) : presetRange(preset);
}

/** The reconciliation per location: opening + receipts + revaluation + transfers in - transfers out - closing = total incl. losses. */
function ReconciliationTable({ locations, totals, showBranch }) {
  const { t } = useI18n();
  return (
    <table className="w-full border-collapse text-sm" aria-label={t("inventoryAnalytics.cogs.reconciliation")}>
      <thead>
        <tr className="border-b border-line text-xs text-muted">
          <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.cogs.col.location")}</th>
          {COGS_FLOW.map((key) => <th key={key} scope="col" className={NUMERIC}>{t(`inventoryAnalytics.cogs.col.${key}`)}</th>)}
          <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.cogs.col.totalWithLosses")}</th>
          <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.cogs.col.difference")}</th>
        </tr>
      </thead>
      <tbody>
        {[...locations.map((row) => ({ key: row.inventoryLocationId, label: showBranch ? `${row.branchName} · ${row.name}` : row.name, values: row.values })),
          { key: "total", label: t("inventoryAnalytics.cogs.total"), values: totals, total: true }].map((row) => {
          const balanced = isBalanced(row.values.difference);
          return (
            <tr key={row.key} className={`border-b border-line last:border-b-0 ${row.total ? "font-bold" : ""}`} data-location={row.key}>
              <td className="py-1 text-ink">{row.label}</td>
              {COGS_FLOW.map((key) => <td key={key} className={NUMERIC} dir="ltr">{money(row.values[key])}</td>)}
              <td className={NUMERIC} dir="ltr">{money(row.values.totalWithLosses)}</td>
              <td className={`${NUMERIC} ${balanced ? "" : "text-danger"}`} dir="ltr">
                <span className="inline-flex items-center gap-1">
                  {balanced
                    ? <CheckCircle2 size={13} className="text-success" aria-label={t("inventoryAnalytics.cogs.balanced")} />
                    : <AlertTriangle size={13} aria-label={t("inventoryAnalytics.cogs.unbalanced")} />}
                  {money(row.values.difference)}
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function FoodCostCheck({ check, totals }) {
  const { t } = useI18n();
  const rows = [
    ["sold", totals.sold, check.foodCostNetCost, check.soldDifference],
    ["refundWaste", totals.refundWaste, check.foodCostRefundWaste, check.refundWasteDifference],
    ["voidWaste", totals.voidWaste, check.foodCostVoidWaste, check.voidWasteDifference],
    ["otherWaste", Number(totals.wasteDocuments) + Number(totals.transitLoss), check.foodCostOtherWaste, check.otherWasteDifference],
  ];
  return (
    <section className="kit-frame kit-surface border border-line px-3 py-2" data-testid="cogs-food-cost">
      <header className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-ink">{t("inventoryAnalytics.cogs.foodCost.title")}</h2>
        <span className="flex items-center gap-1 text-xs text-muted"><Info size={12} aria-hidden="true" />{t("inventoryAnalytics.cogs.foodCost.hint")}</span>
      </header>
      <table className="w-full border-collapse text-sm" aria-label={t("inventoryAnalytics.cogs.foodCost.title")}>
        <thead>
          <tr className="border-b border-line text-xs text-muted">
            <th scope="col" className="py-1 text-start" />
            <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.cogs.foodCost.cogs")}</th>
            <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.cogs.foodCost.report")}</th>
            <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.cogs.col.difference")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([key, ours, theirs, difference]) => (
            <tr key={key} className="border-b border-line last:border-b-0" data-check={key}>
              <td className="py-1 text-ink">{t(`inventoryAnalytics.cogs.foodCost.${key}`)}</td>
              <td className={NUMERIC} dir="ltr">{money(ours)}</td>
              <td className={NUMERIC} dir="ltr">{money(theirs)}</td>
              <td className={`${NUMERIC} ${isBalanced(difference) ? "" : "text-danger"}`} dir="ltr">{money(difference)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/**
 * COGS for a period: what was sold (recipes and yield, net of refunds), each kind of waste, the count variance and the manual adjustments,
 * with the reconciliation per location and, for a branch or the company, the food cost report beside it.
 */
export function CogsView() {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const [scopeValue, setScopeValue] = useState("branch");
  const [preset, setPreset] = useState("30d");
  const [custom, setCustom] = useState(() => presetRange("30d"));
  const period = cogsRange(preset, custom);
  const invalid = preset === "custom" ? rangeError(custom.from, custom.to) : null;
  const scope = scopeOf(scopeValue, currentBranchId);
  const query = useCogs(currentCompanyId, scope, period.from, period.to, !invalid);
  const data = query.data;
  const status = invalid ? "ready" : query.isLoading ? "loading" : query.isError ? "error" : "ready";
  const totals = data?.totals;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <div className="flex overflow-hidden rounded-md border border-line" role="group" aria-label={t("inventoryAnalytics.filter.period")}>
          {COGS_PRESETS.map((value) => (
            <button key={value} type="button" aria-pressed={preset === value} onClick={() => setPreset(value)}
              className={`px-2.5 py-1 text-xs font-bold ${preset === value ? "bg-accent text-white" : "bg-surface text-muted hover:text-ink"}`}>
              {t(`inventoryAnalytics.preset.${value}`)}
            </button>
          ))}
        </div>
        {preset === "custom" && (
          <>
            <FieldInput type="date" value={custom.from} max={custom.to} aria-label={t("inventoryAnalytics.filter.from")}
              onChange={(event) => setCustom((current) => ({ ...current, from: event.target.value }))} />
            <FieldInput type="date" value={custom.to} min={custom.from} aria-label={t("inventoryAnalytics.filter.to")}
              onChange={(event) => setCustom((current) => ({ ...current, to: event.target.value }))} />
          </>
        )}
        <ScopeSelect value={scopeValue} onChange={setScopeValue} />
        <span className="ms-auto">
          <CsvButton fileName={`cogs-${period.from}-${period.to}`} columns={cogsCsvColumns(t)} rows={data?.items} />
        </span>
      </div>

      {invalid && (
        <div className="flex items-center gap-2 rounded-md border border-line bg-raised px-3 py-2 text-sm text-ink">
          <AlertTriangle size={15} aria-hidden="true" />{t(invalid, { max: 92 })}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile label={t("inventoryAnalytics.cogs.kpi.sold")} value={money(totals?.sold)} status={status} />
        <KpiTile label={t("inventoryAnalytics.cogs.kpi.losses")} value={totals ? money(lossesOf(totals)) : "—"} status={status} />
        <KpiTile label={t("inventoryAnalytics.cogs.kpi.total")} value={money(totals?.totalWithLosses)} status={status} />
        <KpiTile label={t("inventoryAnalytics.cogs.kpi.percent")} value={pct(data?.foodCost?.cogsPercent)} status={status} />
      </div>

      <FillBody>
        <Denied error={query.error} />
        {errorCode(query.error) !== "InventoryReport.AllBranchesDenied" && (
          <BlockState status={status} errorMessage={query.error?.message} rows={6}>
            {data && (
              <div className="grid gap-3">
                <CostMissingNote show={data.costMissing} count={data.uncostedLines} />
                <section className="kit-frame kit-surface border border-line px-3 py-2">
                  <h2 className="mb-1 text-sm font-bold text-ink">{t("inventoryAnalytics.cogs.reconciliation")}</h2>
                  <p className="mb-1 text-xs text-muted">{t("inventoryAnalytics.cogs.reconciliation.hint")}</p>
                  <ReconciliationTable locations={data.locations} totals={data.totals} showBranch={data.scope === "Company"} />
                  {Number(data.pendingWriteOffValue) > 0 && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-muted" data-testid="cogs-pending-write-off">
                      <Info size={12} aria-hidden="true" />{t("inventoryAnalytics.cogs.pendingWriteOff", { value: money(data.pendingWriteOffValue) })}
                    </p>
                  )}
                </section>
                {data.foodCost && <FoodCostCheck check={data.foodCost} totals={data.totals} />}
                <section className="kit-frame kit-surface border border-line px-3 py-2">
                  <h2 className="mb-1 text-sm font-bold text-ink">{t("inventoryAnalytics.cogs.items")}</h2>
                  <BlockState status={data.items.length ? "ready" : "empty"} emptyMessage={t("inventoryAnalytics.stock.none")} rows={4}>
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-sm" aria-label={t("inventoryAnalytics.cogs.items")}>
                        <thead>
                          <tr className="border-b border-line text-xs text-muted">
                            <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.stock.col.item")}</th>
                            <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.stock.col.category")}</th>
                            {COGS_USE.map((key) => <th key={key} scope="col" className={NUMERIC}>{t(`inventoryAnalytics.cogs.col.${key}`)}</th>)}
                            <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.cogs.col.totalWithLosses")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.items.map((item) => (
                            <tr key={item.inventoryItemId} className="border-b border-line last:border-b-0" data-item={item.code}>
                              <td className="py-1 text-ink">
                                <span className="flex items-center gap-1">
                                  <UncostedMark missing={item.costMissing} count={item.uncostedLines} />
                                  <ItemLinks itemId={item.inventoryItemId} period={period}>{item.name}</ItemLinks>
                                </span>
                              </td>
                              <td className="py-1 text-muted">{item.categoryName ?? "—"}</td>
                              {COGS_USE.map((key) => <td key={key} className={NUMERIC} dir="ltr">{money(item.values[key])}</td>)}
                              <td className={`${NUMERIC} font-bold`} dir="ltr">{money(item.values.totalWithLosses)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </BlockState>
                </section>
              </div>
            )}
          </BlockState>
        )}
      </FillBody>
    </>
  );
}

const WINDOWS = [7, 30, 90];

/** Days on hand: stock now / average daily usage over the last 7, 30 or 90 days. */
export function DaysOnHandView() {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const [scopeValue, setScopeValue] = useState("branch");
  const [windowDays, setWindowDays] = useState(30);
  const query = useDaysOnHand(currentCompanyId, scopeOf(scopeValue, currentBranchId), windowDays);
  const data = query.data;
  const status = query.isLoading ? "loading" : query.isError ? "error" : "ready";
  const unused = data?.items.filter((item) => item.daysOnHand == null && Number(item.quantity) > 0).length;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <div className="flex overflow-hidden rounded-md border border-line" role="group" aria-label={t("inventoryAnalytics.coverage.window")}>
          {WINDOWS.map((value) => (
            <button key={value} type="button" aria-pressed={windowDays === value} onClick={() => setWindowDays(value)}
              className={`px-2.5 py-1 text-xs font-bold ${windowDays === value ? "bg-accent text-white" : "bg-surface text-muted hover:text-ink"}`}>
              {t("inventoryAnalytics.coverage.windowDays", { days: value })}
            </button>
          ))}
        </div>
        <ScopeSelect value={scopeValue} onChange={setScopeValue} />
        <span className="ms-auto">
          <CsvButton fileName={`days-on-hand-${windowDays}d`} columns={daysOnHandCsvColumns(t)} rows={data?.items} />
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <KpiTile label={t("inventoryAnalytics.coverage.kpi.value")} value={money(data?.totalValue)} status={status} />
        <KpiTile label={t("inventoryAnalytics.coverage.kpi.items")} value={data ? `${data.items.length}` : "—"} status={status} />
        <KpiTile label={t("inventoryAnalytics.coverage.kpi.unused")} value={data ? `${unused}` : "—"} status={status} />
      </div>

      <FillBody>
        <Denied error={query.error} />
        {data && <CostMissingNote show={data.costMissing} count={data.uncostedLines} />}
        {errorCode(query.error) !== "InventoryReport.AllBranchesDenied" && (
          <section className="kit-frame kit-surface border border-line px-3 py-2">
            <BlockState status={status === "ready" && data && data.items.length === 0 ? "empty" : status} emptyMessage={t("inventoryAnalytics.stock.none")}
              errorMessage={query.error?.message} rows={6}>
              <table className="w-full border-collapse text-sm" aria-label={t("inventoryAnalytics.coverage.title")}>
                <thead>
                  <tr className="border-b border-line text-xs text-muted">
                    <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.stock.col.item")}</th>
                    <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.stock.col.category")}</th>
                    <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.stock.col.quantity")}</th>
                    <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.stock.col.value")}</th>
                    <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.stock.col.usage")}</th>
                    <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.coverage.col.daily")}</th>
                    <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.coverage.col.days")}</th>
                    <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.stock.col.lastUsed")}</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.items ?? []).map((item) => (
                    <tr key={item.inventoryItemId} className="border-b border-line last:border-b-0" data-item={item.code}>
                      <td className="py-1 text-ink">
                        <span className="flex items-center gap-1"><UncostedMark missing={item.costMissing} count={item.uncostedLines} /><ItemLinks itemId={item.inventoryItemId} period={{ from: businessDaysAgo(windowDays - 1), to: businessDaysAgo(0) }}>{item.name}</ItemLinks></span>
                      </td>
                      <td className="py-1 text-muted">{item.categoryName ?? "—"}</td>
                      <td className={NUMERIC} dir="ltr">{qty(item.quantity)} {item.unitSymbol}</td>
                      <td className={NUMERIC} dir="ltr">{money(item.value)}</td>
                      <td className={NUMERIC} dir="ltr">{qty(item.usageQuantity)}</td>
                      <td className={NUMERIC} dir="ltr">{qty(item.averageDailyUsage)}</td>
                      <td className={`${NUMERIC} font-bold`} dir="ltr">
                        {item.daysOnHand == null ? <span className="font-normal text-muted">{t("inventoryAnalytics.coverage.noUse")}</span> : days(item.daysOnHand)}
                      </td>
                      <td className={NUMERIC} dir="ltr">{date(item.lastUsedAtUtc)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </BlockState>
          </section>
        )}
      </FillBody>
    </>
  );
}

function NumberField({ label, value, onChange, min, max, testId }) {
  const { t } = useI18n();
  const [text, setText] = useState(String(value));
  const parsed = wholeNumber(text, min, max);
  return (
    <label className="flex items-center gap-1 text-xs text-muted">
      {label}
      <FieldInput className="h-8 w-16 text-end" inputMode="numeric" value={text} aria-label={label} aria-invalid={parsed === null} data-testid={testId}
        onChange={(event) => {
          setText(event.target.value);
          const next = wholeNumber(event.target.value, min, max);
          if (next !== null) onChange(next);
        }} />
      {parsed === null && <span className="text-danger">{t("inventoryAnalytics.slow.range", { min, max })}</span>}
    </label>
  );
}

/** Dead stock (no use in N days) and slow stock (days on hand above M), with the value tied up in each. */
export function SlowStockView() {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const [scopeValue, setScopeValue] = useState("branch");
  const [deadDays, setDeadDays] = useState(30);
  const [slowDays, setSlowDays] = useState(90);
  const query = useSlowStock(currentCompanyId, scopeOf(scopeValue, currentBranchId), deadDays, slowDays);
  const data = query.data;
  const status = query.isLoading ? "loading" : query.isError ? "error" : "ready";

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <NumberField label={t("inventoryAnalytics.slow.deadDays")} value={deadDays} onChange={setDeadDays} min={1} max={366} testId="slow-dead-days" />
        <NumberField label={t("inventoryAnalytics.slow.slowDays")} value={slowDays} onChange={setSlowDays} min={1} max={3650} testId="slow-slow-days" />
        <ScopeSelect value={scopeValue} onChange={setScopeValue} />
        <span className="ms-auto">
          <CsvButton fileName={`dead-slow-stock-${deadDays}-${slowDays}`} columns={slowStockCsvColumns(t)} rows={data?.items} />
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile label={t("inventoryAnalytics.slow.kpi.deadValue")} value={money(data?.deadValue)} status={status} />
        <KpiTile label={t("inventoryAnalytics.slow.kpi.deadCount")} value={data ? `${data.deadCount}` : "—"} status={status} />
        <KpiTile label={t("inventoryAnalytics.slow.kpi.slowValue")} value={money(data?.slowValue)} status={status} />
        <KpiTile label={t("inventoryAnalytics.slow.kpi.slowCount")} value={data ? `${data.slowCount}` : "—"} status={status} />
      </div>

      <FillBody>
        <Denied error={query.error} />
        {data && <CostMissingNote show={data.costMissing} count={data.uncostedLines} />}
        {errorCode(query.error) !== "InventoryReport.AllBranchesDenied" && (
          <section className="kit-frame kit-surface border border-line px-3 py-2">
            <BlockState status={status === "ready" && data && data.items.length === 0 ? "empty" : status} emptyMessage={t("inventoryAnalytics.slow.none")}
              errorMessage={query.error?.message} rows={6}>
              <table className="w-full border-collapse text-sm" aria-label={t("inventoryAnalytics.slow.title")}>
                <thead>
                  <tr className="border-b border-line text-xs text-muted">
                    <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.slow.col.status")}</th>
                    <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.stock.col.item")}</th>
                    <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.stock.col.category")}</th>
                    <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.stock.col.quantity")}</th>
                    <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.stock.col.value")}</th>
                    <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.stock.col.usage")}</th>
                    <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.coverage.col.days")}</th>
                    <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.stock.col.lastUsed")}</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.items ?? []).map((item) => (
                    <tr key={item.inventoryItemId} className="border-b border-line last:border-b-0" data-item={item.code} data-status={item.status}>
                      <td className="py-1">
                        <span className="slow-badge" data-status={item.status}>{t(`inventoryAnalytics.slow.status.${item.status}`)}</span>
                      </td>
                      <td className="py-1 text-ink">
                        <span className="flex items-center gap-1"><UncostedMark missing={item.costMissing} count={item.uncostedLines} /><ItemLinks itemId={item.inventoryItemId} period={{ from: businessDaysAgo(slowDays - 1), to: businessDaysAgo(0) }}>{item.name}</ItemLinks></span>
                      </td>
                      <td className="py-1 text-muted">{item.categoryName ?? "—"}</td>
                      <td className={NUMERIC} dir="ltr">{qty(item.quantity)} {item.unitSymbol}</td>
                      <td className={`${NUMERIC} font-bold`} dir="ltr">{money(item.value)}</td>
                      <td className={NUMERIC} dir="ltr">{qty(item.usageQuantity)}</td>
                      <td className={NUMERIC} dir="ltr">{days(item.daysOnHand)}</td>
                      <td className={NUMERIC} dir="ltr">
                        {item.lastUsedAtUtc
                          ? <>{date(item.lastUsedAtUtc)} <span className="text-xs text-muted">{t("inventoryAnalytics.slow.ago", { days: item.daysSinceLastUse })}</span></>
                          : <span className="text-muted">{t("inventoryAnalytics.slow.neverYear")}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </BlockState>
          </section>
        )}
      </FillBody>
    </>
  );
}

const TURNOVER_PRESETS = ["30d", "90d", "365d", "custom"];
const turns = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), 2));

/**
 * Inventory turnover per category and item: usage (sales net of refunds + all waste + transfers out of the scope) / the average of the
 * opening and closing value, and the days one turn takes. The slowest turners first.
 */
export function TurnoverView() {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const [scopeValue, setScopeValue] = useState("branch");
  const [preset, setPreset] = useState("90d");
  const [custom, setCustom] = useState(() => lastDays(90));
  const period = preset === "custom" ? custom : preset === "365d" ? lastDays(365) : preset === "90d" ? lastDays(90) : presetRange("30d");
  const invalid = preset === "custom" ? turnoverRangeError(custom.from, custom.to) : null;
  const query = useTurnover(currentCompanyId, scopeOf(scopeValue, currentBranchId), period.from, period.to, !invalid);
  const data = query.data;
  const status = invalid ? "ready" : query.isLoading ? "loading" : query.isError ? "error" : "ready";

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <div className="flex overflow-hidden rounded-md border border-line" role="group" aria-label={t("inventoryAnalytics.filter.period")}>
          {TURNOVER_PRESETS.map((value) => (
            <button key={value} type="button" aria-pressed={preset === value} onClick={() => setPreset(value)}
              className={`px-2.5 py-1 text-xs font-bold ${preset === value ? "bg-accent text-white" : "bg-surface text-muted hover:text-ink"}`}>
              {t(`inventoryAnalytics.preset.${value}`)}
            </button>
          ))}
        </div>
        {preset === "custom" && (
          <>
            <FieldInput type="date" value={custom.from} max={custom.to} aria-label={t("inventoryAnalytics.filter.from")}
              onChange={(event) => setCustom((current) => ({ ...current, from: event.target.value }))} />
            <FieldInput type="date" value={custom.to} min={custom.from} aria-label={t("inventoryAnalytics.filter.to")}
              onChange={(event) => setCustom((current) => ({ ...current, to: event.target.value }))} />
          </>
        )}
        <ScopeSelect value={scopeValue} onChange={setScopeValue} />
        <span className="ms-auto">
          <CsvButton fileName={`turnover-${period.from}-${period.to}`} columns={turnoverCsvColumns(t)} rows={data?.items} />
        </span>
      </div>

      {invalid && (
        <div className="flex items-center gap-2 rounded-md border border-line bg-raised px-3 py-2 text-sm text-ink" data-testid="turnover-invalid">
          <AlertTriangle size={15} aria-hidden="true" />{t(invalid, { max: MAX_TURNOVER_DAYS })}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile label={t("inventoryAnalytics.turnover.kpi.turnover")} value={turns(data?.turnover)} status={status} />
        <KpiTile label={t("inventoryAnalytics.turnover.kpi.daysPerTurn")} value={days(data?.daysPerTurn)} status={status} />
        <KpiTile label={t("inventoryAnalytics.turnover.kpi.average")} value={money(data?.averageValue)} status={status} />
        <KpiTile label={t("inventoryAnalytics.turnover.kpi.usage")} value={money(data?.usageValue)} status={status} />
      </div>

      <FillBody>
        <Denied error={query.error} />
        {errorCode(query.error) !== "InventoryReport.AllBranchesDenied" && (
          <BlockState status={status === "ready" && data && data.items.length === 0 ? "empty" : status} emptyMessage={t("inventoryAnalytics.stock.none")}
            errorMessage={query.error?.message} rows={6}>
            {data && (
              <div className="grid gap-3">
                <CostMissingNote show={data.costMissing} count={data.uncostedLines} />
                <p className="text-xs text-muted">{t("inventoryAnalytics.turnover.hint")}</p>
                <section className="kit-frame kit-surface border border-line px-3 py-2">
                  <h2 className="mb-1 text-sm font-bold text-ink">{t("inventoryAnalytics.turnover.categories")}</h2>
                  <table className="w-full border-collapse text-sm" aria-label={t("inventoryAnalytics.turnover.categories")}>
                    <thead>
                      <tr className="border-b border-line text-xs text-muted">
                        <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.stock.col.category")}</th>
                        <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.coverage.kpi.items")}</th>
                        <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.turnover.col.average")}</th>
                        <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.turnover.col.usageValue")}</th>
                        <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.turnover.col.turnover")}</th>
                        <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.turnover.col.daysPerTurn")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.categories.map((row) => (
                        <tr key={row.categoryId ?? "none"} className="border-b border-line last:border-b-0" data-category={row.categoryName ?? ""}>
                          <td className="py-1 text-ink">{row.categoryName ?? t("inventoryAnalytics.turnover.noCategory")}</td>
                          <td className={NUMERIC} dir="ltr">{row.itemCount}</td>
                          <td className={NUMERIC} dir="ltr">{money(row.averageValue)}</td>
                          <td className={NUMERIC} dir="ltr">{money(row.usageValue)}</td>
                          <td className={`${NUMERIC} font-bold`} dir="ltr">{turns(row.turnover)}</td>
                          <td className={NUMERIC} dir="ltr">{days(row.daysPerTurn)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
                <section className="kit-frame kit-surface border border-line px-3 py-2">
                  <h2 className="mb-1 text-sm font-bold text-ink">{t("inventoryAnalytics.cogs.items")}</h2>
                  <table className="w-full border-collapse text-sm" aria-label={t("inventoryAnalytics.turnover.title")}>
                    <thead>
                      <tr className="border-b border-line text-xs text-muted">
                        <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.stock.col.item")}</th>
                        <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.stock.col.category")}</th>
                        <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.turnover.col.opening")}</th>
                        <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.turnover.col.closing")}</th>
                        <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.turnover.col.average")}</th>
                        <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.turnover.col.usageValue")}</th>
                        <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.turnover.col.turnover")}</th>
                        <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.turnover.col.daysPerTurn")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.items.map((item) => (
                        <tr key={item.inventoryItemId} className="border-b border-line last:border-b-0" data-item={item.code}>
                          <td className="py-1 text-ink">
                            <span className="flex items-center gap-1">
                              <UncostedMark missing={item.costMissing} count={item.uncostedLines} />
                              <ItemLinks itemId={item.inventoryItemId} period={period}>{item.name}</ItemLinks>
                            </span>
                          </td>
                          <td className="py-1 text-muted">{item.categoryName ?? "—"}</td>
                          <td className={NUMERIC} dir="ltr">{money(item.openingValue)}</td>
                          <td className={NUMERIC} dir="ltr">{money(item.closingValue)}</td>
                          <td className={NUMERIC} dir="ltr">{money(item.averageValue)}</td>
                          <td className={NUMERIC} dir="ltr">{money(item.usageValue)}</td>
                          <td className={`${NUMERIC} font-bold`} dir="ltr">{turns(item.turnover)}</td>
                          <td className={NUMERIC} dir="ltr">{days(item.daysPerTurn)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              </div>
            )}
          </BlockState>
        )}
      </FillBody>
    </>
  );
}
