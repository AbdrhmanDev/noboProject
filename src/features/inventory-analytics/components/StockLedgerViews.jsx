import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { useCompany } from "../../companies/context/CompanyContext";
import { useBranch } from "../../branches/context/BranchContext";
import { BlockState, Button, FieldInput, FillBody, KpiTile, formatNumber } from "../../../shared/components/kit";
import { rangeError } from "../../kitchen-analytics/utils/analyticsFormat";
import { useStockLedger, useStockLedgerLines, useStockValuation } from "../api/inventoryAnalyticsApi";
import { errorCode, scopeOf } from "../utils/stockHealth";
import {
  LEDGER_IN, LEDGER_OUT, LEDGER_PRESETS, MAX_LEDGER_DAYS, columnKey, documentLink, hasWriteOffMovements, ledgerColumns, ledgerCsvColumns, ledgerDifference,
  ledgerLinesCsvColumns, ledgerRange, today, uncostedCsvColumns, uncostedReasons, valuationCsvColumns,
} from "../utils/stockLedger";
import { ROUTES } from "../../../utils/routes";
import { useFeature } from "../../feature-flags/hooks/useFeatures";
import { FEATURE_INVENTORY_WRITE_OFF } from "../../inventory/api/inventoryWriteOffApi";
import { CostMissingNote, CsvButton, Denied, ScopeSelect } from "./StockHealthViews";

// Inventory phase 2, items 5 + 6 -- the stock ledger (ميزان المخزون) with its drill-down to the documents, and the valuation as of a day,
// for the current branch, one of its locations, or the whole company; both list the items without a complete cost.

const NUMERIC = "py-1 px-1 text-end kit-num whitespace-nowrap";
const money = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), 2));
const qty = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), Number.isInteger(Number(value)) ? 0 : 3));
const sum = (columns, keys) => keys.reduce((total, key) => total + Number(columns?.[key]?.value ?? 0), 0);
const balanced = (difference) => Math.abs(difference) < 0.005;

/** A value that has lines without a cost: "not costed (n)" instead of a number that is not the whole truth (the partial value on hover). */
function Value({ cell, missing = false }) {
  const { t } = useI18n();
  if (cell?.uncostedLines > 0 || missing)
    return (
      <span className="text-danger" title={money(cell.value)} data-uncosted={cell.uncostedLines}>
        {cell.uncostedLines > 0 ? t("inventoryAnalytics.ledger.uncosted", { count: cell.uncostedLines }) : t("inventoryAnalytics.ledger.uncostedLine")}
      </span>
    );
  return <>{money(cell?.value)}</>;
}

/** The items without a complete cost and why, with where to fix them (an opening valuation, or a receipt with a price). */
export function UncostedItemsPanel({ items, fileName }) {
  const { t } = useI18n();
  const { currentBranchId } = useBranch();
  if (!items?.length) return null;
  return (
    <section className="kit-frame kit-surface border border-danger px-3 py-2" data-testid="uncosted-items">
      <header className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-1 text-sm font-bold text-ink">
          <AlertTriangle size={14} className="text-danger" aria-hidden="true" />
          {t("inventoryAnalytics.uncosted.title", { count: items.length })}
        </h2>
        <CsvButton fileName={fileName} columns={uncostedCsvColumns(t)} rows={items} />
      </header>
      <p className="mb-1 text-xs text-muted">{t("inventoryAnalytics.uncosted.hint")}</p>
      <div className="max-h-56 overflow-auto">
        <table className="w-full border-collapse text-sm" aria-label={t("inventoryAnalytics.uncosted.title", { count: items.length })}>
          <thead>
            <tr className="border-b border-line text-xs text-muted">
              <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.stock.col.item")}</th>
              <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.ledger.col.location")}</th>
              <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.stock.col.quantity")}</th>
              <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.uncosted.col.reasons")}</th>
              <th scope="col" className="py-1 text-start" />
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={`${item.inventoryLocationId}:${item.inventoryItemId}`} className="border-b border-line last:border-b-0" data-uncosted-item={item.code}>
                <td className="py-1 text-ink"><b>{item.name}</b> <span className="text-xs text-muted">{item.code}</span></td>
                <td className="py-1 text-muted">{item.branchId === currentBranchId ? item.locationName : `${item.branchName} · ${item.locationName}`}</td>
                <td className={NUMERIC} dir="ltr">{qty(item.quantityOnHand)} {item.unitSymbol}</td>
                <td className="py-1 text-xs text-ink">
                  {uncostedReasons(item).map((key) => (
                    <div key={key}>{t(key, { zero: item.zeroCostLines, unvalued: item.unvaluedLines })}</div>
                  ))}
                </td>
                <td className="py-1 text-end text-xs">
                  {item.noCostNow && item.branchId === currentBranchId && (
                    <Link className="font-bold text-accent hover:underline" to={`${ROUTES.INVENTORY}?tab=valuation`}>{t("inventoryAnalytics.uncosted.fix")}</Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function PeriodControls({ preset, setPreset, custom, setCustom }) {
  const { t } = useI18n();
  return (
    <>
      <div className="flex overflow-hidden rounded-md border border-line" role="group" aria-label={t("inventoryAnalytics.filter.period")}>
        {LEDGER_PRESETS.map((value) => (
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
    </>
  );
}

/** The column headers of the ledger, grouped: in, out, adjustments. */
function LedgerHead({ first, cols }) {
  const { t } = useI18n();
  const group = (keys, label) => <th scope="colgroup" colSpan={keys.length} className="px-1 py-0.5 text-center">{t(label)}</th>;
  return (
    <thead>
      <tr className="text-xs text-muted">
        <th scope="col" />
        <th scope="col" />
        {group(cols.in, "inventoryAnalytics.ledger.group.in")}
        {group(cols.out, "inventoryAnalytics.ledger.group.out")}
        {group(cols.adjust, "inventoryAnalytics.ledger.group.adjust")}
        <th scope="col" />
        <th scope="col" />
      </tr>
      <tr className="border-b border-line text-xs text-muted">
        <th scope="col" className="py-1 text-start">{first}</th>
        {cols.all.map((key) => <th key={key} scope="col" className={NUMERIC}>{t(`inventoryAnalytics.ledger.col.${key}`)}</th>)}
        <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.cogs.col.difference")}</th>
      </tr>
    </thead>
  );
}

function BalanceCell({ columns, field = "value" }) {
  const { t } = useI18n();
  const difference = ledgerDifference(columns, field);
  return (
    <td className={`${NUMERIC} ${balanced(difference) ? "" : "text-danger"}`} dir="ltr">
      {balanced(difference)
        ? <CheckCircle2 size={13} className="inline text-success" aria-label={t("inventoryAnalytics.cogs.balanced")} />
        : <span className="inline-flex items-center gap-1"><AlertTriangle size={13} aria-label={t("inventoryAnalytics.cogs.unbalanced")} />{money(difference)}</span>}
    </td>
  );
}

/** One item at one location: its lines in the period, each with its column, the document behind it and the running balance. */
function LedgerLinesPanel({ row, period, cols, onClose }) {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const [column, setColumn] = useState("");
  const query = useStockLedgerLines(currentCompanyId, row.branchId, row.inventoryLocationId, row.inventoryItemId, period.from, period.to);
  const data = query.data;
  const lines = (data?.lines ?? []).filter((line) => !column || columnKey(line.column) === column);
  const status = query.isLoading ? "loading" : query.isError ? "error" : "ready";
  return (
    <section className="kit-frame kit-surface border border-accent px-3 py-2" data-testid="ledger-lines" aria-label={t("inventoryAnalytics.ledger.lines.title")}>
      <header className="mb-1 flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-bold text-ink">
          {t("inventoryAnalytics.ledger.lines.title")}: {row.name} · {row.locationName}
        </h2>
        <select className="h-8 rounded-md border border-line bg-canvas px-2 text-sm text-ink" value={column} aria-label={t("inventoryAnalytics.ledger.col.column")}
          onChange={(event) => setColumn(event.target.value)}>
          <option value="">{t("inventoryAnalytics.ledger.lines.all")}</option>
          {cols.all.filter((key) => key !== "opening" && key !== "closing" && key !== "transitLoss").map((key) => (
            <option key={key} value={key}>{t(`inventoryAnalytics.ledger.col.${key}`)}</option>
          ))}
        </select>
        <span className="ms-auto flex gap-2">
          <CsvButton fileName={`stock-ledger-${row.code}-${period.from}-${period.to}`} columns={ledgerLinesCsvColumns(t)} rows={lines} />
          <Button size="sm" icon={<X size={14} />} onClick={onClose}>{t("inventoryAnalytics.ledger.lines.close")}</Button>
        </span>
      </header>
      <BlockState status={status} errorMessage={query.error?.message} rows={4}>
        {data && (
          <>
            <p className="mb-1 text-xs text-muted">
              {t("inventoryAnalytics.ledger.lines.balances", {
                openingQuantity: qty(data.opening.quantity), openingValue: money(data.opening.value),
                closingQuantity: qty(data.closing.quantity), closingValue: money(data.closing.value), unit: data.unitSymbol,
              })}
            </p>
            {data.isTruncated && <p className="mb-1 text-xs text-danger" data-testid="ledger-lines-truncated">{t("inventoryAnalytics.ledger.lines.truncated")}</p>}
            <div className="max-h-80 overflow-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line text-xs text-muted">
                    {["date", "column", "document", "reason"].map((key) => (
                      <th key={key} scope="col" className="py-1 text-start">{t(`inventoryAnalytics.ledger.col.${key}`)}</th>
                    ))}
                    {["quantityDelta", "unitCost", "valueDelta", "runningQuantity", "runningValue"].map((key) => (
                      <th key={key} scope="col" className={NUMERIC}>{t(`inventoryAnalytics.ledger.col.${key}`)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line) => {
                    const to = documentLink(line, currentBranchId);
                    const label = line.documentType
                      ? `${t(`inventoryAnalytics.ledger.doc.${line.documentType}`)}${line.documentNumber ? ` #${line.documentNumber}` : ""}`
                      : "—";
                    return (
                      <tr key={line.stockTransactionId} className="border-b border-line last:border-b-0" data-line={line.column}>
                        <td className="py-1 text-muted" dir="ltr">{line.createdAtUtc.slice(0, 16).replace("T", " ")}</td>
                        <td className="py-1 text-ink">{t(`inventoryAnalytics.ledger.col.${columnKey(line.column)}`)}</td>
                        <td className="py-1">{to ? <Link className="text-accent hover:underline" to={to}>{label}</Link> : <span className="text-muted">{label}</span>}</td>
                        <td className="py-1 text-xs text-muted">{line.reason ?? ""}</td>
                        <td className={NUMERIC} dir="ltr">{qty(line.quantityDelta)}</td>
                        <td className={NUMERIC} dir="ltr">{line.uncosted ? <span className="text-danger">{t("inventoryAnalytics.ledger.uncostedLine")}</span> : money(line.unitCost)}</td>
                        <td className={NUMERIC} dir="ltr">{money(line.valueDelta)}</td>
                        <td className={NUMERIC} dir="ltr">{qty(line.runningQuantity)}</td>
                        <td className={NUMERIC} dir="ltr">{money(line.runningValue)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </BlockState>
    </section>
  );
}

/**
 * The stock ledger for a period: per item and location the opening, what came in and went out by kind, the count and manual adjustments,
 * the closing (quantity and value), with totals per location, the bridge to COGS, and a click on an item for its lines and documents.
 */
export function StockLedgerView() {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const [scopeValue, setScopeValue] = useState("branch");
  const [preset, setPreset] = useState("30d");
  const [custom, setCustom] = useState(() => ledgerRange("30d"));
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(null);
  const period = ledgerRange(preset, custom);
  const invalid = preset === "custom" ? rangeError(custom.from, custom.to) : null;
  const scope = scopeOf(scopeValue, currentBranchId);
  const query = useStockLedger(currentCompanyId, scope, period.from, period.to, !invalid);
  const data = query.data;
  const status = invalid ? "ready" : query.isLoading ? "loading" : query.isError ? "error" : "ready";
  const totals = data?.totals;
  const showBranch = data?.scope === "Company";
  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (data?.rows ?? []).filter((row) => !needle || row.name.toLowerCase().includes(needle) || row.code.toLowerCase().includes(needle));
  }, [data, search]);
  // Item 7: the write-off columns only for a company with pending write-off, and only when something moved in them.
  const writeOffFeature = useFeature(FEATURE_INVENTORY_WRITE_OFF);
  const cols = ledgerColumns(writeOffFeature.enabled && hasWriteOffMovements(data));
  const where = (row) => (showBranch ? `${row.branchName} · ${row.locationName}` : row.locationName);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <PeriodControls preset={preset} setPreset={setPreset} custom={custom} setCustom={setCustom} />
        <ScopeSelect value={scopeValue} onChange={(value) => { setScopeValue(value); setOpen(null); }} />
        <FieldInput type="search" value={search} placeholder={t("inventoryAnalytics.ledger.search")} aria-label={t("inventoryAnalytics.ledger.search")}
          onChange={(event) => setSearch(event.target.value)} />
        <span className="ms-auto">
          <CsvButton fileName={`stock-ledger-${period.from}-${period.to}`} columns={ledgerCsvColumns(t, cols.all)} rows={rows} />
        </span>
      </div>

      {invalid && (
        <div className="flex items-center gap-2 rounded-md border border-line bg-raised px-3 py-2 text-sm text-ink">
          <AlertTriangle size={15} aria-hidden="true" />{t(invalid, { max: MAX_LEDGER_DAYS })}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile label={t("inventoryAnalytics.ledger.kpi.opening")} value={money(totals?.opening.value)} status={status} />
        <KpiTile label={t("inventoryAnalytics.ledger.kpi.in")} value={totals ? money(sum(totals, LEDGER_IN)) : "—"} status={status} />
        <KpiTile label={t("inventoryAnalytics.ledger.kpi.out")} value={totals ? money(sum(totals, LEDGER_OUT)) : "—"} status={status} />
        <KpiTile label={t("inventoryAnalytics.ledger.kpi.closing")} value={money(totals?.closing.value)} status={status} />
      </div>

      <FillBody>
        <Denied error={query.error} />
        {errorCode(query.error) !== "InventoryReport.AllBranchesDenied" && (
          <BlockState status={status} errorMessage={query.error?.message} rows={6}>
            {data && (
              <div className="grid gap-3">
                <CostMissingNote show={data.costMissing} count={data.uncostedLines} />
                <UncostedItemsPanel items={data.uncosted} fileName={`uncosted-items-${period.to}`} />
                {open && <LedgerLinesPanel key={`${open.inventoryLocationId}:${open.inventoryItemId}`} row={open} period={period} cols={cols} onClose={() => setOpen(null)} />}

                <section className="kit-frame kit-surface border border-line px-3 py-2">
                  <h2 className="mb-1 text-sm font-bold text-ink">{t("inventoryAnalytics.ledger.locations")}</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-sm" aria-label={t("inventoryAnalytics.ledger.locations")}>
                      <LedgerHead first={t("inventoryAnalytics.ledger.col.location")} cols={cols} />
                      <tbody>
                        {[...data.locations.map((row) => ({ key: row.inventoryLocationId, label: showBranch ? `${row.branchName} · ${row.name}` : row.name, columns: row.columns })),
                          { key: "total", label: t("inventoryAnalytics.cogs.total"), columns: data.totals, total: true }].map((row) => (
                          <tr key={row.key} className={`border-b border-line last:border-b-0 ${row.total ? "font-bold" : ""}`} data-ledger-location={row.key}>
                            <td className="py-1 text-ink">{row.label}</td>
                            {cols.all.map((key) => <td key={key} className={NUMERIC} dir="ltr"><Value cell={row.columns[key]} /></td>)}
                            <BalanceCell columns={row.columns} />
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted" data-testid="ledger-cogs-link">
                    <Info size={12} aria-hidden="true" />
                    {t("inventoryAnalytics.ledger.cogsLink", {
                      sales: money(data.cogsLink.sales), returns: money(data.cogsLink.salesReturns), refundWaste: money(data.cogsLink.refundWaste),
                      voidWaste: money(data.cogsLink.voidWaste), sold: money(data.cogsLink.cogsSold),
                    })}
                  </p>
                </section>

                <section className="kit-frame kit-surface border border-line px-3 py-2">
                  <h2 className="mb-1 text-sm font-bold text-ink">{t("inventoryAnalytics.ledger.rows")}</h2>
                  <p className="mb-1 text-xs text-muted">{t("inventoryAnalytics.ledger.rows.hint")}</p>
                  <BlockState status={rows.length ? "ready" : "empty"} emptyMessage={t("inventoryAnalytics.stock.none")} rows={4}>
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-sm" aria-label={t("inventoryAnalytics.ledger.rows")}>
                        <LedgerHead first={t("inventoryAnalytics.stock.col.item")} cols={cols} />
                        <tbody>
                          {rows.map((row) => {
                            const selected = open?.inventoryItemId === row.inventoryItemId && open?.inventoryLocationId === row.inventoryLocationId;
                            return (
                              <tr key={`${row.inventoryLocationId}:${row.inventoryItemId}`} data-ledger-row={`${row.locationCode}:${row.code}`}
                                className={`border-b border-line last:border-b-0 ${selected ? "bg-raised" : ""}`}>
                                <td className="py-1 text-ink">
                                  <button type="button" className="flex items-center gap-1 text-start hover:underline" onClick={() => setOpen(row)}
                                    aria-label={t("inventoryAnalytics.ledger.open", { name: row.name, location: row.locationName })}>
                                    {row.costMissing && <AlertTriangle size={13} className="text-danger" aria-label={t("inventoryAnalytics.stock.costMissing")} />}
                                    <span><b>{row.name}</b> <span className="text-xs text-muted">{row.unitSymbol}</span></span>
                                  </button>
                                  <span className="block text-xs text-muted">{where(row)}</span>
                                </td>
                                {cols.all.map((key) => (
                                  <td key={key} className={NUMERIC} dir="ltr">
                                    <span className="block text-xs text-muted">{key === "revaluation" ? "" : qty(row.columns[key]?.quantity)}</span>
                                    <Value cell={row.columns[key]} />
                                  </td>
                                ))}
                                <BalanceCell columns={row.columns} field="quantity" />
                              </tr>
                            );
                          })}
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

/** Quantity and book value per item and location at the end of a day (local), with totals per location; equals the ledger's closing. */
export function StockValuationView() {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const [scopeValue, setScopeValue] = useState("branch");
  const max = today();
  const [day, setDay] = useState(max);
  const invalid = !day ? "kitchenAnalytics.range.required" : day > max ? "inventoryAnalytics.valuation.future" : null;
  const scope = scopeOf(scopeValue, currentBranchId);
  const query = useStockValuation(currentCompanyId, scope, day, !invalid);
  const data = query.data;
  const status = invalid ? "ready" : query.isLoading ? "loading" : query.isError ? "error" : "ready";
  const showBranch = data?.scope === "Company";
  const uncostedRows = data?.rows.filter((row) => row.costMissing).length ?? 0;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <FieldInput type="date" value={day} max={max} aria-label={t("inventoryAnalytics.valuation.date")} onChange={(event) => setDay(event.target.value)} />
        <ScopeSelect value={scopeValue} onChange={setScopeValue} />
        <span className="ms-auto">
          <CsvButton fileName={`stock-valuation-${day}`} columns={valuationCsvColumns(t)} rows={data?.rows} />
        </span>
      </div>

      {invalid && (
        <div className="flex items-center gap-2 rounded-md border border-line bg-raised px-3 py-2 text-sm text-ink">
          <AlertTriangle size={15} aria-hidden="true" />{t(invalid)}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <KpiTile label={t("inventoryAnalytics.valuation.kpi.total")} value={money(data?.totalValue)} status={status} />
        <KpiTile label={t("inventoryAnalytics.valuation.kpi.rows")} value={data ? String(data.rows.length) : "—"} status={status} />
        <KpiTile label={t("inventoryAnalytics.valuation.kpi.uncosted")} value={data ? String(uncostedRows) : "—"} status={status} />
      </div>

      <FillBody>
        <Denied error={query.error} />
        {errorCode(query.error) !== "InventoryReport.AllBranchesDenied" && (
          <BlockState status={status} errorMessage={query.error?.message} rows={6}>
            {data && (
              <div className="grid gap-3">
                <p className="flex items-center gap-1 text-xs text-muted"><Info size={12} aria-hidden="true" />{t("inventoryAnalytics.valuation.hint", { day: data.asOfDay })}</p>
                <CostMissingNote show={data.costMissing} count={data.uncostedLines} />
                <UncostedItemsPanel items={data.uncosted} fileName={`uncosted-items-${day}`} />
                <section className="kit-frame kit-surface border border-line px-3 py-2">
                  <h2 className="mb-1 text-sm font-bold text-ink">{t("inventoryAnalytics.ledger.locations")}</h2>
                  <table className="w-full border-collapse text-sm" aria-label={t("inventoryAnalytics.ledger.locations")}>
                    <thead>
                      <tr className="border-b border-line text-xs text-muted">
                        <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.ledger.col.location")}</th>
                        <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.valuation.col.items")}</th>
                        <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.stock.col.value")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...data.locations.map((row) => ({ ...row, key: row.inventoryLocationId, label: showBranch ? `${row.branchName} · ${row.name}` : row.name })),
                        { key: "total", label: t("inventoryAnalytics.cogs.total"), itemCount: data.rows.length, value: data.totalValue, costMissing: data.costMissing, total: true }]
                        .map((row) => (
                          <tr key={row.key} className={`border-b border-line last:border-b-0 ${row.total ? "font-bold" : ""}`} data-valuation-location={row.key}>
                            <td className="py-1 text-ink">
                              <span className="flex items-center gap-1">
                                {row.costMissing && <AlertTriangle size={13} className="text-danger" aria-label={t("inventoryAnalytics.stock.costMissing")} />}
                                {row.label}
                              </span>
                            </td>
                            <td className={NUMERIC} dir="ltr">{row.itemCount}</td>
                            <td className={NUMERIC} dir="ltr">{money(row.value)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </section>
                <section className="kit-frame kit-surface border border-line px-3 py-2">
                  <h2 className="mb-1 text-sm font-bold text-ink">{t("inventoryAnalytics.ledger.rows")}</h2>
                  <BlockState status={data.rows.length ? "ready" : "empty"} emptyMessage={t("inventoryAnalytics.stock.none")} rows={4}>
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-sm" aria-label={t("inventoryAnalytics.ledger.rows")}>
                        <thead>
                          <tr className="border-b border-line text-xs text-muted">
                            <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.stock.col.item")}</th>
                            <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.ledger.col.location")}</th>
                            <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.stock.col.category")}</th>
                            <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.stock.col.quantity")}</th>
                            <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.valuation.col.average")}</th>
                            <th scope="col" className={NUMERIC}>{t("inventoryAnalytics.stock.col.value")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.rows.map((row) => (
                            <tr key={`${row.inventoryLocationId}:${row.inventoryItemId}`} className="border-b border-line last:border-b-0"
                              data-valuation-row={`${row.locationCode}:${row.code}`}>
                              <td className="py-1 text-ink">
                                <span className="flex items-center gap-1">
                                  {row.costMissing && <AlertTriangle size={13} className="text-danger" aria-label={t("inventoryAnalytics.stock.costMissing")} />}
                                  <b>{row.name}</b>
                                </span>
                              </td>
                              <td className="py-1 text-muted">{showBranch ? `${row.branchName} · ${row.locationName}` : row.locationName}</td>
                              <td className="py-1 text-muted">{row.categoryName ?? "—"}</td>
                              <td className={NUMERIC} dir="ltr">{qty(row.quantity)} {row.unitSymbol}</td>
                              <td className={NUMERIC} dir="ltr">{money(row.averageUnitCost)}</td>
                              <td className={NUMERIC} dir="ltr">
                                <Value cell={{ value: row.value, uncostedLines: row.uncostedLines }} missing={row.costMissing} />
                              </td>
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
