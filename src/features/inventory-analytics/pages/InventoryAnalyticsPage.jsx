import { useMemo, useState } from "react";
import { AlertTriangle, ArrowLeftRight, Info } from "lucide-react";
import { CartesianGrid, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";
import AppLayout from "../../../components/AppLayout";
import { useI18n } from "../../../i18n/I18nContext";
import { useCompany } from "../../companies/context/CompanyContext";
import { useBranch } from "../../branches/context/BranchContext";
import { BlockState, ChartCard, ControlPanel, FieldInput, FillBody, FillPage, KpiTile, chartColors, formatNumber } from "../../../shared/components/kit";
import { presetRange, rangeError } from "../../kitchen-analytics/utils/analyticsFormat";
import { useMenuEngineering } from "../api/inventoryAnalyticsApi";
import { AvtView } from "../components/AvtView";
import { AvtPeriodView } from "../components/AvtPeriodView";
import { PricesView } from "../components/PricesView";
import { CogsView, DaysOnHandView, SlowStockView, TurnoverView } from "../components/StockHealthViews";
import { StockLedgerView, StockValuationView } from "../components/StockLedgerViews";
import { initialTab } from "../utils/prices";
import { CLASS_COLOR, MENU_CLASSES, categoryKey, groupByProduct, menuCsvColumns, movement, variantLabel } from "../utils/menuEngineering";
import { CsvButton } from "../../../shared/components/CsvButton";
import { ROUTES } from "../../../utils/routes";
import "../styles/inventory-analytics.css";

const PRESETS = ["7d", "30d", "90d", "custom"];
const SELECT = "h-8 rounded-md border border-line bg-canvas px-2 text-sm text-ink";
const money = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), 2));
const pct = (value) => (value === null || value === undefined ? "—" : `${formatNumber(Number(value), 1)}%`);
const qty = (value) => formatNumber(Number(value), Number.isInteger(Number(value)) ? 0 : 3);

function range(preset, custom) {
  if (preset === "custom") return custom;
  if (preset === "90d") {
    const to = presetRange("7d").to;
    const from = new Date(`${to}T00:00:00`);
    from.setDate(from.getDate() - 89);
    return { from: `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, "0")}-${String(from.getDate()).padStart(2, "0")}`, to };
  }
  return presetRange(preset);
}

export function ClassBadge({ value }) {
  const { t } = useI18n();
  return (
    <span className="me-badge" data-class={value}>
      <i className="me-dot" style={{ background: CLASS_COLOR[value] }} aria-hidden="true" />
      {t(`inventoryAnalytics.menu.class.${value}`)}
    </span>
  );
}

function MenuTooltip({ active, payload }) {
  const { t } = useI18n();
  const item = active && payload?.[0]?.payload;
  if (!item) return null;
  const variant = variantLabel(item);
  return (
    <div className="kit-frame kit-raised border border-line px-2 py-1.5 text-xs shadow-lg" dir="auto">
      <div className="mb-1 font-bold text-ink">{item.productName}{variant ? ` · ${variant}` : ""}</div>
      <div className="mb-1"><ClassBadge value={item.class} /></div>
      <div className="text-muted">{t("inventoryAnalytics.menu.col.mix")}: <span className="kit-num text-ink" dir="ltr">{pct(item.menuMixPercent)}</span></div>
      <div className="text-muted">{t("inventoryAnalytics.menu.col.cm")}: <span className="kit-num text-ink" dir="ltr">{money(item.contributionMargin)}</span></div>
      <div className="text-muted">{t("inventoryAnalytics.menu.col.quantity")}: <span className="kit-num text-ink" dir="ltr">{qty(item.quantity)}</span></div>
    </div>
  );
}

// Menu mix % (x) against the contribution margin per unit (y), one dot per variant, coloured by its class; the dashed lines are the
// category's thresholds (70% of the fair share, the weighted average margin) -- one axis each, both in their own unit.
function MenuScatter({ category }) {
  const { t } = useI18n();
  const axis = { stroke: chartColors.axis, tick: { fontSize: 10, fill: chartColors.axis }, axisLine: false, tickLine: false };
  const maxMix = Math.max(Number(category.popularityThresholdPercent) * 1.5, ...category.items.map((item) => Number(item.menuMixPercent))) * 1.05;
  return (
    <div className="h-full w-full" dir="ltr" data-testid="menu-scatter">
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
          <CartesianGrid stroke={chartColors.grid} strokeDasharray="3 3" />
          <XAxis type="number" dataKey="menuMixPercent" domain={[0, Math.ceil(maxMix)]} tickFormatter={(value) => `${value}%`} {...axis}
            label={{ value: t("inventoryAnalytics.menu.axis.mix"), position: "insideBottomRight", offset: -2, fontSize: 10, fill: chartColors.axis }} />
          <YAxis type="number" dataKey="contributionMargin" width={44} tickFormatter={(value) => formatNumber(value, 0)} {...axis}
            label={{ value: t("inventoryAnalytics.menu.axis.cm"), angle: -90, position: "insideLeft", fontSize: 10, fill: chartColors.axis }} />
          <ZAxis range={[90, 90]} />
          <ReferenceLine x={Number(category.popularityThresholdPercent)} stroke={chartColors.axis} strokeDasharray="4 3" />
          <ReferenceLine y={Number(category.averageContributionMargin)} stroke={chartColors.axis} strokeDasharray="4 3" />
          <Tooltip content={<MenuTooltip />} cursor={{ strokeDasharray: "3 3" }} />
          {MENU_CLASSES.map((name) => (
            <Scatter key={name} name={name} data={category.items.filter((item) => item.class === name)} fill={CLASS_COLOR[name]}
              stroke="var(--nobo-surface)" strokeWidth={2} isAnimationActive={false} />
          ))}
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}

function ClassLegend({ counts }) {
  const { t } = useI18n();
  return MENU_CLASSES.map((name) => (
    <span key={name} className="flex items-center gap-1">
      <i className="me-dot" style={{ background: CLASS_COLOR[name] }} aria-hidden="true" />
      <span>{t(`inventoryAnalytics.menu.class.${name}`)}</span>
      {counts && <span className="kit-num text-ink" dir="ltr">{counts[name] ?? 0}</span>}
    </span>
  ));
}

function ActionsCard({ category }) {
  const { t } = useI18n();
  const counts = Object.fromEntries(MENU_CLASSES.map((name) => [name, category.items.filter((item) => item.class === name).length]));
  return (
    <ChartCard title={t("inventoryAnalytics.menu.actions.title")} height="fill">
      <ul className="space-y-2 text-sm" data-testid="menu-actions">
        {MENU_CLASSES.map((name) => (
          <li key={name} className="flex gap-2">
            <i className="me-dot mt-1.5" style={{ background: CLASS_COLOR[name] }} aria-hidden="true" />
            <div className="min-w-0">
              <div className="font-bold text-ink">
                {t(`inventoryAnalytics.menu.class.${name}`)} <span className="kit-num text-muted" dir="ltr">({counts[name]})</span>
              </div>
              <div className="text-xs text-muted">{t(`inventoryAnalytics.menu.class.${name}.rule`)}</div>
              <div className="text-xs text-ink">{t(`inventoryAnalytics.menu.class.${name}.action`)}</div>
            </div>
          </li>
        ))}
      </ul>
    </ChartCard>
  );
}

function VariantsTable({ category }) {
  const { t } = useI18n();
  const groups = useMemo(() => groupByProduct(category.items), [category]);
  const numeric = "py-1 text-end kit-num";
  return (
    <table className="w-full border-collapse text-sm" aria-label={t("inventoryAnalytics.menu.table")}>
      <thead className="sticky top-0 bg-surface">
        <tr className="border-b border-line text-xs text-muted">
          <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.menu.col.item")}</th>
          <th scope="col" className="py-1 text-start">{t("inventoryAnalytics.menu.col.class")}</th>
          <th scope="col" className={numeric}>{t("inventoryAnalytics.menu.col.quantity")}</th>
          <th scope="col" className={numeric}>{t("inventoryAnalytics.menu.col.mix")}</th>
          <th scope="col" className={numeric}>{t("inventoryAnalytics.menu.col.price")}</th>
          <th scope="col" className={numeric}>{t("inventoryAnalytics.menu.col.cost")}</th>
          <th scope="col" className={numeric}>{t("inventoryAnalytics.menu.col.cm")}</th>
          <th scope="col" className={numeric}>{t("inventoryAnalytics.menu.col.totalCm")}</th>
          <th scope="col" className={numeric}>{t("inventoryAnalytics.menu.col.foodCost")}</th>
        </tr>
      </thead>
      {groups.map((group) => {
        const single = group.items.length === 1;
        return (
          <tbody key={group.productId} data-product={group.productName}>
            {!single && (
              <tr className="border-b border-line bg-raised">
                <th scope="rowgroup" colSpan={7} className="py-1 text-start font-bold text-ink">{group.productName}</th>
                <td className={`${numeric} font-bold text-ink`} dir="ltr">{money(group.totalContributionMargin)}</td>
                <td />
              </tr>
            )}
            {group.items.map((item) => {
              const was = movement(item);
              const label = single ? `${item.productName}${variantLabel(item) ? ` · ${variantLabel(item)}` : ""}` : variantLabel(item) || item.variantName;
              return (
                <tr key={item.productVariantId} className="border-b border-line last:border-b-0" data-variant={item.productVariantId}>
                  <td className={`py-1 text-ink ${single ? "font-bold" : "ps-4"}`}>{label}</td>
                  <td className="py-1">
                    <span className="flex flex-wrap items-center gap-1">
                      <ClassBadge value={item.class} />
                      {was && (
                        <span className="flex items-center gap-0.5 text-xs text-muted" title={t("inventoryAnalytics.menu.was", { class: t(`inventoryAnalytics.menu.class.${was}`) })}>
                          <ArrowLeftRight size={11} aria-hidden="true" />
                          {t("inventoryAnalytics.menu.was", { class: t(`inventoryAnalytics.menu.class.${was}`) })}
                        </span>
                      )}
                    </span>
                  </td>
                  <td className={numeric} dir="ltr">{qty(item.quantity)}</td>
                  <td className={numeric} dir="ltr">{pct(item.menuMixPercent)}</td>
                  <td className={numeric} dir="ltr">{money(item.averagePrice)}</td>
                  <td className={numeric} dir="ltr">{money(item.averageCost)}</td>
                  <td className={numeric} dir="ltr">{money(item.contributionMargin)}</td>
                  <td className={numeric} dir="ltr">{money(item.totalContributionMargin)}</td>
                  <td className={numeric} dir="ltr">{pct(item.foodCostPercent)}</td>
                </tr>
              );
            })}
          </tbody>
        );
      })}
    </table>
  );
}

function ExcludedCard({ rows }) {
  const { t } = useI18n();
  if (!rows.length) return null;
  return (
    <ChartCard title={t("inventoryAnalytics.menu.excluded.title", { count: rows.length })} height="fill"
      actions={<span className="flex items-center gap-1"><Info size={12} aria-hidden="true" />{t("inventoryAnalytics.menu.excluded.hint")}</span>}>
      <ul className="space-y-1 text-sm" data-testid="menu-excluded">
        {rows.map((row) => (
          <li key={row.productVariantId} className="flex items-center justify-between gap-2">
            <span className="truncate text-ink">{row.productName}{variantLabel(row) ? ` · ${variantLabel(row)}` : ""}</span>
            <span className="shrink-0 text-xs text-muted">{t(`inventoryAnalytics.menu.excluded.${row.reason}`)}</span>
          </li>
        ))}
      </ul>
    </ChartCard>
  );
}

/**
 * 4.2: menu engineering. Per variant (sizes differ in price and cost), classified within its
 * menu category as Star / Plowhorse / Puzzle / Dog, with the quadrant chart, what to do per class, the variants grouped by product and
 * the move since the previous period of the same length. Inventory.Analytics + flag inventory.analytics.
 */
function MenuEngineeringView() {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const [preset, setPreset] = useState("30d");
  const [custom, setCustom] = useState(() => presetRange("30d"));
  const [selected, setSelected] = useState(null);
  const period = range(preset, custom);
  const invalid = preset === "custom" ? rangeError(custom.from, custom.to) : null;
  const query = useMenuEngineering(currentCompanyId, currentBranchId, period.from, period.to, !invalid);
  const data = query.data;
  const categories = data?.categories ?? [];
  const category = categories.find((entry) => categoryKey(entry) === selected) ?? categories[0] ?? null;
  const status = invalid ? "ready" : query.isLoading ? "loading" : query.isError ? "error" : "ready";
  const empty = data && categories.length === 0;
  const categoryName = (entry) => entry.categoryName ?? t("inventoryAnalytics.menu.noCategory");
  const classified = categories.reduce((sum, entry) => sum + entry.itemCount, 0);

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
          {categories.length > 0 && (
            <select className={SELECT} value={category ? categoryKey(category) : ""} aria-label={t("inventoryAnalytics.filter.category")}
              onChange={(event) => setSelected(event.target.value)}>
              {categories.map((entry) => (
                <option key={categoryKey(entry)} value={categoryKey(entry)}>{categoryName(entry)} ({entry.itemCount})</option>
              ))}
            </select>
          )}
          {data && (
            <span className="text-xs text-muted" dir="auto">
              {t("inventoryAnalytics.subtitle", { from: data.fromDay, to: data.toDay, previousFrom: data.previousFromDay, previousTo: data.previousToDay })}
            </span>
          )}
        </div>

        {invalid && (
          <div className="flex items-center gap-2 rounded-md border border-line bg-raised px-3 py-2 text-sm text-ink">
            <AlertTriangle size={15} aria-hidden="true" />{t(invalid, { max: 92 })}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KpiTile label={t("inventoryAnalytics.kpi.netSales")} value={money(data?.netSales)} status={status} />
          <KpiTile label={t("inventoryAnalytics.kpi.margin")} value={money(data?.totalContributionMargin)} status={status} />
          <KpiTile label={t("inventoryAnalytics.kpi.foodCost")} value={pct(data?.foodCostPercent)} status={status} />
          <KpiTile label={t("inventoryAnalytics.kpi.classified")} value={data ? `${classified}` : "—"} status={status} />
        </div>

        <FillBody>
          <BlockState status={status} errorMessage={query.error?.message} rows={6}>
            {empty ? (
              <div className="rounded-md border border-line bg-surface px-4 py-6 text-center text-sm text-muted" data-testid="menu-empty">
                <b className="block text-ink">{t("inventoryAnalytics.menu.empty.title")}</b>
                {t("inventoryAnalytics.menu.empty.message")}
                {data.excluded.length > 0 && <div className="mt-3 text-start" style={{ height: 220 }}><ExcludedCard rows={data.excluded} /></div>}
              </div>
            ) : category ? (
              <div className="grid gap-3 lg:grid-cols-3">
                <div className="lg:col-span-2" style={{ height: 340 }}>
                  <ChartCard title={t("inventoryAnalytics.menu.chart", { category: categoryName(category) })} height="fill"
                    actions={<ClassLegend />}>
                    <MenuScatter category={category} />
                  </ChartCard>
                </div>
                <div style={{ height: 340 }}><ActionsCard category={category} /></div>
                <div className="lg:col-span-3">
                  <section className="kit-frame kit-surface border border-line px-3 py-2">
                    <header className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                      <h2 className="text-sm font-bold text-ink">{categoryName(category)}</h2>
                      <span className="flex flex-wrap items-center gap-2">
                        <span dir="auto">
                          {t("inventoryAnalytics.menu.thresholds", {
                            mix: pct(category.popularityThresholdPercent),
                            cm: money(category.averageContributionMargin),
                          })}
                        </span>
                        <CsvButton fileName={`menu-engineering-${period.from}-${period.to}`} columns={menuCsvColumns(t)} rows={category.items} />
                      </span>
                    </header>
                    <VariantsTable category={category} />
                  </section>
                </div>
                {data.excluded.length > 0 && (
                  <div className="lg:col-span-3" style={{ maxHeight: 260 }}><ExcludedCard rows={data.excluded} /></div>
                )}
              </div>
            ) : null}
          </BlockState>
        </FillBody>
    </>
  );
}

const VIEWS = ["menu", "avt", "avtPeriod", "prices", "cogs", "ledger", "valuation", "turnover", "coverage", "slow"];
const VIEW_COMPONENTS = {
  avt: AvtView, avtPeriod: AvtPeriodView, prices: PricesView, cogs: CogsView, ledger: StockLedgerView, valuation: StockValuationView, turnover: TurnoverView, coverage: DaysOnHandView,
  slow: SlowStockView,
};

/**
 * Inventory Phase 4 -- Inventory analytics: 4.2 menu engineering, 4.1 actual vs theoretical (item 9: over a period by category, top items), 4.3 prices (?tab=prices opens it), 4.4 COGS,
 * turnover, days on hand, dead / slow stock; phase 2 items 5 + 6: the stock ledger and the valuation as of a day (?tab=valuation opens it).
 * Inventory.Analytics + flag inventory.analytics.
 */
export function InventoryAnalyticsPage() {
  const { t } = useI18n();
  const [view, setView] = useState(() => initialTab(VIEWS));
  const View = VIEW_COMPONENTS[view] ?? MenuEngineeringView;
  return (
    <AppLayout activePath={ROUTES.INVENTORY_ANALYTICS} kit fill>
      <FillPage className="gap-3">
        <ControlPanel breadcrumbs={[{ label: t("inventoryAnalytics.title") }, { label: t(`inventoryAnalytics.${view}.title`) }]} />
        <nav className="flex gap-1 overflow-x-auto border-b border-line" role="tablist">
          {VIEWS.map((value) => (
            <button key={value} type="button" role="tab" aria-selected={view === value} onClick={() => setView(value)}
              className={`-mb-px border-b-2 px-3 py-1.5 text-sm font-bold ${view === value ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`}>
              {t(`inventoryAnalytics.${value}.title`)}
            </button>
          ))}
        </nav>
        <View />
      </FillPage>
    </AppLayout>
  );
}

export default InventoryAnalyticsPage;
