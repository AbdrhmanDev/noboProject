// KDS Phase 3: small, pure helpers for the kitchen analytics screen (unit-tested).
import { businessToday } from "../../../shared/utils/businessDay";

export const MAX_RANGE_DAYS = 92;

const pad = (value) => String(value).padStart(2, "0");
export const isoDate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const addDays = (date, days) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

// The preset periods, as local dates (the API reads them in the store's time zone).
export function presetRange(preset, today = businessToday()) {
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  switch (preset) {
    case "today":
      return { from: isoDate(day), to: isoDate(day) };
    case "yesterday":
      return { from: isoDate(addDays(day, -1)), to: isoDate(addDays(day, -1)) };
    case "7d":
      return { from: isoDate(addDays(day, -6)), to: isoDate(day) };
    case "30d":
    default:
      return { from: isoDate(addDays(day, -29)), to: isoDate(day) };
  }
}

export function rangeDays(from, to) {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  return Math.round((end - start) / 86400000) + 1;
}

// null when valid, otherwise the error key
export function rangeError(from, to) {
  if (!from || !to) return "kitchenAnalytics.range.required";
  const days = rangeDays(from, to);
  if (days < 1) return "kitchenAnalytics.range.backwards";
  if (days > MAX_RANGE_DAYS) return "kitchenAnalytics.range.tooLong";
  return null;
}

// seconds -> "12.5" minutes (one decimal under 10 minutes, whole minutes above)
export function minutes(seconds) {
  if (seconds == null || Number.isNaN(seconds)) return "–";
  const value = seconds / 60;
  return value < 10 ? value.toFixed(1) : String(Math.round(value));
}

export const percent = (rate) => (rate == null ? "–" : `${Math.round(rate * 100)}%`);

// The vs-previous arrow: which way the number moved and whether that is good. Lower is better for times,
// late and recalls; higher is better for on-time; volume is neutral. Hidden when the previous period has
// no data or nothing changed.
export const KPI_DIRECTION = {
  tickets: "neutral",
  avgTotalSeconds: "lowerBetter",
  p50TotalSeconds: "lowerBetter",
  p90TotalSeconds: "lowerBetter",
  onTimeRate: "higherBetter",
  late: "lowerBetter",
  recallRate: "lowerBetter",
  avgWaitSeconds: "lowerBetter",
  avgCookSeconds: "lowerBetter",
  avgHandoffSeconds: "lowerBetter",
  cancelled: "lowerBetter",
};

export function kpiTrend(key, current, previous, previousTickets) {
  if (!previousTickets || current == null || previous == null) return null;
  if (previous === 0 && current === 0) return null;
  const change = previous === 0 ? 1 : (current - previous) / Math.abs(previous);
  if (Math.abs(change) < 0.02) return { arrow: "flat", tone: "neutral", change };
  const arrow = change > 0 ? "up" : "down";
  const direction = KPI_DIRECTION[key] ?? "neutral";
  const tone =
    direction === "neutral" ? "neutral" : (direction === "lowerBetter") === (arrow === "down") ? "good" : "bad";
  return { arrow, tone, change };
}

// ISO day of week (1 = Monday .. 7 = Sunday) in the order the week starts locally (Saturday in KSA).
export const WEEK_ORDER = [6, 7, 1, 2, 3, 4, 5];

// An insight (server key + params) as a sentence; params that are day numbers or hours are made readable.
export function insightText(insight, t) {
  const params = { ...insight.params };
  if (params.day) params.day = t(`kitchenAnalytics.day.${params.day}`);
  if (params.from) params.from = `${pad(params.from)}:00`;
  if (params.to) params.to = `${pad(params.to)}:00`;
  const key = insight.key === "peak" && !params.slower ? "peakNoSlower" : insight.key;
  return t(`kitchenAnalytics.insight.${key}`, params);
}
