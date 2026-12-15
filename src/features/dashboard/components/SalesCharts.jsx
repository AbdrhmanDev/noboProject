import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useI18n } from "../../../i18n/I18nContext";
import { ChartCard, chartColors } from "../../../shared/components/kit";
import { hourRows, moneyFormatter } from "../utils/dashboardFormat";

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const axisProps = { stroke: chartColors.axis, tick: { fontSize: 10, fill: chartColors.axis }, axisLine: false, tickLine: false };
function ChartTooltip({ active, payload, label, money, names }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="kit-frame kit-raised border border-line px-2 py-1 text-xs shadow-lg">
      <div className="font-bold text-ink" dir="ltr">{label}</div>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center gap-1.5 text-muted">
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: entry.color }} aria-hidden="true" />
          <span>{names[entry.dataKey]}</span>
          <span className="kit-num text-ink" dir="ltr">{money(entry.value)}</span>
        </div>
      ))}
    </div>
  );
}

function Legend({ items }) {
  return items.map((item) => (
    <span key={item.label} className="flex items-center gap-1">
      <span className="inline-block h-2 w-2 rounded-full" style={{ background: item.color }} aria-hidden="true" />
      <span dir="ltr">{item.label}</span>
    </span>
  ));
}

// Net sales of the chart day hour by hour (bars) against the same weekday one week earlier (line).
export function HourlyChart({ sales, height }) {
  const { t } = useI18n();
  const money = moneyFormatter(sales.hours?.currencyCode ?? sales.overview?.currencyCode);
  const rows = hourRows(sales.hours, sales.previousHours);
  const status = sales.status.hours === "ready" && rows.length === 0 ? "empty" : sales.status.hours;
  const names = { current: sales.hourDay, previous: sales.hourComparisonDay };
  return (
    <ChartCard
      title={t("dash.chart.hourly")}
      status={status}
      emptyMessage={t("dash.chart.empty")}
      height={height}
      actions={<Legend items={[{ label: sales.hourDay, color: chartColors.primary }, { label: sales.hourComparisonDay, color: chartColors.comparison }]} />}
    >
      <div className="h-full w-full" dir="ltr" data-testid="dash-hourly">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={chartColors.grid} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" {...axisProps} />
            <YAxis tickFormatter={(value) => compact.format(value)} width={40} {...axisProps} />
            <Tooltip content={<ChartTooltip money={money} names={names} />} cursor={{ fill: chartColors.grid, opacity: 0.4 }} />
            <Bar dataKey="current" fill={chartColors.primary} radius={[3, 3, 0, 0]} maxBarSize={22} />
            <Line dataKey="previous" stroke={chartColors.comparison} strokeWidth={2} strokeDasharray="4 3" dot={false} type="monotone" />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

const shortDate = (date) => `${Number(date.slice(8, 10))}/${Number(date.slice(5, 7))}`;

// Net sales each day of the period (or the 7 days ending on a one-day period's day): the day's orders minus
// the refunds made that day, as on the KPI card -- a day with more refunds than sales goes below zero.
export function DailyChart({ sales, height }) {
  const { t } = useI18n();
  const money = moneyFormatter(sales.overview?.currencyCode);
  const rows = (sales.trend ?? []).map((point) => ({ ...point, label: shortDate(point.date), current: Number(point.netSalesAmount) || 0 }));
  const status = sales.status.trend === "ready" && rows.every((row) => row.current === 0) ? "empty" : sales.status.trend;
  return (
    <ChartCard title={t("dash.chart.daily")} status={status} emptyMessage={t("dash.chart.empty")} height={height}>
      <div className="h-full w-full" dir="ltr" data-testid="dash-daily">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={chartColors.grid} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" {...axisProps} />
            <YAxis tickFormatter={(value) => compact.format(value)} width={40} {...axisProps} />
            <Tooltip content={<ChartTooltip money={money} names={{ current: t("dash.chart.dailyTooltip") }} />} cursor={{ fill: chartColors.grid, opacity: 0.4 }} />
            <Bar dataKey="current" fill={chartColors.primary} radius={[3, 3, 0, 0]} maxBarSize={26}>
              {rows.map((row) => <Cell key={row.date} fill={row.current < 0 ? chartColors.negative : chartColors.primary} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
