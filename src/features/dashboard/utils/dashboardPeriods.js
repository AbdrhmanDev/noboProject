// Dashboard periods, in the COMPANY's calendar (its time zone), never the browser's. Dates are
// "YYYY-MM-DD" strings, times "HH:mm"; the backend turns them into instants with the same time zone.

/** The company's current local date and time. */
export function companyNow(timeZone, now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone || "Asia/Riyadh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/** A calendar date plus `days` (negative to go back). */
export function addDays(date, days) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export const PERIODS = ["today", "yesterday", "last7", "last30"];

// A period: its first and last day, the local time it stops at (only while it includes today -- "until
// now"), its length, and the day the hourly chart shows (its last day).
export function resolvePeriod(period, clock) {
  const today = clock.date;
  switch (period) {
    case "yesterday": {
      const day = addDays(today, -1);
      return { from: day, to: day, through: undefined, days: 1, chartDay: day };
    }
    case "last7":
      return { from: addDays(today, -6), to: today, through: clock.time, days: 7, chartDay: today };
    case "last30":
      return { from: addDays(today, -29), to: today, through: clock.time, days: 30, chartDay: today };
    case "today":
    default:
      return { from: today, to: today, through: clock.time, days: 1, chartDay: today };
  }
}

// The fair comparison: the same weekdays, moved back by whole weeks (7 days for a day or a week, 35 for
// 30 days so the windows don't overlap), cut at the same local time.
export function comparisonOf(window) {
  const shift = 7 * Math.ceil(window.days / 7);
  return { ...window, from: addDays(window.from, -shift), to: addDays(window.to, -shift), chartDay: addDays(window.chartDay, -shift), shift };
}

// The daily chart covers the period, or the 7 days ending on its last day when the period is one day.
export function trendWindow(window) {
  if (window.days >= 7) return window;
  return { ...window, from: addDays(window.to, -6), days: 7 };
}

/** The weekday of a calendar date, in the page language. */
export function weekdayName(date, lang) {
  return new Intl.DateTimeFormat(lang || "en", { weekday: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
}

/** What the KPIs are compared with, e.g. "vs last Tuesday until 14:30". */
export function comparisonLabel(comparison, span, lang, t) {
  if (span.days === 1) {
    const day = weekdayName(comparison.from, lang);
    return span.through ? t("dash.compare.dayUntil", { day, time: span.through }) : t("dash.compare.day", { day });
  }
  const weeks = comparison.shift / 7;
  return span.through ? t("dash.compare.weeksUntil", { weeks, time: span.through }) : t("dash.compare.weeks", { weeks });
}

export const toFilters = (window) => ({ fromDate: window.from, toDate: window.to, throughTime: window.through });

// ---- combining branches ("all branches") ----

const sum = (items, pick) => items.reduce((total, item) => total + (Number(pick(item)) || 0), 0);

export function mergeOverviews(list) {
  const overviews = list.filter(Boolean);
  if (overviews.length === 0) return null;
  if (overviews.length === 1) return overviews[0];
  const orderCount = sum(overviews, (item) => item.orderCount);
  const payableAmount = sum(overviews, (item) => item.payableAmount);
  const methods = new Map();
  for (const overview of overviews) {
    for (const method of overview.paymentMethodBreakdown ?? []) {
      const row = methods.get(method.paymentMethodId) ?? { ...method, netAmount: 0, transactionCount: 0 };
      row.netAmount += Number(method.netAmount) || 0;
      row.transactionCount += Number(method.transactionCount) || 0;
      methods.set(method.paymentMethodId, row);
    }
  }
  const trend = new Map();
  for (const overview of overviews) {
    for (const point of overview.trend ?? []) {
      const row = trend.get(point.date) ?? { date: point.date, orderCount: 0, salesAmount: 0, refundedAmount: 0, netSalesAmount: 0 };
      row.orderCount += point.orderCount;
      row.salesAmount += Number(point.salesAmount) || 0;
      row.refundedAmount += Number(point.refundedAmount) || 0;
      row.netSalesAmount += Number(point.netSalesAmount) || 0;
      trend.set(point.date, row);
    }
  }
  const statuses = new Map();
  for (const overview of overviews) {
    for (const status of overview.statusBreakdown ?? []) statuses.set(status.status, (statuses.get(status.status) ?? 0) + status.orderCount);
  }
  return {
    ...overviews[0],
    orderCount,
    payableAmount,
    taxAmount: sum(overviews, (item) => item.taxAmount),
    refundedAmount: sum(overviews, (item) => item.refundedAmount),
    netSalesAmount: sum(overviews, (item) => item.netSalesAmount),
    netSalesAmountExcludingTax: sum(overviews, (item) => item.netSalesAmountExcludingTax),
    averageOrderValue: orderCount ? payableAmount / orderCount : 0,
    paymentMethodBreakdown: [...methods.values()].sort((a, b) => b.netAmount - a.netAmount),
    trend: [...trend.values()].sort((a, b) => a.date.localeCompare(b.date)),
    statusBreakdown: [...statuses.entries()].map(([status, orderCount]) => ({ status, orderCount })),
  };
}

export function mergeHours(list) {
  const days = list.filter(Boolean);
  if (days.length === 0) return null;
  const hours = Array.from({ length: 24 }, (_, hour) => ({ hour, orderCount: 0, salesAmount: 0, refundedAmount: 0, netSalesAmount: 0 }));
  for (const day of days) {
    for (const row of day.hours ?? []) {
      const target = hours[row.hour];
      target.orderCount += row.orderCount;
      target.salesAmount += Number(row.salesAmount) || 0;
      target.refundedAmount += Number(row.refundedAmount) || 0;
      target.netSalesAmount += Number(row.netSalesAmount) || 0;
    }
  }
  return { ...days[0], hours, orderCount: sum(days, (day) => day.orderCount), netSalesAmount: sum(days, (day) => day.netSalesAmount) };
}

// Each branch sends its own top rows; the combined list adds them up by key and keeps the top `top`.
export function mergeRankingRows(lists, top) {
  const rows = new Map();
  for (const list of lists) {
    for (const row of list ?? []) {
      const current = rows.get(row.key) ?? { ...row, quantity: 0, amount: 0 };
      current.quantity += Number(row.quantity) || 0;
      current.amount += Number(row.amount) || 0;
      rows.set(row.key, current);
    }
  }
  return [...rows.values()].sort((a, b) => b.amount - a.amount || b.quantity - a.quantity).slice(0, top);
}
