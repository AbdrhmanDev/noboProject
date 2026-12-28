// Report review item أ (owner 2026-12-29): every report's days are the COMPANY's (its time zone), never the browser's or UTC. A browser
// in Cairo is an hour behind Riyadh, and UTC three hours: around midnight "today" was yesterday and the last hour's documents fell
// outside the default period (the voids report, dev 2026-12-28).
//
// The layout sets the current company's time zone once per render (AppLayout); the period helpers default to businessToday().

export const DEFAULT_BUSINESS_TIME_ZONE = "Asia/Riyadh";
let businessTimeZone = DEFAULT_BUSINESS_TIME_ZONE;

export function setBusinessTimeZone(timeZone) {
  businessTimeZone = timeZone || DEFAULT_BUSINESS_TIME_ZONE;
}

export function getBusinessTimeZone() {
  return businessTimeZone;
}

/** The company's calendar date now, "YYYY-MM-DD". */
export function businessDate(now = new Date(), timeZone = businessTimeZone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: timeZone || DEFAULT_BUSINESS_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/**
 * The company's today as a local-midnight Date (its getFullYear / getMonth / getDate are the company's date), for the helpers that
 * count days back with local Date arithmetic.
 */
export function businessToday(now = new Date(), timeZone = businessTimeZone) {
  const [year, month, day] = businessDate(now, timeZone).split("-").map(Number);
  return new Date(year, month - 1, day);
}

const pad = (value) => String(value).padStart(2, "0");

/** A local Date as "YYYY-MM-DD" by its local fields (never toISOString, which is the UTC date). */
export function localDay(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The company's day `days` before today (0 = today), "YYYY-MM-DD". */
export function businessDaysAgo(days, now = new Date()) {
  const date = businessToday(now);
  date.setDate(date.getDate() - days);
  return localDay(date);
}
