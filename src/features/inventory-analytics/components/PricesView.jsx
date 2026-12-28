import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ItemLinks } from "../../inventory/components/ItemLinks";
import { useI18n } from "../../../i18n/I18nContext";
import { useCompany } from "../../companies/context/CompanyContext";
import { useBranch } from "../../branches/context/BranchContext";
import { useHasPermission } from "../../companies/hooks/useCompanies";
import { BlockState, ChartCard, FieldInput, FillBody, KpiTile, chartColors, formatNumber } from "../../../shared/components/kit";
import { presetRange } from "../../kitchen-analytics/utils/analyticsFormat";
import { useFoodCostLimits, useMaxFoodCostMutation, usePriceMovers, useRecipeCostHistory } from "../api/inventoryAnalyticsApi";
import { parsePercent } from "../utils/avt";
import { lastDays, maxCostLine, pricesCsvColumns, variantName } from "../utils/prices";
import { CsvButton } from "../../../shared/components/CsvButton";

const SELECT = "h-8 rounded-md border border-line bg-canvas px-2 text-sm text-ink";
const money = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), 2));
const price = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), 3));
const pct = (value) => (value === null || value === undefined ? "—" : `${Number(value) > 0 ? "+" : ""}${formatNumber(Number(value), 1)}%`);
const plain = (value) => (value === null || value === undefined ? "—" : `${formatNumber(Number(value), 1)}%`);
const PERIODS = ["30d", "90d"];

// The max food cost cell (Inventory.Configure): empty removes the limit; keyed on its value by the caller.
function MaxInput({ value, label, onSave, disabled }) {
  const { t } = useI18n();
  const [text, setText] = useState(value == null ? "" : String(value));
  const save = () => {
    const parsed = parsePercent(text);
    if (parsed === undefined || parsed === 0 || (parsed !== null && parsed > 100)) {
      toast.error(t("inventoryAnalytics.prices.error.max"));
      setText(value == null ? "" : String(value));
      return;
    }
    if (parsed !== (value ?? null)) onSave(parsed);
  };
  return (
    <FieldInput className="h-7 w-16 text-end" inputMode="decimal" value={text} aria-label={label} disabled={disabled}
      onChange={(event) => setText(event.target.value)} onBlur={save} onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()} />
  );
}

function HistoryChart({ history }) {
  const { t } = useI18n();
  const axis = { stroke: chartColors.axis, tick: { fontSize: 10, fill: chartColors.axis }, axisLine: false, tickLine: false };
  const rows = history.days.map((day) => ({ day: `${Number(day.day.slice(8, 10))}/${Number(day.day.slice(5, 7))}`, cost: day.costPerUnit, sold: day.quantitySold }));
  const max = maxCostLine(history);
  return (
    <div className="h-full w-full" dir="ltr" data-testid="price-history">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={chartColors.grid} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="day" {...axis} />
          <YAxis width={44} tickFormatter={(value) => formatNumber(value, 1)} {...axis} />
          <Tooltip
            content={({ active, payload, label }) =>
              active && payload?.[0] ? (
                <div className="kit-frame kit-raised border border-line px-2 py-1 text-xs shadow-lg" dir="auto">
                  <div className="font-bold text-ink" dir="ltr">{label}</div>
                  <div className="text-muted">{t("inventoryAnalytics.prices.history.costPerUnit")}: <span className="kit-num text-ink" dir="ltr">{money(payload[0].payload.cost)}</span></div>
                  <div className="text-muted">{t("inventoryAnalytics.prices.history.sold")}: <span className="kit-num text-ink" dir="ltr">{formatNumber(Number(payload[0].payload.sold), 0)}</span></div>
                </div>
              ) : null
            }
          />
          {history.currentRecipeCost != null && (
            <ReferenceLine y={Number(history.currentRecipeCost)} stroke={chartColors.axis} strokeDasharray="4 3"
              label={{ value: t("inventoryAnalytics.prices.history.current"), position: "insideTopLeft", fontSize: 10, fill: chartColors.axis }} />
          )}
          {max != null && (
            <ReferenceLine y={max} stroke={chartColors.negative} strokeDasharray="4 3"
              label={{ value: t("inventoryAnalytics.prices.history.max"), position: "insideTopRight", fontSize: 10, fill: chartColors.negative }} />
          )}
          <Line dataKey="cost" stroke={chartColors.primary} strokeWidth={2} dot={{ r: 3 }} connectNulls={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/**
 * Inventory Phase 4.3 -- price intelligence: the price movers of the branch (or of every branch), what they did to the menu, a menu item's
 * actual recipe cost day by day, and each item's food cost against its max (set here with Inventory.Configure).
 */
export function PricesView() {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const [period, setPeriod] = useState("30d");
  const [allBranches, setAllBranches] = useState(false);
  const [variant, setVariant] = useState(null);
  const range = period === "90d" ? lastDays(90) : presetRange("30d");
  const canConfigure = useHasPermission(currentCompanyId, "Inventory.Configure").hasPermission;
  const movers = usePriceMovers(currentCompanyId, currentBranchId, allBranches, range.from, range.to);
  const limits = useFoodCostLimits(currentCompanyId, currentBranchId);
  const chosen = variant ?? limits.data?.variants?.[0]?.productVariantId ?? null;
  const history = useRecipeCostHistory(currentCompanyId, currentBranchId, chosen, range.from, range.to);
  const setMax = useMaxFoodCostMutation(currentCompanyId);
  const data = movers.data;
  const status = movers.isLoading ? "loading" : movers.isError ? "error" : "ready";
  const denied = movers.error?.response?.data?.errors?.[0]?.code === "PriceMovers.AllBranchesDenied";
  const alerts = data?.items.filter((item) => item.isAlert) ?? [];
  const numeric = "py-1 text-end kit-num";

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <div className="flex overflow-hidden rounded-md border border-line" role="group" aria-label={t("inventoryAnalytics.filter.period")}>
          {PERIODS.map((value) => (
            <button key={value} type="button" aria-pressed={period === value} onClick={() => setPeriod(value)}
              className={`px-2.5 py-1 text-xs font-bold ${period === value ? "bg-accent text-white" : "bg-surface text-muted hover:text-ink"}`}>
              {t(`inventoryAnalytics.preset.${value}`)}
            </button>
          ))}
        </div>
        <select className={SELECT} value={allBranches ? "all" : "branch"} aria-label={t("inventoryAnalytics.prices.scope")}
          onChange={(event) => setAllBranches(event.target.value === "all")}>
          <option value="branch">{t("inventoryAnalytics.prices.scope.branch")}</option>
          <option value="all">{t("inventoryAnalytics.prices.scope.all")}</option>
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile label={t("inventoryAnalytics.prices.kpi.impact")} value={money(data?.totalImpact)} status={status} />
        <KpiTile label={t("inventoryAnalytics.prices.kpi.items")} value={data ? `${data.items.length}` : "—"} status={status} />
        <KpiTile label={t("inventoryAnalytics.prices.kpi.alerts", { percent: data ? formatNumber(Number(data.priceAlertPercent), 0) : "10" })}
          value={data ? `${alerts.length}` : "—"} status={status} />
        <KpiTile label={t("inventoryAnalytics.prices.kpi.overMax")} value={limits.data ? `${limits.data.variants.filter((row) => row.isOver).length}` : "—"}
          status={limits.isLoading ? "loading" : limits.isError ? "error" : "ready"} />
      </div>

      <FillBody>
        <div className="grid gap-3 lg:grid-cols-3">
          <section className="kit-frame kit-surface border border-line px-3 py-2 lg:col-span-3">
            <header className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-ink">{t("inventoryAnalytics.prices.movers.title")}</h2>
              {!denied && <CsvButton fileName={`price-movers-${range.from}-${range.to}`} columns={pricesCsvColumns(t)} rows={data?.items} />}
            </header>
            {denied ? (
              <p className="py-3 text-sm text-muted" data-testid="price-denied">{t("inventoryAnalytics.prices.scope.denied")}</p>
            ) : (
              <BlockState status={status === "error" ? "error" : data && data.items.length === 0 ? "empty" : status} emptyMessage={t("inventoryAnalytics.prices.movers.none")}
                errorMessage={movers.error?.message} rows={5}>
                <table className="w-full border-collapse text-sm" aria-label={t("inventoryAnalytics.prices.movers.title")}>
                  <thead>
                    <tr className="border-b border-line text-xs text-muted">
                      <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.avt.col.item")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.prices.col.last")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.prices.col.previous")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.prices.col.change")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.prices.col.vsAverage")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.prices.col.bought")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.prices.col.impact")}</th>
                      <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.prices.col.menu")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.items ?? []).map((item) => (
                      <tr key={item.inventoryItemId} className="border-b border-line last:border-b-0" data-item={item.code}>
                        <td className="py-1 text-ink">
                          <span className="flex items-center gap-1">
                            {item.isAlert && <AlertTriangle size={13} className="text-danger" aria-label={t("inventoryAnalytics.prices.alert")} />}
                            <ItemLinks itemId={item.inventoryItemId} period={range}>{item.name}</ItemLinks>
                          </span>
                        </td>
                        <td className={numeric} dir="ltr">{price(item.lastPrice)}</td>
                        <td className={numeric} dir="ltr">{price(item.previousPrice)}</td>
                        <td className={`${numeric} ${item.isAlert ? "font-bold text-danger" : ""}`} dir="ltr">{pct(item.changePercent)}</td>
                        <td className={numeric} dir="ltr">{pct(item.vsAveragePercent)}</td>
                        <td className={numeric} dir="ltr">{formatNumber(Number(item.quantityBought), 2)} {item.unitSymbol}</td>
                        <td className={`${numeric} ${Number(item.impact) > 0 ? "text-danger" : ""}`} dir="ltr">{money(item.impact)}</td>
                        <td className="py-1 text-xs text-muted" dir="auto">
                          {item.affectedVariantCount > 0
                            ? t("inventoryAnalytics.prices.affected", { count: item.affectedVariantCount, change: money(item.averageVariantCostChange) })
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </BlockState>
            )}
          </section>

          <div className="lg:col-span-2" style={{ height: 300 }}>
            <ChartCard
              title={t("inventoryAnalytics.prices.history.title")}
              height="fill"
              status={history.isLoading ? "loading" : history.isError ? "error" : !chosen || (history.data && history.data.days.length === 0) ? "empty" : "ready"}
              emptyMessage={t("inventoryAnalytics.prices.history.none")}
              actions={limits.data?.variants?.length ? (
                <select className={SELECT} value={chosen ?? ""} aria-label={t("inventoryAnalytics.prices.history.variant")} onChange={(event) => setVariant(event.target.value)}>
                  {limits.data.variants.map((row) => <option key={row.productVariantId} value={row.productVariantId}>{variantName(row)}</option>)}
                </select>
              ) : null}
            >
              {history.data && <HistoryChart history={history.data} />}
            </ChartCard>
          </div>

          <section className="kit-frame kit-surface border border-line px-3 py-2 lg:row-span-2">
            <h2 className="mb-1 text-sm font-bold text-ink">
              {t("inventoryAnalytics.prices.limits.title")}
              {limits.data && <span className="ms-2 text-xs font-normal text-muted">{t("inventoryAnalytics.prices.limits.target", { target: plain(limits.data.targetFoodCostPercent) })}</span>}
            </h2>
            <BlockState status={limits.isLoading ? "loading" : limits.isError ? "error" : limits.data?.variants.length ? "ready" : "empty"}
              emptyMessage={t("inventoryAnalytics.prices.limits.none")} rows={5}>
              <table className="w-full border-collapse text-sm" aria-label={t("inventoryAnalytics.prices.limits.title")}>
                <thead>
                  <tr className="border-b border-line text-xs text-muted">
                    <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.menu.col.item")}</th>
                    <th scope="col" className={numeric}>{t("inventoryAnalytics.menu.col.foodCost")}</th>
                    <th scope="col" className={numeric}>{t("inventoryAnalytics.prices.col.max")}</th>
                  </tr>
                </thead>
                <tbody>
                  {(limits.data?.variants ?? []).map((row) => (
                    <tr key={row.productVariantId} className="border-b border-line last:border-b-0" data-variant={row.productVariantId}>
                      <td className="py-1 text-ink">
                        <span className="flex items-center gap-1">
                          {row.isOver && <AlertTriangle size={13} className="text-danger" aria-label={t("inventoryAnalytics.prices.overMax")} />}
                          {variantName(row)}
                        </span>
                      </td>
                      <td className={`${numeric} ${row.isOver ? "font-bold text-danger" : ""}`} dir="ltr">
                        {row.costMissing ? t("inventoryAnalytics.menu.excluded.CostMissing") : plain(row.foodCostPercent)}
                      </td>
                      <td className="py-1 text-end">
                        {canConfigure ? (
                          <MaxInput key={`${row.productVariantId}:${row.maxFoodCostPercent}`} value={row.maxFoodCostPercent} disabled={setMax.isPending}
                            label={`${t("inventoryAnalytics.prices.col.max")} ${variantName(row)}`}
                            onSave={(percent) => setMax.mutate({ variantId: row.productVariantId, percent }, { onError: () => toast.error(t("inventoryAnalytics.prices.error.max")) })} />
                        ) : (
                          <span className="kit-num" dir="ltr">{plain(row.maxFoodCostPercent)}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </BlockState>
          </section>
        </div>
      </FillBody>
    </>
  );
}
