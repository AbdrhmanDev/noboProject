import { describe, expect, it } from "vitest";
import { insightText, kpiTrend, minutes, percent, presetRange, rangeDays, rangeError } from "./analyticsFormat";

// KDS Phase 3: the analytics screen's periods (presets, max 92 days), the vs-previous arrows (which way is
// "better" per number) and how a server insight (key + params) becomes a sentence.
describe("periods", () => {
  const today = new Date(2026, 11, 5, 15, 30);
  it("presets are local dates, inclusive", () => {
    expect(presetRange("today", today)).toEqual({ from: "2026-12-05", to: "2026-12-05" });
    expect(presetRange("yesterday", today)).toEqual({ from: "2026-12-04", to: "2026-12-04" });
    expect(presetRange("7d", today)).toEqual({ from: "2026-11-29", to: "2026-12-05" });
    expect(presetRange("30d", today)).toEqual({ from: "2026-11-06", to: "2026-12-05" });
    expect(rangeDays("2026-11-06", "2026-12-05")).toBe(30);
  });

  it("a custom range is at most 92 days and never backwards", () => {
    expect(rangeError("2026-09-05", "2026-12-05")).toBeNull();
    expect(rangeError("2026-09-04", "2026-12-05")).toBe("kitchenAnalytics.range.tooLong");
    expect(rangeError("2026-12-05", "2026-12-04")).toBe("kitchenAnalytics.range.backwards");
    expect(rangeError("", "2026-12-04")).toBe("kitchenAnalytics.range.required");
  });
});

describe("vs previous", () => {
  it("lower is better for times and late, higher for on-time, volume is neutral", () => {
    expect(kpiTrend("p50TotalSeconds", 540, 720, 100)).toMatchObject({ arrow: "down", tone: "good" });
    expect(kpiTrend("onTimeRate", 0.62, 0.48, 100)).toMatchObject({ arrow: "up", tone: "good" });
    expect(kpiTrend("late", 30, 20, 100)).toMatchObject({ arrow: "up", tone: "bad" });
    expect(kpiTrend("tickets", 300, 200, 100)).toMatchObject({ arrow: "up", tone: "neutral" });
    expect(kpiTrend("avgWaitSeconds", 300, 301, 100)).toMatchObject({ arrow: "flat" });
  });

  it("no arrow without a previous period", () => {
    expect(kpiTrend("onTimeRate", 0.6, null, 0)).toBeNull();
    expect(kpiTrend("onTimeRate", 0.6, 0.5, 0)).toBeNull();
  });
});

describe("numbers and insights", () => {
  it("formats minutes and percents", () => {
    expect(minutes(570)).toBe("9.5");
    expect(minutes(1500)).toBe("25");
    expect(minutes(null)).toBe("–");
    expect(percent(0.336)).toBe("34%");
  });

  it("turns an insight key + params into a sentence with a readable day and hours", () => {
    const t = (key, params) => `${key}|${JSON.stringify(params ?? {})}`;
    expect(insightText({ key: "peak", params: { day: "5", from: "20", to: "22", share: "34", slower: "40" } }, t)).toBe(
      'kitchenAnalytics.insight.peak|{"day":"kitchenAnalytics.day.5|{}","from":"20:00","to":"22:00","share":"34","slower":"40"}',
    );
    expect(insightText({ key: "peak", params: { day: "1", from: "9", to: "11", share: "12", slower: "" } }, t)).toContain(
      "kitchenAnalytics.insight.peakNoSlower",
    );
    expect(insightText({ key: "suggestedTarget", params: { station: "Grill", suggested: "19", target: "15" } }, t)).toBe(
      'kitchenAnalytics.insight.suggestedTarget|{"station":"Grill","suggested":"19","target":"15"}',
    );
  });
});
