// What a promo screen shows when, in the COMPANY's time (never the TV's own clock settings). These rules mirror the backend
// (DisplaySlideWindow.Contains) so the screen keeps rotating correctly while offline.

/** The company-local date-time parts of an instant. */
export function localParts(timeZone, instant) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: timeZone || "Asia/Riyadh",
      weekday: "short",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(instant)
      .map((part) => [part.type, part.value]),
  );
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday);
  return { weekday, minutes: Number(parts.hour) * 60 + Number(parts.minute), date: `${parts.year}-${parts.month}-${parts.day}` };
}

const toMinutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const hasDay = (days, weekday) => (days & (1 << weekday)) !== 0;

/**
 * Inside a window? A window whose end is not after its start runs past midnight and belongs to the day it STARTS:
 * "Thu 22:00-02:00" covers Thursday from 22:00 and Friday until 02:00.
 */
export function inWindow(window, local) {
  const start = toMinutes(window.start);
  const end = toMinutes(window.end);
  if (end > start) return hasDay(window.days, local.weekday) && local.minutes >= start && local.minutes < end;
  const yesterday = (local.weekday + 6) % 7;
  return (hasDay(window.days, local.weekday) && local.minutes >= start) || (hasDay(window.days, yesterday) && local.minutes < end);
}

/** A slide with no window always shows; otherwise inside any of its windows. */
export const isScheduled = (slide, local) => !slide.windows?.length || slide.windows.some((window) => inWindow(window, local));

/** The slides to rotate now, in order. */
export const activeSlides = (content, instant) => {
  if (!content) return [];
  const local = localParts(content.timeZone, instant);
  return content.slides.filter((slide) => isScheduled(slide, local));
};

/**
 * The counter a slide shows: the server already leaves out every count under the screen's minimum and every product sold by
 * weight, so "no number" simply means the slide shows without a counter.
 */
export function counterFor(slide, counters) {
  if (!slide.showCounter || !slide.productVariantId || !counters) return null;
  return counters.products.find((item) => item.productVariantId === slide.productVariantId)?.count ?? null;
}

export const RELOAD_HOUR = 5;

/**
 * Milliseconds until the next daily reload: 05:00 company time (tomorrow if it has passed today), plus a few seconds so a reload
 * right at 05:00 cannot schedule itself again for the same minute.
 */
export function msUntilDailyReload(timeZone, instant) {
  const local = localParts(timeZone, instant);
  const target = RELOAD_HOUR * 60;
  let minutes = target - local.minutes;
  if (minutes <= 0) minutes += 24 * 60;
  return minutes * 60 * 1000 - instant.getUTCSeconds() * 1000 + 5000;
}

/** The price as shown: the currency after a Latin number, two decimals. */
export function formatPrice(amount, currencyCode) {
  if (amount === null || amount === undefined) return null;
  const number = Number(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return currencyCode ? `${number} ${currencyCode}` : number;
}

/** The days bitmask (bit 0 = Sunday) as the 7 checkboxes the admin page shows. */
export const DAY_BITS = [0, 1, 2, 3, 4, 5, 6];
export const toggleDay = (days, day) => days ^ (1 << day);
