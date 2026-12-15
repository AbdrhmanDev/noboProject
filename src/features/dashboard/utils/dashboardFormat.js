import { formatMoney } from "../../../shared/utils/formatters";

/** Amounts in the company currency (2 decimals), or a plain number while the currency is not known yet. */
export function moneyFormatter(currencyCode) {
  return (amount) =>
    currencyCode ? formatMoney(Number(amount) || 0, currencyCode, 2) : (Number(amount) || 0).toLocaleString("en-US", { maximumFractionDigits: 2 });
}

const MIN_HOURS = 6;

/**
 * The hours worth drawing: from the first to the last hour with anything in either day (at least 6 hours,
 * so a quiet morning is not a single fat bar). Empty when neither day sold anything.
 */
export function hourRows(hours, previousHours) {
  const current = hours?.hours ?? [];
  const before = previousHours?.hours ?? [];
  const value = (list, hour) => Number(list[hour]?.netSalesAmount) || 0;
  const busy = Array.from({ length: 24 }, (_, hour) => hour).filter((hour) => value(current, hour) !== 0 || value(before, hour) !== 0);
  if (busy.length === 0) return [];
  let first = busy[0];
  let last = busy[busy.length - 1];
  while (last - first + 1 < MIN_HOURS) {
    if (last < 23) last += 1;
    else first -= 1;
  }
  return Array.from({ length: last - first + 1 }, (_, index) => {
    const hour = first + index;
    return { hour, label: String(hour).padStart(2, "0"), current: value(current, hour), previous: value(before, hour) };
  });
}
