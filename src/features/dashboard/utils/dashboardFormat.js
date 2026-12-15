import { formatMoney } from "../../../shared/utils/formatters";
import { addDays } from "./dashboardPeriods";

/** Amounts in the company currency (2 decimals), or a plain number while the currency is not known yet. */
export function moneyFormatter(currencyCode) {
  return (amount) =>
    currencyCode ? formatMoney(Number(amount) || 0, currencyCode, 2) : (Number(amount) || 0).toLocaleString("en-US", { maximumFractionDigits: 2 });
}

/**
 * One row per hour of the chart day, the same axis for both series: 00 to the current company-local hour while
 * the day is still running (throughTime "HH:mm"), all 24 hours for a finished day. Empty when neither day sold
 * anything in those hours.
 */
export function hourRows(hours, previousHours, throughTime) {
  const current = hours?.hours ?? [];
  const before = previousHours?.hours ?? [];
  const value = (list, hour) => Number(list.find((row) => row.hour === hour)?.netSalesAmount) || 0;
  const last = throughTime ? Math.min(23, Number(throughTime.slice(0, 2)) || 0) : 23;
  const rows = Array.from({ length: last + 1 }, (_, hour) => ({
    hour,
    label: String(hour).padStart(2, "0"),
    current: value(current, hour),
    previous: value(before, hour),
  }));
  return rows.some((row) => row.current !== 0 || row.previous !== 0) ? rows : [];
}

const shortDate = (date) => `${Number(date.slice(8, 10))}/${Number(date.slice(5, 7))}`;

/** Every day from `from` to `to` (inclusive), net sales 0 on a day without any order or refund. */
export function dailyRows(trend, from, to) {
  const byDate = new Map((trend ?? []).map((point) => [point.date, point]));
  const rows = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const point = byDate.get(date);
    rows.push({ date, label: shortDate(date), orderCount: point?.orderCount ?? 0, current: Number(point?.netSalesAmount) || 0 });
  }
  return rows;
}
