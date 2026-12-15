import { describe, expect, it } from "vitest";
import { addDays, companyNow, comparisonOf, mergeHours, mergeOverviews, mergeRankingRows, resolvePeriod, toFilters, trendWindow } from "./dashboardPeriods";

describe("dashboard periods (company calendar)", () => {
  it("today is the company's date and time, not the browser's", () => {
    // 2026-12-07 22:30 UTC = 2026-12-08 01:30 in Riyadh
    expect(companyNow("Asia/Riyadh", new Date("2026-12-07T22:30:00Z"))).toEqual({ date: "2026-12-08", time: "01:30" });
    expect(companyNow("UTC", new Date("2026-12-07T22:30:00Z"))).toEqual({ date: "2026-12-07", time: "22:30" });
  });

  it("the comparison is the same weekday last week until the same time", () => {
    const clock = { date: "2026-12-08", time: "14:30" };
    const today = resolvePeriod("today", clock);
    expect(toFilters(today)).toEqual({ fromDate: "2026-12-08", toDate: "2026-12-08", throughTime: "14:30" });
    expect(toFilters(comparisonOf(today))).toEqual({ fromDate: "2026-12-01", toDate: "2026-12-01", throughTime: "14:30" });
    const yesterday = resolvePeriod("yesterday", clock);
    expect(toFilters(yesterday)).toEqual({ fromDate: "2026-12-07", toDate: "2026-12-07", throughTime: undefined });
    expect(comparisonOf(yesterday).from).toBe("2026-11-30");
    // 30 days are compared with the 30 days five weeks earlier (no overlap, same weekdays)
    const month = resolvePeriod("last30", clock);
    expect(month.from).toBe("2026-11-09");
    expect(comparisonOf(month).from).toBe(addDays("2026-11-09", -35));
    expect(trendWindow(today).from).toBe("2026-12-02");
  });

  it("all branches: totals add up, the average is recomputed, hours and rankings are combined", () => {
    const a = { orderCount: 2, payableAmount: 100, taxAmount: 13, refundedAmount: 10, netSalesAmount: 90, netSalesAmountExcludingTax: 78, averageOrderValue: 50, paymentMethodBreakdown: [{ paymentMethodId: "cash", paymentMethodName: "Cash", netAmount: 90, transactionCount: 2 }], trend: [{ date: "2026-12-08", orderCount: 2, salesAmount: 100, refundedAmount: 10, netSalesAmount: 90 }], statusBreakdown: [{ status: "Draft", orderCount: 1 }] };
    const b = { orderCount: 3, payableAmount: 60, taxAmount: 8, refundedAmount: 0, netSalesAmount: 60, netSalesAmountExcludingTax: 52, averageOrderValue: 20, paymentMethodBreakdown: [{ paymentMethodId: "cash", paymentMethodName: "Cash", netAmount: 60, transactionCount: 3 }], trend: [{ date: "2026-12-08", orderCount: 3, salesAmount: 60, refundedAmount: 0, netSalesAmount: 60 }, { date: "2026-12-09", orderCount: 0, salesAmount: 0, refundedAmount: 20, netSalesAmount: -20 }], statusBreakdown: [{ status: "Draft", orderCount: 2 }] };
    const merged = mergeOverviews([a, b]);
    expect(merged.orderCount).toBe(5);
    expect(merged.netSalesAmount).toBe(150);
    expect(merged.averageOrderValue).toBe(32);
    expect(merged.paymentMethodBreakdown).toEqual([{ paymentMethodId: "cash", paymentMethodName: "Cash", netAmount: 150, transactionCount: 5 }]);
    expect(merged.trend).toEqual([
      { date: "2026-12-08", orderCount: 5, salesAmount: 160, refundedAmount: 10, netSalesAmount: 150 },
      { date: "2026-12-09", orderCount: 0, salesAmount: 0, refundedAmount: 20, netSalesAmount: -20 },
    ]);
    expect(merged.statusBreakdown).toEqual([{ status: "Draft", orderCount: 3 }]);
    expect(mergeOverviews([a])).toBe(a);

    const hours = mergeHours([{ hours: [{ hour: 9, orderCount: 1, salesAmount: 10, refundedAmount: 0, netSalesAmount: 10 }], orderCount: 1, netSalesAmount: 10 }, { hours: [{ hour: 9, orderCount: 2, salesAmount: 5, refundedAmount: 5, netSalesAmount: 0 }], orderCount: 2, netSalesAmount: 0 }]);
    expect(hours.hours[9]).toEqual({ hour: 9, orderCount: 3, salesAmount: 15, refundedAmount: 5, netSalesAmount: 10 });
    expect(hours.hours).toHaveLength(24);

    expect(mergeRankingRows([[{ key: "Cola", label: "Cola", quantity: 2, amount: 10 }], [{ key: "Cola", label: "Cola", quantity: 1, amount: 5 }, { key: "Tea", label: "Tea", quantity: 1, amount: 20 }]], 1)).toEqual([{ key: "Tea", label: "Tea", quantity: 1, amount: 20 }]);
  });
});
