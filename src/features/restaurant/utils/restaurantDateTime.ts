// Restaurant times (reservations, seatings, table orders) are exact instants stored in UTC. They are shown and typed in the COMPANY's
// time zone (e.g. Asia/Riyadh), never the browser's: a manager in Cairo, or a machine on UTC, used to see and book them one to three
// hours off (dev bug 2026-12-25). <input type="datetime-local"> carries no zone, so its wall-clock value is read and written here in
// the company zone explicitly.

export const DEFAULT_TIME_ZONE = "Asia/Riyadh";

type WallClock = { year: number; month: number; day: number; hour: number; minute: number; second: number };

function wallClock(instant: Date, timeZone: string): WallClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: value("year"), month: value("month"), day: value("day"), hour: value("hour") % 24, minute: value("minute"), second: value("second") };
}

// How far the zone's wall clock is ahead of UTC at that instant, in ms.
function offsetMs(instant: Date, timeZone: string) {
  const clock = wallClock(instant, timeZone);
  const asUtc = Date.UTC(clock.year, clock.month - 1, clock.day, clock.hour, clock.minute, clock.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

const pad = (value: number) => String(value).padStart(2, "0");

/** A UTC instant -> the "yyyy-MM-ddTHH:mm" an <input type="datetime-local"> shows, in the company zone. */
export function toDateTimeLocalValue(isoUtc: string, timeZone: string = DEFAULT_TIME_ZONE) {
  const instant = new Date(isoUtc);
  if (Number.isNaN(instant.getTime())) return "";
  const clock = wallClock(instant, timeZone);
  return `${clock.year}-${pad(clock.month)}-${pad(clock.day)}T${pad(clock.hour)}:${pad(clock.minute)}`;
}

/** What was typed in an <input type="datetime-local"> (company wall clock) -> the UTC ISO instant. */
export function fromDateTimeLocalValue(value: string, timeZone: string = DEFAULT_TIME_ZONE): string | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value ?? "");
  if (!match) return undefined;
  const [, y, mo, d, h, mi, s] = match.map(Number);
  const asUtc = Date.UTC(y, mo - 1, d, h, mi, s || 0);
  if (Number.isNaN(asUtc)) return undefined;
  // First guess with the offset at that UTC moment, then once more at the result (a daylight-saving change in between).
  let instant = asUtc - offsetMs(new Date(asUtc), timeZone);
  instant = asUtc - offsetMs(new Date(instant), timeZone);
  return new Date(instant).toISOString();
}

/** A UTC instant written as a date + time in the company zone, in the user's language (e.g. "25 Dec 2026, 21:00"). */
export function formatRestaurantDateTime(isoUtc: string | null | undefined, timeZone: string = DEFAULT_TIME_ZONE, lang = "en") {
  if (!isoUtc) return "";
  const instant = new Date(isoUtc);
  if (Number.isNaN(instant.getTime())) return "";
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-u-nu-latn" : lang, { timeZone, dateStyle: "medium", timeStyle: "short" }).format(instant);
}
