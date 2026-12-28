import { describe, expect, it } from "vitest";
import { dashboardBlocks, hasAttentionSources } from "./dashboardAccess";
import { complianceProblems, draftOrders, lateKitchenTickets, longOpenShifts, negativeStockItems, offlineEdgeAgents, outOfStockItems } from "./attention";
import { comparisonLabel, comparisonOf, resolvePeriod, weekdayName } from "./dashboardPeriods";
import { dailyRows, hourRows } from "./dashboardFormat";
import { statusOf } from "../hooks/useDashboardSales";

const access = ({ permissions = [], entitlements = [], features = [] } = {}) => ({
  hasCompany: true,
  hasPermission: (permission) => permissions.includes(permission),
  hasEntitlement: (code) => entitlements.includes(code),
  featureOn: (code) => !code || features.includes(code),
});

describe("dashboardBlocks", () => {
  it("shows nothing without permissions and nothing without a company", () => {
    const blocks = dashboardBlocks(access());
    expect(Object.values(blocks).every((value) => value === false)).toBe(true);
    expect(hasAttentionSources(blocks)).toBe(false);
    expect(dashboardBlocks({ ...access({ permissions: ["SalesOrders.View"] }), hasCompany: false }).sales).toBe(false);
  });

  it("loss-prevention alerts (8b) need the reports.lossPrevention flag and Reports.LossPrevention together", () => {
    const all = { permissions: ["Reports.LossPrevention"], features: ["reports.lossPrevention"] };
    expect(dashboardBlocks(access(all)).lossPrevention).toBe(true);
    expect(hasAttentionSources(dashboardBlocks(access(all)))).toBe(true);
    expect(dashboardBlocks(access({ ...all, features: [] })).lossPrevention).toBe(false);
    expect(dashboardBlocks(access({ ...all, permissions: [] })).lossPrevention).toBe(false);
  });

  it("sales needs SalesOrders.View only", () => {
    expect(dashboardBlocks(access({ permissions: ["SalesOrders.View"] })).sales).toBe(true);
  });

  it("price alerts (4.3) need the inventory entitlement, the inventory.analytics flag and Inventory.Analytics together", () => {
    const all = { permissions: ["Inventory.Analytics"], entitlements: ["INVENTORY"], features: ["inventory.analytics"] };
    expect(dashboardBlocks(access(all)).prices).toBe(true);
    expect(hasAttentionSources(dashboardBlocks(access(all)))).toBe(true);
    expect(dashboardBlocks(access({ ...all, features: [] })).prices).toBe(false);
    expect(dashboardBlocks(access({ ...all, permissions: ["Inventory.View"] })).prices).toBe(false);
  });

  it("kitchen needs the entitlement, the flag and Kitchen.Analytics together", () => {
    const all = { permissions: ["Kitchen.Analytics"], entitlements: ["RESTAURANT.KITCHEN"], features: ["kitchen.analytics"] };
    expect(dashboardBlocks(access(all)).kitchen).toBe(true);
    expect(dashboardBlocks(access({ ...all, features: [] })).kitchen).toBe(false);
    expect(dashboardBlocks(access({ ...all, entitlements: [] })).kitchen).toBe(false);
    expect(dashboardBlocks(access({ ...all, permissions: [] })).kitchen).toBe(false);
  });

  it("late transfers need Inventory with View or Transfer (a storekeeper sees them for both sides)", () => {
    expect(dashboardBlocks(access({ permissions: ["Inventory.Transfer"], entitlements: ["INVENTORY"] })).transfers).toBe(true);
    expect(dashboardBlocks(access({ permissions: ["Inventory.View"], entitlements: ["INVENTORY"] })).transfers).toBe(true);
    expect(dashboardBlocks(access({ permissions: ["Inventory.Transfer"] })).transfers).toBe(false);
    expect(hasAttentionSources(dashboardBlocks(access({ permissions: ["Inventory.Transfer"], entitlements: ["INVENTORY"] })))).toBe(true);
  });

  it("each attention source follows its own page", () => {
    const blocks = dashboardBlocks(
      access({ permissions: ["Pos.View", "Purchases.View", "EdgeAgents.View", "Compliance.Manage", "Inventory.View"], entitlements: ["POS"] }),
    );
    expect(blocks).toMatchObject({ shifts: true, purchases: false, edgeAgents: true, compliance: true, stock: false });
    expect(hasAttentionSources(blocks)).toBe(true);
  });
});

describe("attention counts", () => {
  const now = Date.parse("2026-12-15T12:00:00Z");

  it("shifts open more than 12 hours", () => {
    const shifts = [
      { status: "Open", openedAtUtc: "2026-12-14T23:59:00Z" },
      { status: "Open", openedAtUtc: "2026-12-15T00:00:00Z" },
      { status: "Closed", openedAtUtc: "2026-12-13T00:00:00Z" },
    ];
    expect(longOpenShifts(shifts, now)).toBe(1);
  });

  it("kitchen tickets past their station target, 15 minutes when unset, only while cooking", () => {
    const stations = [{ kitchenStationId: "grill", targetPrepMinutes: 10 }, { kitchenStationId: "cold" }];
    const tickets = [
      { kitchenStationId: "grill", status: "Preparing", createdAtUtc: "2026-12-15T11:49:00Z" },
      { kitchenStationId: "cold", status: "New", createdAtUtc: "2026-12-15T11:49:00Z" },
      { kitchenStationId: "cold", status: "Accepted", createdAtUtc: "2026-12-15T11:40:00Z" },
      { kitchenStationId: "grill", status: "Ready", createdAtUtc: "2026-12-15T10:00:00Z" },
    ];
    expect(lateKitchenTickets(tickets, stations, now)).toBe(2);
  });

  it("agents, stock, ZATCA and drafts", () => {
    expect(offlineEdgeAgents([{ healthStatus: "Offline" }, { healthStatus: "Error" }, { healthStatus: "Online" }, { healthStatus: "Unknown" }])).toBe(2);
    // Zero is "out of stock"; below zero is its own, red line (Inventory Phase 0: selling is never blocked by default).
    expect(outOfStockItems([{ quantityOnHand: 0 }, { quantityOnHand: "-2" }, { quantityOnHand: 3 }])).toBe(1);
    expect(negativeStockItems([{ quantityOnHand: 0 }, { quantityOnHand: "-2" }, { quantityOnHand: -0.5 }, { quantityOnHand: 3 }])).toBe(2);
    expect(complianceProblems({ tracked: false, rejected: 5 })).toBe(0);
    expect(complianceProblems({ tracked: true, rejected: 1, unresolved: 2, preparationFailed: 0, late: 1, retryingLong: 1 })).toBe(5);
    expect(draftOrders({ statusBreakdown: [{ status: "Draft", orderCount: 3 }] })).toBe(3);
    expect(draftOrders(null)).toBe(0);
  });
});

describe("comparison wording and hours", () => {
  const t = (key, params) => `${key}|${JSON.stringify(params)}`;

  it("names the weekday and the cut time for one day, weeks back for longer periods", () => {
    const clock = { date: "2026-12-15", time: "14:30" };
    const today = resolvePeriod("today", clock);
    expect(weekdayName("2026-12-08", "en")).toBe("Tuesday");
    expect(comparisonLabel(comparisonOf(today), today, "en", t)).toBe('dash.compare.dayUntil|{"day":"Tuesday","time":"14:30"}');
    const yesterday = resolvePeriod("yesterday", clock);
    expect(comparisonLabel(comparisonOf(yesterday), yesterday, "en", t)).toBe('dash.compare.day|{"day":"Monday"}');
    const month = resolvePeriod("last30", clock);
    expect(comparisonLabel(comparisonOf(month), month, "en", t)).toBe('dash.compare.weeksUntil|{"weeks":5,"time":"14:30"}');
  });

  it("hours: 00 to the current hour for a running day, all 24 for a finished one, one axis for both days", () => {
    const day = (values) => ({ hours: Array.from({ length: 24 }, (_, hour) => ({ hour, netSalesAmount: values[hour] ?? 0 })) });
    expect(hourRows(day({}), day({}), "12:10")).toEqual([]);
    // Today at 12:10, sales only at 03 and 05: the axis still runs to 12, not to the last busy hour.
    const today = hourRows(day({ 3: 40, 5: 76 }), day({ 11: 50, 14: 9 }), "12:10");
    expect(today.map((row) => row.label)).toEqual(["00", "01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"]);
    expect(today[5]).toMatchObject({ current: 76, previous: 0 });
    expect(today[11]).toMatchObject({ current: 0, previous: 50 });
    const finished = hourRows(day({ 23: 5 }), null, undefined);
    expect(finished).toHaveLength(24);
    expect(finished[23]).toMatchObject({ label: "23", current: 5, previous: 0 });
  });

  it("days: every day of the window, zero on a day without sales", () => {
    const rows = dailyRows([{ date: "2026-12-15", orderCount: 2, netSalesAmount: 116 }, { date: "2026-12-10", orderCount: 1, netSalesAmount: -20 }], "2026-12-09", "2026-12-15");
    expect(rows.map((row) => row.label)).toEqual(["9/12", "10/12", "11/12", "12/12", "13/12", "14/12", "15/12"]);
    expect(rows.map((row) => row.current)).toEqual([0, -20, 0, 0, 0, 0, 116]);
    expect(dailyRows([], "2026-11-16", "2026-12-15")).toHaveLength(30);
  });

  it("a block's status: an error wins, then anything still loading", () => {
    expect(statusOf([])).toBe("ready");
    expect(statusOf([{ data: 1 }, { data: undefined }])).toBe("loading");
    expect(statusOf([{ data: undefined }, { isError: true }])).toBe("error");
    expect(statusOf([{ data: 1 }, { data: 2 }])).toBe("ready");
  });
});
