import { useState } from "react";
import { AlertTriangle, Download } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ItemLinks } from "../../inventory/components/ItemLinks";
import { useI18n } from "../../../i18n/I18nContext";
import { useCompany } from "../../companies/context/CompanyContext";
import { useBranch } from "../../branches/context/BranchContext";
import { BlockState, Button, ChartCard, FieldInput, FillBody, KpiTile, chartColors, formatNumber } from "../../../shared/components/kit";
import { downloadCsv } from "../../../shared/utils/csv";
import { presetRange, rangeError } from "../../kitchen-analytics/utils/analyticsFormat";
import { useAvtPeriod } from "../api/inventoryAnalyticsApi";
import { AVT_TOPS, avtPeriodCsvColumns, periodRange } from "../utils/avt";

const PRESETS = ["7d", "30d", "90d", "custom"];
const CHART_ITEMS = 10;
const money = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), 2));
const pct = (value) => (value === null || value === undefined ? "—" : `${formatNumber(Number(value), 1)}%`);
const qty = (value) => formatNumber(Number(value), Number.isInteger(Number(value)) ? 0 : 3);

/** The ABC class: A (high cost) stands out; B and C stay quiet. Never colour alone: the letter is the label. */
function AbcBadge({ value }) {
  const { t } = useI18n();
  return (
    <span className={`inline-flex min-w-5 justify-center rounded px-1 text-xs font-bold ${value === "A" ? "bg-accent text-white" : "border border-line text-muted"}`}
      title={t(`inventoryAnalytics.avtPeriod.abc.${value}`)} data-abc={value}>
      {value}
    </span>
  );
}

// The items with the largest variance value, one bar each (missing = loss colour, more than expected = the positive colour).
function TopChart({ items }) {
  const { t } = useI18n();
  const rows = items.slice(0, CHART_ITEMS).map((item) => ({ name: item.name, value: Number(item.gapValue), abc: item.abc, quantity: item.gapQuantity, unit: item.unitSymbol }));
  const axis = { stroke: chartColors.axis, tick: { fontSize: 10, fill: chartColors.axis }, axisLine: false, tickLine: false };
  return (
    <div className="h-full w-full" dir="ltr" data-testid="avt-period-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 12, left: 4, bottom: 0 }}>
          <CartesianGrid stroke={chartColors.grid} strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" tickFormatter={(value) => formatNumber(value, 0)} {...axis} />
          <YAxis type="category" dataKey="name" width={104} {...axis} />
          <Tooltip
            cursor={{ fill: chartColors.grid, opacity: 0.4 }}
            content={({ active, payload }) =>
              active && payload?.[0] ? (
                <div className="kit-frame kit-raised border border-line px-2 py-1 text-xs shadow-lg" dir="auto">
                  <div className="font-bold text-ink">{payload[0].payload.name} · {payload[0].payload.abc}</div>
                  <div className="text-muted">{t("inventoryAnalytics.avtPeriod.col.gapValue")}: <span className="kit-num text-ink" dir="ltr">{money(payload[0].payload.value)}</span></div>
                  <div className="text-muted">{t("inventoryAnalytics.avtPeriod.col.gapQuantity")}: <span className="kit-num text-ink" dir="ltr">{qty(payload[0].payload.quantity)} {payload[0].payload.unit}</span></div>
                </div>
              ) : null
            }
          />
          <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={18} isAnimationActive={false}>
            {rows.map((row) => <Cell key={row.name} fill={row.value > 0 ? chartColors.negative : chartColors.positive} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/**
 * Item 9 -- actual vs theoretical over a period: every count posted in it (each against the items' own earlier counts), by category, and
 * the items with the largest variance value (top 20 or 50), with their ABC class by theoretical usage value; "high cost only" keeps
 * class A (the items making up 80% of it). Inventory.Analytics + flag inventory.analytics.
 */
export function AvtPeriodView() {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const [preset, setPreset] = useState("30d");
  const [custom, setCustom] = useState(() => presetRange("30d"));
  const [top, setTop] = useState(AVT_TOPS[0]);
  const [highCost, setHighCost] = useState(false);
  const period = preset === "custom" ? custom : periodRange(preset);
  const invalid = preset === "custom" ? rangeError(custom.from, custom.to) : null;
  const query = useAvtPeriod(currentCompanyId, currentBranchId, period.from, period.to, top, highCost, !invalid);
  const data = query.data;
  const status = invalid ? "ready" : query.isLoading ? "loading" : query.isError ? "error" : "ready";
  const numeric = "py-1 text-end kit-num";
  const exportCsv = () => downloadCsv(`avt-${data.fromDay}-${data.toDay}`, avtPeriodCsvColumns(t), data.topItems);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <div className="flex overflow-hidden rounded-md border border-line" role="group" aria-label={t("inventoryAnalytics.filter.period")}>
          {PRESETS.map((value) => (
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
        <div className="flex overflow-hidden rounded-md border border-line" role="group" aria-label={t("inventoryAnalytics.avtPeriod.top")}>
          {AVT_TOPS.map((value) => (
            <button key={value} type="button" aria-pressed={top === value} onClick={() => setTop(value)}
              className={`px-2.5 py-1 text-xs font-bold ${top === value ? "bg-accent text-white" : "bg-surface text-muted hover:text-ink"}`}>
              {t("inventoryAnalytics.avtPeriod.topN", { count: value })}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-1.5 text-xs text-muted">
          <input type="checkbox" checked={highCost} onChange={(event) => setHighCost(event.target.checked)} />
          {t("inventoryAnalytics.avtPeriod.highCostOnly")}
        </label>
        {data && (
          <span className="text-xs text-muted" dir="auto">
            {t("inventoryAnalytics.avtPeriod.subtitle", { from: data.fromDay, to: data.toDay, count: data.counts.length })}
          </span>
        )}
        {data?.topItems?.length > 0 && (
          <Button size="sm" icon={<Download size={14} />} onClick={exportCsv}>{t("inventoryAnalytics.avtPeriod.csv")}</Button>
        )}
      </div>

      {invalid && (
        <div className="flex items-center gap-2 rounded-md border border-line bg-raised px-3 py-2 text-sm text-ink">
          <AlertTriangle size={15} aria-hidden="true" />{t(invalid, { max: 92 })}
        </div>
      )}
      {data?.truncated && (
        <div className="flex items-center gap-2 rounded-md border border-line bg-raised px-3 py-2 text-sm text-ink" data-testid="avt-period-truncated">
          <AlertTriangle size={15} aria-hidden="true" />{t("inventoryAnalytics.avtPeriod.truncated", { count: data.counts.length })}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <KpiTile label={t("inventoryAnalytics.avtPeriod.kpi.theoretical")} value={money(data?.theoreticalValue)} status={status} />
        <KpiTile label={t("inventoryAnalytics.avtPeriod.kpi.actual")} value={money(data?.actualValue)} status={status} />
        <KpiTile label={t("inventoryAnalytics.avtPeriod.kpi.gap")} value={money(data?.gapValue)} title={pct(data?.gapPercentOfTheoretical)} status={status} />
        <KpiTile label={t("inventoryAnalytics.avtPeriod.kpi.after")} value={money(data?.afterToleranceValue)} status={status} />
        <KpiTile label={t("inventoryAnalytics.avtPeriod.kpi.highCost")}
          value={data ? t("inventoryAnalytics.avtPeriod.kpi.highCostValue", { count: data.highCostItemCount, total: data.itemCount }) : "—"}
          title={data ? `${t("inventoryAnalytics.avtPeriod.col.gapValue")}: ${money(data.highCostGapValue)}` : undefined} status={status} />
      </div>

      <FillBody>
        <BlockState status={status} errorMessage={query.error?.message} rows={6}>
          {data && data.counts.length === 0 ? (
            <div className="rounded-md border border-line bg-surface px-4 py-6 text-center text-sm text-muted" data-testid="avt-period-empty">
              <b className="block text-ink">{t("inventoryAnalytics.avtPeriod.empty.title")}</b>
              {t("inventoryAnalytics.avtPeriod.empty.message")}
            </div>
          ) : data ? (
            <div className="grid gap-3 lg:grid-cols-3">
              <section className="kit-frame kit-surface border border-line px-3 py-2 lg:col-span-2">
                <h2 className="mb-1 text-sm font-bold text-ink">{t("inventoryAnalytics.avtPeriod.categories.title")}</h2>
                <table className="w-full border-collapse text-sm" aria-label={t("inventoryAnalytics.avtPeriod.categories.title")}>
                  <thead>
                    <tr className="border-b border-line text-xs text-muted">
                      <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.avt.col.category")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avt.col.theoretical")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avt.col.actual")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avtPeriod.col.waste")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avtPeriod.col.manual")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avtPeriod.col.unexplained")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avtPeriod.col.gapValue")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avtPeriod.col.gapPercent")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avtPeriod.col.highCostItems")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.categories.map((category) => (
                      <tr key={category.categoryId ?? "none"} className="border-b border-line last:border-b-0" data-category={category.categoryName ?? ""}>
                        <td className="py-1 text-ink">{category.categoryName ?? t("inventoryAnalytics.menu.noCategory")}</td>
                        <td className={numeric} dir="ltr">{money(category.theoreticalValue)}</td>
                        <td className={numeric} dir="ltr">{money(category.actualValue)}</td>
                        <td className={numeric} dir="ltr">{money(category.wasteValue)}</td>
                        <td className={numeric} dir="ltr">{money(category.manualAdjustmentValue)}</td>
                        <td className={numeric} dir="ltr">{money(category.unexplainedValue)}</td>
                        <td className={`${numeric} ${Number(category.gapValue) > 0 ? "text-danger" : ""}`} dir="ltr">{money(category.gapValue)}</td>
                        <td className={numeric} dir="ltr">{pct(category.gapPercentOfTheoretical)}</td>
                        <td className={numeric} dir="ltr">{category.highCostItemCount} / {category.itemCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
              <div style={{ minHeight: 300 }}>
                <ChartCard title={t("inventoryAnalytics.avtPeriod.chart.title", { count: Math.min(CHART_ITEMS, data.topItems.length) })} height="fill"
                  status={data.topItems.length ? "ready" : "empty"} emptyMessage={t("inventoryAnalytics.avtPeriod.items.none")}>
                  <TopChart items={data.topItems} />
                </ChartCard>
              </div>

              <section className="kit-frame kit-surface border border-line px-3 py-2 lg:col-span-3">
                <header className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-ink">{t("inventoryAnalytics.avtPeriod.items.title", { count: data.top })}</h2>
                  <span className="text-xs text-muted">{t("inventoryAnalytics.avtPeriod.abc.hint")}</span>
                </header>
                <table className="w-full border-collapse text-sm" aria-label={t("inventoryAnalytics.avtPeriod.items.title", { count: data.top })}>
                  <thead>
                    <tr className="border-b border-line text-xs text-muted">
                      <th scope="col" className="py-1 text-start">#</th>
                      <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.avt.col.item")}</th>
                      <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.avtPeriod.col.abc")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avt.col.theoreticalQuantity")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avt.col.actualQuantity")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avtPeriod.col.gapQuantity")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avtPeriod.col.gapValue")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avtPeriod.col.gapPercent")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avtPeriod.col.waste")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avtPeriod.col.unexplained")}</th>
                      <th scope="col" className={numeric}>{t("inventoryAnalytics.avt.col.afterValue")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.topItems.map((item, index) => (
                      <tr key={item.inventoryItemId} className="border-b border-line last:border-b-0" data-item={item.code}>
                        <td className="py-1 kit-num text-muted" dir="ltr">{index + 1}</td>
                        <td className="py-1 text-ink"><ItemLinks itemId={item.inventoryItemId} period={{ from: data.fromDay, to: data.toDay }}>{item.name}</ItemLinks> <span className="text-xs text-muted">{item.categoryName ?? ""}</span></td>
                        <td className="py-1"><AbcBadge value={item.abc} /></td>
                        <td className={numeric} dir="ltr">{qty(item.theoreticalQuantity)} {item.unitSymbol}</td>
                        <td className={numeric} dir="ltr">{qty(item.actualQuantity)}</td>
                        <td className={numeric} dir="ltr">{qty(item.gapQuantity)}</td>
                        <td className={`${numeric} ${Number(item.gapValue) > 0 ? "text-danger" : ""}`} dir="ltr">{money(item.gapValue)}</td>
                        <td className={numeric} dir="ltr">{pct(item.gapPercentOfTheoretical)}</td>
                        <td className={numeric} dir="ltr">{money(item.wasteValue)}</td>
                        <td className={numeric} dir="ltr">{money(item.unexplainedValue)}</td>
                        <td className={numeric} dir="ltr">{money(item.afterToleranceValue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {data.topItems.length === 0 && <p className="py-3 text-center text-sm text-muted">{t("inventoryAnalytics.avtPeriod.items.none")}</p>}
                {data.notComparableCount > 0 && (
                  <p className="pt-2 text-xs text-muted">{t("inventoryAnalytics.avtPeriod.notComparable", { count: data.notComparableCount })}</p>
                )}
              </section>
            </div>
          ) : null}
        </BlockState>
      </FillBody>
    </>
  );
}
