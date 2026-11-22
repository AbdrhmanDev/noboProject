import { useId, useMemo } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { format, parseISO } from "date-fns";
import { AlertTriangle, ArrowDown, ArrowLeft, ArrowUp, CheckCircle2, Clock3, FileText } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { EmptyState, LoadingState } from "../../../shared/components/ui";
import { formatMoney } from "../../../shared/utils/formatters";
import { percentChange } from "../../sales/utils/salesRankings";
import { orderNumberDisplay } from "../../sales/utils/salesOrderFormatters";
import "../dashboard.css";

// Chart colours (Recharts needs literal values): the brand blue for this period, a neutral grey for
// the previous one and for "other". Status colours stay reserved for statuses.
const CURRENT_COLOR = "#2f7df6";
const PREVIOUS_COLOR = "#9aa3b2";
const GRID = "#e4e8ef";
const AXIS = "#6b7280";

const compactNumber = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export function DashboardCard({ title, action, children, className = "" }) {
  return (
    <section className={`min-w-0 rounded-[18px] border border-line bg-surface p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="dash-display truncate text-[17px] font-extrabold text-ink">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

// Change against the previous period of the same length, as a small pill. Green when the move is
// good (up, or down with `upIsGood={false}`, e.g. outstanding amounts), red when it is bad.
function DeltaPill({ current, previous, upIsGood = true }) {
  const change = percentChange(current, previous);
  if (change === null) return <span className="text-sm text-subtle">—</span>;
  const up = change >= 0;
  const good = up === upIsGood;
  const Icon = up ? ArrowUp : ArrowDown;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-extrabold ${good ? "bg-success-soft text-success" : "bg-danger-soft text-danger"}`}>
      <Icon size={13} strokeWidth={3} />
      <span className="pos-num" dir="ltr">{Math.abs(change).toFixed(1)}%</span>
    </span>
  );
}

function tick(value) {
  try {
    return format(parseISO(value), "MMM d");
  } catch {
    return value;
  }
}

// Sales per day for the period (solid, lightly filled) against the previous period of the same
// length (dashed), matched day-by-day by position. Points are the backend's own daily trend.
function TrendCompareChart({ trend, previousTrend, currencyCode }) {
  const { t } = useI18n();
  const gradientId = `dash-trend-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
  const data = useMemo(
    () =>
      trend.map((point, index) => ({
        date: point.date,
        current: Number(point.salesAmount) || 0,
        previous: previousTrend?.[index] ? Number(previousTrend[index].salesAmount) || 0 : null,
      })),
    [trend, previousTrend],
  );

  if (!trend.length) return <EmptyState title={t("salesOrders.overview.trend.empty")} />;

  const money = (value) => (currencyCode ? formatMoney(value, currencyCode, 2) : value);
  const lastIndex = data.length - 1;

  return (
    <div>
      <div className="mb-1 flex items-center gap-4 text-[13px] font-semibold text-muted">
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-[18px] rounded border-t-[3px]" style={{ borderColor: CURRENT_COLOR }} />
          {t("dash.currentPeriod")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-[18px] border-t-2 border-dashed" style={{ borderColor: PREVIOUS_COLOR }} />
          {t("dash.previousPeriod")}
        </span>
      </div>
      {/* Time reads left (older) to right (newer) as on every chart, also on Arabic pages. */}
      <div className="h-60 w-full" dir="ltr">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 10, right: 4, left: 4, bottom: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={CURRENT_COLOR} stopOpacity={0.16} />
                <stop offset="1" stopColor={CURRENT_COLOR} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="date" tickFormatter={tick} stroke={AXIS} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis
              orientation="right"
              tickFormatter={(value) => compactNumber.format(value)}
              stroke={AXIS}
              tick={{ fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              width={44}
            />
            <Tooltip
              cursor={{ stroke: GRID, strokeWidth: 1 }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <div className="rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-[var(--shadow-float)]">
                    <div className="font-bold text-ink">{tick(label)}</div>
                    <div className="mt-1 font-semibold text-ink">
                      {t("dash.currentPeriod")}: <span className="pos-num">{money(payload[0].payload.current)}</span>
                    </div>
                    {payload[0].payload.previous !== null && (
                      <div className="text-muted">
                        {t("dash.previousPeriod")}: <span className="pos-num">{money(payload[0].payload.previous)}</span>
                      </div>
                    )}
                  </div>
                ) : null
              }
            />
            <Area type="linear" dataKey="current" stroke="none" fill={`url(#${gradientId})`} isAnimationActive={false} />
            <Line type="linear" dataKey="previous" stroke={PREVIOUS_COLOR} strokeWidth={2} strokeDasharray="6 5" dot={false} connectNulls isAnimationActive={false} />
            <Line
              type="linear"
              dataKey="current"
              stroke={CURRENT_COLOR}
              strokeWidth={3}
              strokeLinejoin="round"
              dot={(props) =>
                props.index === lastIndex ? (
                  <circle key="last" cx={props.cx} cy={props.cy} r={5} fill={CURRENT_COLOR} stroke="#fff" strokeWidth={2} />
                ) : (
                  <g key={props.index} />
                )
              }
              activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// The headline: period sales as the big figure, its change, what it is compared with, and the
// day-by-day trend underneath. `trendLoading` covers "today", whose trend is fetched separately.
export function SalesHero({ label, value, current, previous, previousLabel, trend, previousTrend, currencyCode, trendLoading }) {
  const { t } = useI18n();
  return (
    <DashboardCard>
      <div className="text-[15px] font-bold text-muted">{label}</div>
      <div className="mb-2 mt-0.5 flex flex-wrap items-baseline gap-x-3.5 gap-y-1.5">
        <span className="dash-display pos-num text-[40px] font-black leading-tight text-ink sm:text-[44px]" dir="ltr">
          {value}
        </span>
        <DeltaPill current={current} previous={previous} />
        {previousLabel && <span className="text-[13px] font-semibold text-subtle">{t("dash.vsPrevious", { amount: previousLabel })}</span>}
      </div>
      {trendLoading ? (
        <LoadingState label={t("salesOrders.loading")} />
      ) : (
        <TrendCompareChart trend={trend ?? []} previousTrend={previousTrend} currencyCode={currencyCode} />
      )}
    </DashboardCard>
  );
}

// The supporting figures in one quiet card: label, value, change. Side by side on tablets, stacked
// beside the hero on wide screens.
export function StatsList({ items }) {
  const { t } = useI18n();
  return (
    <DashboardCard className="grid content-start gap-4 sm:grid-cols-3 lg:grid-cols-1 lg:gap-0 lg:divide-y lg:divide-line">
      {items.map((item) => (
        <div key={item.label} className="min-w-0 lg:py-4 lg:first:pt-0 lg:last:pb-0">
          <div className="truncate text-sm font-bold text-muted">{item.label}</div>
          <div className="dash-display my-0.5 truncate text-2xl font-black text-ink">
            <bdi className="pos-num">{item.value}</bdi>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-subtle">
            <DeltaPill current={item.current} previous={item.previous} upIsGood={item.upIsGood ?? true} />
            {t("salesOrders.overview.kpi.sincePrevious")}
          </div>
        </div>
      ))}
    </DashboardCard>
  );
}

// Sales by category as horizontal bars: the top four, the rest folded into one grey "other" bar,
// each with its amount and share. Bars are sized against the largest one.
export function CategoryBars({ rows }) {
  const { t } = useI18n();
  const bars = useMemo(() => {
    const sorted = [...(rows ?? [])].filter((row) => row.amount > 0).sort((a, b) => b.amount - a.amount);
    const top = sorted.slice(0, 4).map((row) => ({ name: row.label, value: row.amount, other: false }));
    const rest = sorted.slice(4).reduce((sum, row) => sum + row.amount, 0);
    if (rest > 0) top.push({ name: t("dash.otherCategories"), value: rest, other: true });
    return top;
  }, [rows, t]);
  const total = bars.reduce((sum, bar) => sum + bar.value, 0);
  const largest = Math.max(0, ...bars.map((bar) => bar.value));

  if (!bars.length) return <p className="py-10 text-center text-sm text-subtle">{t("salesOrders.overview.rankings.empty")}</p>;

  return (
    <ul className="space-y-3.5">
      {bars.map((bar) => (
        <li key={bar.name}>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="truncate text-[15px] font-bold text-ink">{bar.name}</span>
            <span className="shrink-0 text-sm font-bold text-muted">
              <span className="pos-num" dir="ltr">{compactNumber.format(bar.value)}</span>
              {" · "}
              <span className="pos-num" dir="ltr">{total ? Math.round((bar.value / total) * 100) : 0}%</span>
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-inset">
            <div
              className="h-full rounded-full"
              style={{ width: `${largest ? (bar.value / largest) * 100 : 0}%`, background: bar.other ? PREVIOUS_COLOR : CURRENT_COLOR }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function relativeTime(iso, lang) {
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  const steps = [
    [60, "second"],
    [60, "minute"],
    [24, "hour"],
    [30, "day"],
    [12, "month"],
  ];
  let value = seconds;
  for (const [size, unit] of steps) {
    if (Math.abs(value) < size) return rtf.format(Math.round(value), unit);
    value /= size;
  }
  return rtf.format(Math.round(value), "year");
}

const STATUS_PILL = {
  Draft: "bg-inset text-muted",
  Confirmed: "bg-accent-soft text-accent",
  Closed: "bg-success-soft text-success",
  Cancelled: "bg-danger-soft text-danger",
};

// Latest orders: status (as a word, not just a colour), number, how long ago, and amount.
export function RecentOrders({ query, onOpenOrder }) {
  const { t, lang } = useI18n();
  const orders = query.data?.items ?? [];

  if (query.isLoading) return <LoadingState label={t("salesOrders.loading")} rows={4} />;
  if (!orders.length) return <p className="py-8 text-center text-sm text-subtle">{t("salesOrders.empty.title")}</p>;

  return (
    <ul className="divide-y divide-line">
      {orders.map((order) => (
        <li key={order.salesOrderId}>
          <button
            type="button"
            onClick={() => onOpenOrder(order.salesOrderId)}
            className="flex min-h-14 w-full items-center gap-3 rounded-lg px-1 py-2.5 text-start transition hover:bg-hover"
          >
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${STATUS_PILL[order.status] ?? STATUS_PILL.Draft}`}>
              {t(`salesOrders.status.${String(order.status).toLowerCase()}`)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-extrabold text-ink">
                <bdi className="pos-num">{orderNumberDisplay(order.orderNumber, order.orderNumberFormatted)}</bdi>
              </span>
              <span className="block truncate text-[13px] font-semibold text-subtle">
                {relativeTime(order.closedAtUtc || order.confirmedAtUtc || order.createdAtUtc, lang)}
              </span>
            </span>
            <span className="pos-num shrink-0 text-[15px] font-extrabold text-ink" dir="ltr">
              {formatMoney(order.payableAmount, order.currencyCode, order.currencyMinorUnitDigits)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

const ALERT_TONE = {
  danger: { chip: "bg-danger-soft text-danger", Icon: AlertTriangle },
  warning: { chip: "bg-warning-soft text-warning", Icon: Clock3 },
  info: { chip: "bg-accent-soft text-accent", Icon: FileText },
};

// Things that need a look, each a row linking to where it's handled. `alerts` =
// [{ key, tone, text, onOpen }]; an empty list shows an all-clear line.
export function AlertsPanel({ alerts }) {
  const { t } = useI18n();
  if (!alerts.length) {
    return (
      <p className="flex items-center justify-center gap-2 py-8 text-sm font-semibold text-subtle">
        <CheckCircle2 size={16} className="text-success" />
        {t("dash.alert.none")}
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {alerts.map((alert) => {
        const tone = ALERT_TONE[alert.tone] ?? ALERT_TONE.info;
        return (
          <li key={alert.key}>
            <button
              type="button"
              onClick={alert.onOpen}
              className="flex min-h-[60px] w-full items-center gap-3 rounded-2xl border border-line px-3 py-2.5 text-start transition hover:bg-hover"
            >
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-[10px] ${tone.chip}`}>
                <tone.Icon size={18} />
              </span>
              <span className="min-w-0 flex-1 text-[15px] font-bold leading-snug text-ink">{alert.text}</span>
              <ArrowLeft size={16} className="shrink-0 text-subtle ltr:-scale-x-100" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
