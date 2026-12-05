import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Info, Lightbulb } from "lucide-react";
import AppLayout from "../../../components/AppLayout";
import { useI18n } from "../../../i18n/I18nContext";
import { useCompany } from "../../companies/context/CompanyContext";
import { useBranch } from "../../branches/context/BranchContext";
import { useOperationalKitchenStations } from "../../kitchen/hooks/useKitchen";
import { useKitchenAnalytics } from "../hooks/useKitchenAnalytics";
import {
  BasedOn,
  DailyTrendChart,
  Heatmap,
  KpiTile,
  PagedRows,
  Section,
  StationTimeBar,
} from "../components/AnalyticsParts";
import { insightText, minutes, percent, presetRange, rangeError } from "../utils/analyticsFormat";
import { ROUTES } from "../../../utils/routes";
import "../styles/kitchen-analytics.css";

const PRESETS = ["today", "yesterday", "7d", "30d", "custom"];
const TABS = ["overview", "peak", "stations", "items", "staff", "quality"];
const FULFILLMENT_TYPES = ["DineIn", "Takeaway", "Delivery"];
const BURST_WARNING = 0.2;

// The page fills the window under the app top bar exactly (the app frame stays; nothing scrolls).
function useFitHeight() {
  const ref = useRef(null);
  const [height, setHeight] = useState(600);
  useLayoutEffect(() => {
    const measure = () => {
      const element = ref.current;
      if (!element) return;
      const main = element.closest("main");
      let bottom = main ? parseFloat(getComputedStyle(main).paddingBottom) || 0 : 0;
      // whatever the app frame puts after the page (its footer) must fit too
      for (let next = element.nextElementSibling; next; next = next.nextElementSibling) {
        const style = getComputedStyle(next);
        bottom += next.offsetHeight + (parseFloat(style.marginTop) || 0) + (parseFloat(style.marginBottom) || 0);
      }
      const next = Math.max(420, Math.floor(window.innerHeight - element.getBoundingClientRect().top - bottom));
      setHeight((current) => (current === next ? current : next));
    };
    measure();
    window.addEventListener("resize", measure);
    const observer = new ResizeObserver(measure);
    if (ref.current?.parentElement) observer.observe(ref.current.parentElement);
    return () => {
      window.removeEventListener("resize", measure);
      observer.disconnect();
    };
  }, []);
  return [ref, height];
}

/**
 * KDS Phase 3 -- Kitchen analytics: numbers a manager acts on (staffing by hour, the bottleneck station,
 * waiting vs cooking, what to prep or change, realistic targets, recalls, whether lateness improves).
 * From the kitchen history (kitchen_ticket_events), in the store's time zone; cancelled tickets are only
 * counted. Fixed dashboard: filters + KPI tiles on top, tabs below, every list paged -- no page scroll.
 */
export function KitchenAnalyticsPage() {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const [rootRef, height] = useFitHeight();
  const [preset, setPreset] = useState("7d");
  const [custom, setCustom] = useState(() => presetRange("7d"));
  const [stationId, setStationId] = useState("");
  const [fulfillmentType, setFulfillmentType] = useState("");
  const [tab, setTab] = useState("overview");

  const range = preset === "custom" ? custom : presetRange(preset);
  const invalid = preset === "custom" ? rangeError(custom.from, custom.to) : null;
  const filters = useMemo(
    () => ({ from: range.from, to: range.to, kitchenStationId: stationId || undefined, fulfillmentType: fulfillmentType || undefined }),
    [range.from, range.to, stationId, fulfillmentType],
  );
  const stationsQuery = useOperationalKitchenStations(currentCompanyId, currentBranchId);
  const query = useKitchenAnalytics(currentCompanyId, currentBranchId, filters, !invalid);
  const data = query.data;
  const k = data?.kpis;
  const p = data?.previousKpis;
  const empty = data && k.tickets === 0 && k.cancelled === 0;

  const tiles = k
    ? [
        { kpiKey: "tickets", label: t("kitchenAnalytics.kpi.tickets"), value: k.tickets, tone: "blue", current: k.tickets, previous: p.tickets },
        { kpiKey: "p50TotalSeconds", label: t("kitchenAnalytics.kpi.p50"), value: minutes(k.p50TotalSeconds), unit: t("kitchenAnalytics.unit.min"), tone: "neutral", current: k.p50TotalSeconds, previous: p.p50TotalSeconds },
        { kpiKey: "p90TotalSeconds", label: t("kitchenAnalytics.kpi.p90"), value: minutes(k.p90TotalSeconds), unit: t("kitchenAnalytics.unit.min"), tone: "neutral", current: k.p90TotalSeconds, previous: p.p90TotalSeconds },
        { kpiKey: "onTimeRate", label: t("kitchenAnalytics.kpi.onTime"), value: percent(k.onTimeRate), tone: "green", current: k.onTimeRate, previous: p.onTimeRate, hint: t("kitchenAnalytics.kpi.onTimeHint") },
        { kpiKey: "late", label: t("kitchenAnalytics.kpi.late"), value: k.late, tone: "pink", current: k.late, previous: p.late },
        { kpiKey: "avgWaitSeconds", label: t("kitchenAnalytics.kpi.wait"), value: minutes(k.avgWaitSeconds), unit: t("kitchenAnalytics.unit.min"), tone: "yellow", current: k.avgWaitSeconds, previous: p.avgWaitSeconds, hint: t("kitchenAnalytics.kpi.waitHint") },
        { kpiKey: "avgCookSeconds", label: t("kitchenAnalytics.kpi.cook"), value: minutes(k.avgCookSeconds), unit: t("kitchenAnalytics.unit.min"), tone: "neutral", current: k.avgCookSeconds, previous: p.avgCookSeconds },
        { kpiKey: "recallRate", label: t("kitchenAnalytics.kpi.recalls"), value: percent(k.recallRate), tone: "neutral", current: k.recallRate, previous: p.recallRate, hint: t("kitchenAnalytics.kpi.recallsHint") },
        ...(k.served > 0
          ? [{ kpiKey: "avgHandoffSeconds", label: t("kitchenAnalytics.kpi.handoff"), value: minutes(k.avgHandoffSeconds), unit: t("kitchenAnalytics.unit.min"), tone: "neutral", current: k.avgHandoffSeconds, previous: p.avgHandoffSeconds, hint: t("kitchenAnalytics.kpi.handoffHint", { count: k.served }) }]
          : []),
        { kpiKey: "cancelled", label: t("kitchenAnalytics.kpi.cancelled"), value: k.cancelled, tone: "neutral", current: k.cancelled, previous: p.cancelled, hint: t("kitchenAnalytics.kpi.cancelledHint") },
      ]
    : [];

  return (
    <AppLayout activePath={ROUTES.KITCHEN_ANALYTICS}>
      <div ref={rootRef} className="ka-root" style={{ height }}>
        <header className="ka-top">
          <div className="ka-title">
            <h1>{t("kitchenAnalytics.title")}</h1>
            <span>{data ? t("kitchenAnalytics.subtitle", { from: data.from, to: data.to, previousFrom: data.previousFrom, previousTo: data.previousTo }) : t("kitchenAnalytics.subtitleLoading")}</span>
          </div>
          <div className="ka-filters">
            <div className="ka-seg" role="group" aria-label={t("kitchenAnalytics.filter.period")}>
              {PRESETS.map((value) => (
                <button key={value} type="button" aria-pressed={preset === value} onClick={() => setPreset(value)}>
                  {t(`kitchenAnalytics.preset.${value}`)}
                </button>
              ))}
            </div>
            {preset === "custom" && (
              <span className="ka-custom">
                <input type="date" value={custom.from} max={custom.to} onChange={(event) => setCustom((current) => ({ ...current, from: event.target.value }))} aria-label={t("kitchenAnalytics.filter.from")} />
                <input type="date" value={custom.to} min={custom.from} onChange={(event) => setCustom((current) => ({ ...current, to: event.target.value }))} aria-label={t("kitchenAnalytics.filter.to")} />
              </span>
            )}
            <select value={stationId} onChange={(event) => setStationId(event.target.value)} aria-label={t("kitchenAnalytics.filter.station")}>
              <option value="">{t("kitchenAnalytics.filter.allStations")}</option>
              {(stationsQuery.data || []).map((station) => (
                <option key={station.kitchenStationId} value={station.kitchenStationId}>{station.name}</option>
              ))}
            </select>
            <select value={fulfillmentType} onChange={(event) => setFulfillmentType(event.target.value)} aria-label={t("kitchenAnalytics.filter.type")}>
              <option value="">{t("kitchenAnalytics.filter.allTypes")}</option>
              {FULFILLMENT_TYPES.map((type) => (
                <option key={type} value={type}>{t(`kitchen.type.${type}`)}</option>
              ))}
            </select>
          </div>
        </header>

        {invalid && <div className="ka-banner is-warn"><AlertTriangle size={16} />{t(invalid, { max: 92 })}</div>}
        {data && data.dataQuality.burstRate > BURST_WARNING && (
          <div className="ka-banner is-warn"><AlertTriangle size={16} />{t("kitchenAnalytics.quality.burstBanner", { rate: percent(data.dataQuality.burstRate) })}</div>
        )}

        {k && !empty && (
          <div className="ka-kpis">
            {tiles.map((tile) => (
              <KpiTile key={tile.kpiKey} {...tile} previousTickets={p.tickets} />
            ))}
          </div>
        )}

        {!invalid && query.isLoading && <div className="ka-state">{t("kitchenAnalytics.loading")}</div>}
        {!invalid && query.isError && <div className="ka-state is-error">{query.error?.message || t("kitchenAnalytics.error")}</div>}
        {empty && (
          <div className="ka-state">
            <b>{t("kitchenAnalytics.empty.title")}</b>
            {t("kitchenAnalytics.empty.message")}
          </div>
        )}

        {data && !empty && (
          <>
            <nav className="ka-tabs" role="tablist">
              {TABS.map((value) => (
                <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)}>
                  {t(`kitchenAnalytics.tab.${value}`)}
                </button>
              ))}
              <span className="ka-tabs-note"><Info size={13} />{t("kitchenAnalytics.onTimeNote")}</span>
            </nav>
            <div className={`ka-tab is-${tab}`} role="tabpanel">
              {tab === "overview" && <OverviewTab data={data} />}
              {tab === "peak" && <PeakTab data={data} />}
              {tab === "stations" && <StationsTab data={data} />}
              {tab === "items" && <ItemsTab data={data} />}
              {tab === "staff" && <StaffTab data={data} />}
              {tab === "quality" && <QualityTab data={data} />}
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}

function StationRows({ data, withBars = false }) {
  const { t } = useI18n();
  const scale = Math.max(5, ...data.stations.map((s) => Math.max(((s.avgWaitSeconds ?? 0) + (s.avgCookSeconds ?? 0)) / 60, s.targetMinutes, s.suggestedTargetMinutes ?? 0))) * 1.1;
  const header = (
    <div className={`ka-row ka-thead ${withBars ? "ka-cols-stations-bars" : "ka-cols-stations"}`}>
      <span>{t("kitchenAnalytics.stations.station")}</span>
      <span>{t("kitchenAnalytics.kpi.tickets")}</span>
      <span>{t("kitchenAnalytics.kpi.p50")}</span>
      <span>{t("kitchenAnalytics.kpi.p90")}</span>
      {withBars && <span>{t("kitchenAnalytics.stations.waitCook")}</span>}
      <span>{t("kitchenAnalytics.kpi.onTime")}</span>
      <span>{t("kitchenAnalytics.kpi.recalls")}</span>
      <span>{t("kitchenAnalytics.stations.target")}</span>
      <span>{t("kitchenAnalytics.stations.suggested")}</span>
    </div>
  );
  return (
    <PagedRows
      header={header}
      rowHeight={withBars ? 46 : 38}
      resetKey={`${data.from}${data.to}${withBars}`}
      rows={data.stations.map((station) => ({
        key: station.kitchenStationId,
        render: () => (
          <div className={withBars ? "ka-cols-stations-bars" : "ka-cols-stations"}>
            <b className="ka-ellipsis">{station.name}</b>
            <span className="ka-num">{station.tickets}</span>
            <span className="ka-num">{minutes(station.p50TotalSeconds)}</span>
            <span className="ka-num">{minutes(station.p90TotalSeconds)}</span>
            {withBars && <StationTimeBar station={station} scaleMinutes={scale} />}
            <span className={`ka-num ${station.onTimeRate != null && station.onTimeRate < 0.7 ? "ka-pink" : "ka-green"}`}>{percent(station.onTimeRate)}</span>
            <span className="ka-num">{percent(station.recallRate)}</span>
            <span className="ka-num">{station.targetMinutes}</span>
            <span className="ka-num" title={station.suggestedTargetMinutes == null ? t("kitchenAnalytics.stations.suggestedNeeds", { count: 30 }) : undefined}>
              {station.suggestedTargetMinutes ?? "–"}
            </span>
          </div>
        ),
      }))}
    />
  );
}

function OverviewTab({ data }) {
  const { t } = useI18n();
  return (
    <div className="ka-grid-overview">
      <Section title={t("kitchenAnalytics.insights.title")} basedOn={<BasedOn count={data.kpis.reachedReady} />} className="ka-insights">
        {data.insights.length ? (
          <ul>
            {data.insights.map((insight, index) => (
              <li key={index}><Lightbulb size={15} />{insightText(insight, t)}</li>
            ))}
          </ul>
        ) : (
          <p className="ka-muted">{t("kitchenAnalytics.insights.none")}</p>
        )}
      </Section>
      <Section title={t("kitchenAnalytics.trend.title")} basedOn={<BasedOn count={data.kpis.tickets} />} className="ka-trend"
        actions={<span className="ka-legend"><i className="ka-dot-blue" />{t("kitchenAnalytics.kpi.tickets")}<i className="ka-dot-pink" />{t("kitchenAnalytics.kpi.late")}<i className="ka-dot-green" />{t("kitchenAnalytics.kpi.onTime")}</span>}>
        <DailyTrendChart days={data.daily} />
      </Section>
      <Section title={t("kitchenAnalytics.stations.title")} basedOn={<BasedOn count={data.kpis.tickets} />} className="ka-stations-mini">
        <StationRows data={data} />
      </Section>
    </div>
  );
}

function PeakTab({ data }) {
  const { t } = useI18n();
  return (
    <Section title={t("kitchenAnalytics.heat.title")} basedOn={<BasedOn count={data.heatmap.reduce((sum, cell) => sum + cell.tickets, 0)} />} className="ka-fill"
      actions={<span className="ka-legend"><i className="ka-dot-blue" />{t("kitchenAnalytics.heat.legend")}</span>}>
      <Heatmap cells={data.heatmap} />
    </Section>
  );
}

function StationsTab({ data }) {
  const { t } = useI18n();
  return (
    <Section title={t("kitchenAnalytics.stations.title")} basedOn={<BasedOn count={data.kpis.tickets} />} className="ka-fill"
      actions={<span className="ka-legend"><i className="ka-dot-yellow" />{t("kitchenAnalytics.kpi.wait")}<i className="ka-dot-neutral" />{t("kitchenAnalytics.kpi.cook")}<i className="ka-dot-green ka-dot-line" />{t("kitchenAnalytics.stations.target")}<i className="ka-dot-dashed" />{t("kitchenAnalytics.stations.suggested")}</span>}>
      <StationRows data={data} withBars />
    </Section>
  );
}

function ItemRows({ items, metric }) {
  const { t } = useI18n();
  const max = Math.max(1, ...items.map((item) => (metric === "quantity" ? Number(item.quantity) : item.avgTotalSeconds ?? 0)));
  return (
    <PagedRows
      rowHeight={40}
      resetKey={metric}
      empty={<p className="ka-muted">{metric === "slowest" ? t("kitchenAnalytics.items.slowNeeds", { count: 10 }) : t("kitchenAnalytics.items.none")}</p>}
      rows={items.map((item, index) => {
        const value = metric === "quantity" ? Number(item.quantity) : item.avgTotalSeconds ?? 0;
        return {
          key: item.productVariantId,
          render: () => (
            <div className="ka-cols-items">
              <span className="ka-rank">{index + 1}</span>
              <span className="ka-ellipsis"><b>{item.productName}</b>{item.variantName && item.variantName !== "Standard" ? ` · ${item.variantName}` : ""}</span>
              <span className="ka-meter"><i className={metric === "quantity" ? "ka-fill-blue" : "ka-fill-pink"} style={{ width: `${(value / max) * 100}%` }} /></span>
              <span className="ka-num">{metric === "quantity" ? Number(item.quantity) : `${minutes(item.avgTotalSeconds)} ${t("kitchenAnalytics.unit.min")}`}</span>
              <span className="ka-num ka-muted">{t("kitchenAnalytics.items.tickets", { count: item.tickets })}</span>
            </div>
          ),
        };
      })}
    />
  );
}

function ItemsTab({ data }) {
  const { t } = useI18n();
  return (
    <div className="ka-grid-two">
      <Section title={t("kitchenAnalytics.items.mostOrdered")} basedOn={<BasedOn count={data.itemTickets} />}>
        <ItemRows items={data.mostOrdered} metric="quantity" />
      </Section>
      <Section title={t("kitchenAnalytics.items.slowest")} basedOn={<BasedOn count={data.itemTickets} />}
        actions={<span className="ka-approx">{t("kitchenAnalytics.items.approximate")}</span>}>
        <ItemRows items={data.slowest} metric="slowest" />
      </Section>
    </div>
  );
}

function StaffTab({ data }) {
  const { t } = useI18n();
  const users = data.staff.users;
  return (
    <Section title={t("kitchenAnalytics.staff.title")} basedOn={<BasedOn count={data.staff.basedOnEvents} unit="events" />} className="ka-fill">
      {!users ? (
        <div className="ka-state is-inline"><b>{t("kitchenAnalytics.staff.hidden")}</b>{t(`kitchenAnalytics.staff.reason.${data.staff.hiddenReason}`)}</div>
      ) : (
        <PagedRows
          header={<div className="ka-row ka-thead ka-cols-staff"><span>{t("kitchenAnalytics.staff.user")}</span><span>{t("kitchenAnalytics.staff.started")}</span><span>{t("kitchenAnalytics.staff.ready")}</span><span>{t("kitchenAnalytics.kpi.cook")}</span></div>}
          rowHeight={38}
          resetKey="staff"
          rows={users.map((user) => ({
            key: user.userId,
            render: () => (
              <div className="ka-cols-staff">
                <b className="ka-ellipsis">{user.name || t("kitchenAnalytics.staff.unknown")}</b>
                <span className="ka-num">{user.started}</span>
                <span className="ka-num">{user.markedReady}</span>
                <span className="ka-num">{minutes(user.avgCookSeconds)} {t("kitchenAnalytics.unit.min")}</span>
              </div>
            ),
          }))}
        />
      )}
      <p className="ka-muted ka-note">{t("kitchenAnalytics.staff.note")}</p>
    </Section>
  );
}

function QualityTab({ data }) {
  const { t } = useI18n();
  const q = data.dataQuality;
  // leftOpen: created -> first Ready over 180 min or on a later day; counted as tickets, left out of every time
  const cards = [
    { key: "leftOpen", rate: q.leftOpenTooLongRate, count: q.leftOpenTooLong, of: q.tickets, warn: q.leftOpenTooLongRate >= 0.02 },
    { key: "bursts", rate: q.burstRate, count: q.burstReadyEvents, of: q.readyEvents, warn: q.burstRate > BURST_WARNING },
    { key: "notStarted", rate: q.notStartedRate, count: q.notStartedByDayEnd, of: q.tickets, warn: q.notStartedRate > 0.05 },
    { key: "quick", rate: q.startedAndReadyWithin10sRate, count: q.startedAndReadyWithin10s, of: data.kpis.onTime + data.kpis.late, warn: q.startedAndReadyWithin10sRate > 0.1 },
  ];
  return (
    <Section title={t("kitchenAnalytics.quality.title")} basedOn={<BasedOn count={q.tickets} />} className="ka-fill">
      <div className="ka-quality">
        {cards.map((card) => (
          <div key={card.key} className={`ka-qcard ${card.warn ? "is-warn" : ""}`}>
            <span className="ka-qrate">{percent(card.rate)}</span>
            <b>{t(`kitchenAnalytics.quality.${card.key}.title`)}</b>
            <span className="ka-muted">{t("kitchenAnalytics.quality.of", { count: card.count, of: card.of })}</span>
            <p>{t(`kitchenAnalytics.quality.${card.key}.explain`)}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}

export default KitchenAnalyticsPage;
