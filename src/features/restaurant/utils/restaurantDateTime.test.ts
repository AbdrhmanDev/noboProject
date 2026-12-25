import { describe, expect, it } from "vitest";
import { formatRestaurantDateTime, fromDateTimeLocalValue, toDateTimeLocalValue } from "./restaurantDateTime";

// Dev bug 2026-12-25: reservations showed / were booked hours off, because the browser's zone was used instead of the company's.
// These hold whatever zone the machine running them is in.
describe("restaurant times in the company time zone", () => {
  it("a reservation typed as 21:00 in Riyadh is 18:00 UTC, and shows back as 21:00", () => {
    expect(fromDateTimeLocalValue("2026-12-25T21:00", "Asia/Riyadh")).toBe("2026-12-25T18:00:00.000Z");
    expect(toDateTimeLocalValue("2026-12-25T18:00:00Z", "Asia/Riyadh")).toBe("2026-12-25T21:00");
  });

  it("crosses midnight correctly", () => {
    expect(fromDateTimeLocalValue("2026-12-26T01:30", "Asia/Riyadh")).toBe("2026-12-25T22:30:00.000Z");
    expect(toDateTimeLocalValue("2026-12-25T22:30:00Z", "Asia/Riyadh")).toBe("2026-12-26T01:30");
  });

  it("follows another company zone, daylight saving included", () => {
    expect(fromDateTimeLocalValue("2026-07-01T12:00", "Europe/Berlin")).toBe("2026-07-01T10:00:00.000Z");
    expect(fromDateTimeLocalValue("2026-01-01T12:00", "Europe/Berlin")).toBe("2026-01-01T11:00:00.000Z");
    expect(toDateTimeLocalValue("2026-07-01T10:00:00Z", "Europe/Berlin")).toBe("2026-07-01T12:00");
  });

  it("round-trips, and refuses an empty or broken value", () => {
    const typed = "2026-03-15T19:45";
    const stored = fromDateTimeLocalValue(typed, "Asia/Riyadh");
    expect(stored).toBeDefined();
    expect(toDateTimeLocalValue(stored as string, "Asia/Riyadh")).toBe(typed);
    expect(fromDateTimeLocalValue("", "Asia/Riyadh")).toBeUndefined();
    expect(fromDateTimeLocalValue("tomorrow", "Asia/Riyadh")).toBeUndefined();
  });

  it("displays the company wall clock, not the machine's", () => {
    const shown = formatRestaurantDateTime("2026-12-25T18:00:00Z", "Asia/Riyadh", "en");
    expect(shown).toMatch(/9:00\s?PM|21:00/);
    expect(formatRestaurantDateTime(null, "Asia/Riyadh", "en")).toBe("");
  });
});
