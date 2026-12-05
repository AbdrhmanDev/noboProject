import { useState } from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { WEEK_ORDER, kpiTrend, minutes, percent } from "../utils/analyticsFormat";
import { useSize } from "../hooks/useSize";

// "based on N tickets": the manager can see when a number is too thin to trust.
export function BasedOn({ count, unit = "tickets" }) {
  const { t } = useI18n();
  return <span className="ka-based">{t(`kitchenAnalytics.basedOn.${unit}`, { count })}</span>;
}

export function Section({ title, basedOn, children, className = "", actions = null }) {
  return (
    <section className={`ka-section ${className}`}>
      <header className="ka-section-head">
        <h2>{title}</h2>
        {actions}
        {basedOn}
      </header>
      <div className="ka-section-body">{children}</div>
    </section>
  );
}

// Fixed-height rows paged to the space there is -- never a scrollbar.
export function PagedRows({ header = null, rows, rowHeight = 40, empty = null, resetKey }) {
  const { t } = useI18n();
  const [ref, size] = useSize();
  const [state, setState] = useState({ resetKey, page: 0 });
  const page = state.resetKey === resetKey ? state.page : 0;
  const perPage = Math.max(1, Math.floor((size.height - (header ? rowHeight : 0)) / rowHeight));
  const pages = Math.max(1, Math.ceil(rows.length / perPage));
  const current = Math.min(page, pages - 1);
  const shown = rows.slice(current * perPage, (current + 1) * perPage);
  return (
    <div className="ka-paged">
      <div ref={ref} className="ka-paged-area" style={{ "--ka-row": `${rowHeight}px` }}>
        {!rows.length ? empty : (
          <>
            {header}
            {shown.map((row) => (
              <div key={row.key} className="ka-row">{row.render()}</div>
            ))}
          </>
        )}
      </div>
      {pages > 1 && (
        <nav className="ka-pager" aria-label={t("kitchen.pager.navLabel")}>
          <button type="button" onClick={() => setState({ resetKey, page: current - 1 })} disabled={current === 0} aria-label={t("kitchen.pager.previousPage")}>
            <ChevronRight size={16} />
          </button>
          <span>{t("kitchen.board.pageOf", { page: current + 1, pages })}</span>
          <button type="button" onClick={() => setState({ resetKey, page: current + 1 })} disabled={current >= pages - 1} aria-label={t("kitchen.pager.nextPage")}>
            <ChevronLeft size={16} />
          </button>
        </nav>
      )}
    </div>
  );
}

const TREND_ICON = { up: ArrowUpRight, down: ArrowDownRight, flat: ArrowRight };

export function KpiTile({ kpiKey, label, value, unit, tone, current, previous, previousTickets, hint }) {
  const { t } = useI18n();
  const trend = kpiTrend(kpiKey, current, previous, previousTickets);
  const Icon = trend ? TREND_ICON[trend.arrow] : null;
  return (
    <div className={`ka-kpi is-${tone}`} title={hint}>
      <span className="ka-kpi-label">{label}</span>
      <span className="ka-kpi-value">
        {value}
        {unit && <small>{unit}</small>}
      </span>
      {trend ? (
        <span className={`ka-kpi-trend is-${trend.tone}`} title={t("kitchenAnalytics.kpi.vsPrevious")}>
          <Icon size={13} />
          {trend.arrow === "flat" ? t("kitchenAnalytics.kpi.same") : `${Math.round(Math.abs(trend.change) * 100)}%`}
        </span>
      ) : (
        <span className="ka-kpi-trend is-none">{t("kitchenAnalytics.kpi.noPrevious")}</span>
      )}
    </div>
  );
}

// Daily trend: tickets as blue bars with the late share in pink on top, on-time % as a green line.
export function DailyTrendChart({ days }) {
  const { t } = useI18n();
  const [ref, size] = useSize();
  const pad = { top: 10, right: 34, bottom: 22, left: 34 };
  const width = Math.max(0, size.width - pad.left - pad.right);
  const height = Math.max(0, size.height - pad.top - pad.bottom);
  const max = Math.max(1, ...days.map((day) => day.tickets));
  const step = days.length ? width / days.length : 0;
  const bar = Math.max(2, step * 0.68);
  const y = (value) => pad.top + height - (value / max) * height;
  const yRate = (rate) => pad.top + height - rate * height;
  const points = days
    .map((day, index) => (day.onTimeRate == null ? null : `${pad.left + index * step + step / 2},${yRate(day.onTimeRate)}`))
    .filter(Boolean)
    .join(" ");
  // day/month written directly: a locale date inside SVG text gets direction marks and renders scrambled in RTL
  const label = (iso) => `${Number(iso.slice(8, 10))}/${Number(iso.slice(5, 7))}`;
  const labelEvery = Math.max(1, Math.ceil(days.length / Math.max(1, Math.floor(width / 44))));
  return (
    <div ref={ref} className="ka-chart" dir="ltr">
      {size.width > 0 && (
        <svg width={size.width} height={size.height} role="img" aria-label={t("kitchenAnalytics.trend.title")}>
          {[0, 0.5, 1].map((rate) => (
            <g key={rate}>
              <line x1={pad.left} x2={pad.left + width} y1={yRate(rate)} y2={yRate(rate)} className="ka-grid" />
              <text x={pad.left + width + 4} y={yRate(rate) + 4} className="ka-axis">{Math.round(rate * 100)}%</text>
            </g>
          ))}
          <text x={pad.left - 4} y={pad.top + 8} className="ka-axis" textAnchor="end">{max}</text>
          {days.map((day, index) => {
            const x = pad.left + index * step + (step - bar) / 2;
            return (
              <g key={day.date}>
                <title>{`${day.date}: ${day.tickets} · ${t("kitchenAnalytics.kpi.late")} ${day.late} · ${percent(day.onTimeRate)}`}</title>
                <rect x={x} y={y(day.tickets)} width={bar} height={pad.top + height - y(day.tickets)} className="ka-fill-blue" rx="2" />
                <rect x={x} y={y(day.late)} width={bar} height={pad.top + height - y(day.late)} className="ka-fill-pink" rx="2" />
                {index % labelEvery === 0 && (
                  <text x={x + bar / 2} y={pad.top + height + 15} className="ka-axis" textAnchor="middle">{label(day.date)}</text>
                )}
              </g>
            );
          })}
          {points && <polyline points={points} className="ka-line-green" />}
        </svg>
      )}
    </div>
  );
}

// Day of week x hour: colour = volume (blue), the number = p50 total minutes.
export function Heatmap({ cells }) {
  const { t } = useI18n();
  const byKey = new Map(cells.map((cell) => [`${cell.dayOfWeek}:${cell.hour}`, cell]));
  const max = Math.max(1, ...cells.map((cell) => cell.tickets));
  const hours = Array.from({ length: 24 }, (_, hour) => hour);
  return (
    <div className="ka-heat" dir="ltr">
      <span />
      {hours.map((hour) => (
        <span key={hour} className="ka-heat-hour">{hour}</span>
      ))}
      {WEEK_ORDER.map((day) => (
        <div key={day} className="ka-heat-row">
          <span className="ka-heat-day">{t(`kitchenAnalytics.dayShort.${day}`)}</span>
          {hours.map((hour) => {
            const cell = byKey.get(`${day}:${hour}`);
            const share = cell ? cell.tickets / max : 0;
            return (
              <span
                key={hour}
                className="ka-heat-cell"
                style={{ "--ka-heat": share }}
                data-strong={share > 0.55 ? "" : undefined}
                title={cell ? t("kitchenAnalytics.heat.cell", { day: t(`kitchenAnalytics.day.${day}`), hour, tickets: cell.tickets, p50: minutes(cell.p50TotalSeconds) }) : undefined}
              >
                {cell && cell.tickets > 0 ? minutes(cell.p50TotalSeconds) : ""}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// One station: wait (yellow) + cook (neutral) as a bar in minutes, the current target (green) and the
// suggested one (dashed) as markers.
export function StationTimeBar({ station, scaleMinutes }) {
  const { t } = useI18n();
  const wait = (station.avgWaitSeconds ?? 0) / 60;
  const cook = (station.avgCookSeconds ?? 0) / 60;
  const at = (value) => `${Math.min(100, (value / scaleMinutes) * 100)}%`;
  return (
    <div className="ka-sbar" dir="ltr" title={t("kitchenAnalytics.stations.barHint", { wait: minutes(station.avgWaitSeconds), cook: minutes(station.avgCookSeconds), target: station.targetMinutes })}>
      <span className="ka-sbar-wait" style={{ width: at(wait) }} />
      <span className="ka-sbar-cook" style={{ left: at(wait), width: at(cook) }} />
      <span className="ka-sbar-target" style={{ left: at(station.targetMinutes) }} />
      {station.suggestedTargetMinutes != null && <span className="ka-sbar-suggested" style={{ left: at(station.suggestedTargetMinutes) }} />}
    </div>
  );
}
