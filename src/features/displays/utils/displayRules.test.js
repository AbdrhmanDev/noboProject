import { describe, expect, it } from "vitest";
import { activeSlides, counterFor, formatPrice, inWindow, localParts, msUntilDailyReload, toggleDay } from "./displayRules";

const THU = 1 << 4;
// 2026-12-10 is a Thursday. Riyadh = UTC+3.
const riyadh = (iso) => localParts("Asia/Riyadh", new Date(iso));

describe("windows in company time", () => {
  it("company-local parts come from the time zone, not the device", () => {
    expect(riyadh("2026-12-10T19:30:00Z")).toEqual({ weekday: 4, minutes: 22 * 60 + 30, date: "2026-12-10" });
    expect(riyadh("2026-12-10T21:30:00Z")).toEqual({ weekday: 5, minutes: 30, date: "2026-12-11" });
  });

  it("a window past midnight belongs to the day it starts (same table as the backend test)", () => {
    const late = { days: THU, start: "22:00", end: "02:00" };
    expect(inWindow(late, riyadh("2026-12-10T18:59:00Z"))).toBe(false); // Thu 21:59
    expect(inWindow(late, riyadh("2026-12-10T19:00:00Z"))).toBe(true); // Thu 22:00
    expect(inWindow(late, riyadh("2026-12-10T22:59:00Z"))).toBe(true); // Fri 01:59
    expect(inWindow(late, riyadh("2026-12-10T23:00:00Z"))).toBe(false); // Fri 02:00
    expect(inWindow(late, riyadh("2026-12-11T20:00:00Z"))).toBe(false); // Fri 23:00
    expect(inWindow(late, riyadh("2026-12-09T22:00:00Z"))).toBe(false); // Thu 01:00 (Wednesday's night)
    const untilMidnight = { days: 127, start: "18:00", end: "00:00" };
    expect(inWindow(untilMidnight, riyadh("2026-12-10T20:59:00Z"))).toBe(true); // 23:59
    expect(inWindow(untilMidnight, riyadh("2026-12-10T21:00:00Z"))).toBe(false); // 00:00
  });

  it("only scheduled slides rotate; a slide with no window always does", () => {
    const content = {
      timeZone: "Asia/Riyadh",
      slides: [
        { slideId: "always", windows: [] },
        { slideId: "lunch", windows: [{ days: 127, start: "12:00", end: "15:00" }] },
      ],
    };
    expect(activeSlides(content, new Date("2026-12-10T10:00:00Z")).map((slide) => slide.slideId)).toEqual(["always", "lunch"]);
    expect(activeSlides(content, new Date("2026-12-10T13:00:00Z")).map((slide) => slide.slideId)).toEqual(["always"]);
    expect(toggleDay(0, 4)).toBe(THU);
  });
});

describe("counters, reload, prices", () => {
  it("a counter shows only when the server sent one for that product", () => {
    const counters = { products: [{ productVariantId: "burger", count: 12 }] };
    expect(counterFor({ showCounter: true, productVariantId: "burger" }, counters)).toBe(12);
    expect(counterFor({ showCounter: true, productVariantId: "fries" }, counters)).toBeNull(); // under the minimum: not sent
    expect(counterFor({ showCounter: false, productVariantId: "burger" }, counters)).toBeNull();
  });

  it("reloads at 05:00 company time: later today, or tomorrow once past", () => {
    // 04:00 Riyadh -> 1 h (+5 s); 06:00 Riyadh -> 23 h (+5 s).
    expect(msUntilDailyReload("Asia/Riyadh", new Date("2026-12-10T01:00:00Z"))).toBe(60 * 60 * 1000 + 5000);
    expect(msUntilDailyReload("Asia/Riyadh", new Date("2026-12-10T03:00:00Z"))).toBe(23 * 60 * 60 * 1000 + 5000);
    expect(msUntilDailyReload("Asia/Riyadh", new Date("2026-12-10T02:00:00Z"))).toBe(24 * 60 * 60 * 1000 + 5000); // exactly 05:00
  });

  it("prices keep Latin digits and two decimals", () => {
    expect(formatPrice(19.9, "SAR")).toBe("19.90 SAR");
    expect(formatPrice(null, "SAR")).toBeNull();
  });
});
