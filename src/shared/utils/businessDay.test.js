import { afterEach, describe, expect, it } from "vitest";
import { businessDate, businessDaysAgo, businessToday, localDay, setBusinessTimeZone } from "./businessDay";
import { presetRange } from "../../features/kitchen-analytics/utils/analyticsFormat";
import { periodRange } from "../../features/inventory-analytics/utils/avt";
import { lastDays } from "../../features/inventory-analytics/utils/prices";

afterEach(() => setBusinessTimeZone(null));

// 21:10 UTC on the 28th: Cairo 23:10 (28th), Riyadh 00:10 (29th).
const late = new Date("2026-12-28T21:10:00Z");

describe("the company's day", () => {
  it("is the company's calendar date, not UTC's nor the browser's", () => {
    expect(businessDate(late, "Asia/Riyadh")).toBe("2026-12-29");
    expect(businessDate(late, "Africa/Cairo")).toBe("2026-12-28");
    expect(localDay(businessToday(late, "Asia/Riyadh"))).toBe("2026-12-29");
  });

  it("the period helpers end on the company's today (the layout sets the company's zone)", () => {
    setBusinessTimeZone("Asia/Riyadh");
    expect(presetRange("7d", businessToday(late))).toEqual({ from: "2026-12-23", to: "2026-12-29" });
    expect(periodRange("30d", businessToday(late)).to).toBe("2026-12-29");
    expect(lastDays(90, businessToday(late)).to).toBe("2026-12-29");
    expect(businessDaysAgo(6, late)).toBe("2026-12-23");
  });
});

describe("company day bounds in UTC (item و: the stock movements and shift history filters)", () => {
  it("Riyadh: a day runs 21:00Z the day before to 20:59:59.999Z", async () => {
    const { businessDayStartUtc, businessDayEndUtc } = await import("./businessDay");
    expect(businessDayStartUtc("2026-12-29", "Asia/Riyadh")).toBe("2026-12-28T21:00:00.000Z");
    expect(businessDayEndUtc("2026-12-29", "Asia/Riyadh")).toBe("2026-12-29T20:59:59.999Z");
    expect(businessDayEndUtc("2026-12-31", "Asia/Riyadh")).toBe("2026-12-31T20:59:59.999Z");
    expect(businessDayStartUtc("", "Asia/Riyadh")).toBeUndefined();
  });

  it("a zone with summer time takes the offset of that day", async () => {
    const { businessDayStartUtc } = await import("./businessDay");
    expect(businessDayStartUtc("2026-07-01", "Europe/Berlin")).toBe("2026-06-30T22:00:00.000Z");
    expect(businessDayStartUtc("2026-12-01", "Europe/Berlin")).toBe("2026-11-30T23:00:00.000Z");
  });
});
