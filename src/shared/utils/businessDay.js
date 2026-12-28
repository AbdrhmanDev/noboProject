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

// The zone's offset from UTC at an instant, in ms (Riyadh +3h).
function zoneOffset(instant, timeZone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(instant))
      .map((part) => [part.type, part.value]),
  );
  const asUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
  return asUtc - Math.floor(instant / 1000) * 1000;
}

/** The UTC instant (ISO) the company's day "YYYY-MM-DD" starts at (Riyadh 2026-12-29 -> 2026-12-28T21:00:00.000Z). */
export function businessDayStartUtc(day, timeZone = businessTimeZone) {
  if (!day) return undefined;
  const zone = timeZone || DEFAULT_BUSINESS_TIME_ZONE;
  const [year, month, date] = day.split("-").map(Number);
  const midnight = Date.UTC(year, month - 1, date);
  let instant = midnight - zoneOffset(midnight, zone);
  instant = midnight - zoneOffset(instant, zone);
  return new Date(instant).toISOString();
}

/** The last millisecond of the company's day "YYYY-MM-DD", as a UTC ISO instant. */
export function businessDayEndUtc(day, timeZone = businessTimeZone) {
  if (!day) return undefined;
  const [year, month, date] = day.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, date + 1)).toISOString().slice(0, 10);
  return new Date(Date.parse(businessDayStartUtc(next, timeZone)) - 1).toISOString();
}
