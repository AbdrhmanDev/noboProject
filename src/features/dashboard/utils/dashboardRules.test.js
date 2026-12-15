import { describe, expect, it } from "vitest";
import { dashboardBlocks, hasAttentionSources } from "./dashboardAccess";
import { complianceProblems, draftOrders, lateKitchenTickets, longOpenShifts, offlineEdgeAgents, outOfStockItems } from "./attention";
import { comparisonLabel, comparisonOf, resolvePeriod, weekdayName } from "./dashboardPeriods";
import { hourRows } from "./dashboardFormat";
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

  it("sales needs SalesOrders.View only", () => {
    expect(dashboardBlocks(access({ permissions: ["SalesOrders.View"] })).sales).toBe(true);
  });

  it("kitchen needs the entitlement, the flag and Kitchen.Analytics together", () => {
    const all = { permissions: ["Kitchen.Analytics"], entitlements: ["RESTAURANT.KITCHEN"], features: ["kitchen.analytics"] };
    expect(dashboardBlocks(access(all)).kitchen).toBe(true);
    expect(dashboardBlocks(access({ ...all, features: [] })).kitchen).toBe(false);
    expect(dashboardBlocks(access({ ...all, entitlements: [] })).kitchen).toBe(false);
    expect(dashboardBlocks(access({ ...all, permissions: [] })).kitchen).toBe(false);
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
    expect(outOfStockItems([{ quantityOnHand: 0 }, { quantityOnHand: "-2" }, { quantityOnHand: 3 }])).toBe(2);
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

  it("draws only the busy hours, at least six, and nothing for an empty day", () => {
    const day = (values) => ({ hours: Array.from({ length: 24 }, (_, hour) => ({ hour, netSalesAmount: values[hour] ?? 0 })) });
    expect(hourRows(day({}), day({}))).toEqual([]);
    const rows = hourRows(day({ 12: 100 }), day({ 14: 50 }));
    expect(rows.map((row) => row.label)).toEqual(["12", "13", "14", "15", "16", "17"]);
    expect(rows[0]).toMatchObject({ current: 100, previous: 0 });
    expect(hourRows(day({ 23: 5 }), null).map((row) => row.hour)).toEqual([18, 19, 20, 21, 22, 23]);
  });

  it("a block's status: an error wins, then anything still loading", () => {
    expect(statusOf([])).toBe("ready");
    expect(statusOf([{ data: 1 }, { data: undefined }])).toBe("loading");
    expect(statusOf([{ data: undefined }, { isError: true }])).toBe("error");
    expect(statusOf([{ data: 1 }, { data: 2 }])).toBe("ready");
  });
});
