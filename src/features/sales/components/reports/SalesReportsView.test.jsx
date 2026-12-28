import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

const state = vi.hoisted(() => ({ voids: null, tables: null, voidCalls: [], tableCalls: [], csv: [] }));

vi.mock("../../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key), lang: "en", dir: "ltr" }),
}));
vi.mock("../../../branches/hooks/useBranches", () => ({
  isBranchEnterable: (branch) => branch.status === "Active",
  useMyBranches: () => ({
    data: [
      { branchId: "b1", name: "Main", status: "Active" },
      { branchId: "b2", name: "Mall", status: "Active" },
    ],
  }),
}));
vi.mock("../../api/openCheckReportsApi", async (importOriginal) => ({
  ...(await importOriginal()),
  useVoidReport: (...args) => {
    state.voidCalls.push(args);
    return { data: state.voids, isLoading: false, isError: false, error: null };
  },
  useTableReport: (...args) => {
    state.tableCalls.push(args);
    return { data: state.tables, isLoading: false, isError: false, error: null };
  },
}));
vi.mock("../../../../shared/utils/csv", () => ({ downloadCsv: (name, columns, rows) => state.csv.push({ name, columns, rows }) }));

import { SalesReportsView } from "./SalesReportsView";
import { countedWaste, groupName, groupVoids, periodProblem, sumMoney } from "../../utils/salesReports";

afterEach(() => {
  cleanup();
  state.voidCalls = [];
  state.tableCalls = [];
  state.csv = [];
});

const row = (id, { reason = "r1", reasonName = "Burnt", user = "u1", userName = "Sara", manager = "m1", managerName = "Omar", amount = 10, waste = 4, at = "2026-12-20T10:00:00Z" } = {}) => ({
  voidId: id, voidedAtUtc: at, salesOrderId: `o-${id}`, orderNumber: 100, dailyOrderNumber: 7, tableCode: "T1", roundNumber: 1,
  productVariantId: "p1", productName: "Burger", variantName: "Burger", quantity: 1, amount, voidReasonId: reason, reasonName,
  stockAction: waste ? "Waste" : "Restock", note: null, requestedByUserId: user, requestedByName: userName, approvedByUserId: manager,
  approvedByName: managerName, restockedValue: waste ? 0 : 3, wasteValue: waste,
});

describe("period check", () => {
  it("allows up to 92 days, both ends included, and refuses a reversed or missing period", () => {
    expect(periodProblem("2026-01-01", "2026-04-02")).toBeNull(); // 92 days
    expect(periodProblem("2026-01-01", "2026-04-03")).toBe("tooLong");
    expect(periodProblem("2026-02-02", "2026-02-01")).toBe("order");
    expect(periodProblem("", "2026-02-01")).toBe("missing");
  });
});

describe("void totals", () => {
  it("group per reason / employee / manager / item, most value first, under the latest name", () => {
    const rows = [
      row("a", { amount: 5, reasonName: "Old name", at: "2026-12-20T09:00:00Z" }),
      row("b", { amount: 6, reasonName: "Burnt", at: "2026-12-20T11:00:00Z" }),
      row("c", { reason: "r2", reasonName: "Changed mind", amount: 20, user: "u2", userName: "Ali" }),
    ];
    expect(groupVoids(rows, "reason").map((g) => [g.name, g.count, g.amount])).toEqual([["Changed mind", 1, 20], ["Burnt", 2, 11]]);
    expect(groupVoids(rows, "employee").map((g) => g.name)).toEqual(["Ali", "Sara"]);
    expect(groupVoids(rows, "manager")).toHaveLength(1);
    expect(groupVoids(rows, "item")[0]).toMatchObject({ name: "Burger", count: 3, amount: 31 });
  });
});

describe("void money rounding and item names", () => {
  it("cards, groups and the detail table add the same 2-decimal values", () => {
    // Three 4-decimal costs: raw they add to 31.155 (31.16), rounded row by row 10.39 + 10.39 + 10.39 = 31.17 -- every place must say the same.
    const rows = [row("a", { waste: 10.385 }), row("b", { waste: 10.385 }), row("c", { waste: 10.385 })];
    const detailTotal = rows.reduce((cents, r) => cents + Math.round(r.wasteValue * 100), 0) / 100;
    expect(sumMoney(rows, (r) => r.wasteValue)).toBe(detailTotal);
    expect(groupVoids(rows, "item")[0].wasteValue).toBe(detailTotal);
    expect(sumMoney([{ v: 0.1 }, { v: 0.2 }], (r) => r.v)).toBe(0.3);
  });

  it("the item is the API name, or product - variant, never with an em dash", () => {
    expect(groupName.item({ productName: "Chicken Burger", variantName: "Large", itemName: "Chicken Burger" })).toBe("Chicken Burger");
    expect(groupName.item({ productName: "Chicken Burger", variantName: "Large" })).toBe("Chicken Burger - Large");
    expect(groupName.item({ productName: "Burger", variantName: "Burger" })).toBe("Burger");
  });
});

describe("sales reports", () => {
  it("the default period is the company's last 7 days, not the browser's: a void after the company's midnight is in today", () => {
    // Dev 2026-12-28: a browser in Cairo (UTC+2) at 23:10 is already 00:10 on the 29th in Riyadh; the report's "to" was the 28th,
    // so the voids made after Riyadh's midnight (21:04 UTC on) were out of the period.
    const previousTz = globalThis.process.env.TZ;
    globalThis.process.env.TZ = "Africa/Cairo";
    vi.useFakeTimers({ now: new Date("2026-12-28T21:10:00Z"), toFake: ["Date"] });
    try {
      state.voids = { count: 0, quantity: 0, amount: 0, restockedValue: 0, wasteValue: 0, byReason: [], byRequester: [], byApprover: [], byProduct: [], rows: [] };
      render(<MemoryRouter><SalesReportsView companyId="c1" branchId="b1" currencyCode="SAR" timeZone="Asia/Riyadh" /></MemoryRouter>);
      const [, , period] = state.voidCalls.at(-1);
      expect(period).toEqual({ fromDate: "2026-12-23", toDate: "2026-12-29" });
    } finally {
      vi.useRealTimers();
      globalThis.process.env.TZ = previousTz;
    }
  });

  it("void report: filters by employee, totals follow the filter, and the CSV holds the filtered rows", () => {
    state.voids = {
      count: 2, quantity: 2, amount: 30, restockedValue: 3, wasteValue: 4, byReason: [], byRequester: [], byApprover: [], byProduct: [],
      rows: [row("a"), row("b", { user: "u2", userName: "Ali", reason: "r2", reasonName: "Changed mind", amount: 20, waste: 0 })],
    };
    render(<MemoryRouter><SalesReportsView companyId="c1" branchId="b1" currencyCode="SAR" /></MemoryRouter>);
    const [, branch, period, enabled] = state.voidCalls.at(-1);
    expect(branch).toBe("b1");
    expect(enabled).toBe(true);
    expect(period.fromDate <= period.toDate).toBe(true);
    // Review item هـ: the order number opens the order.
    expect(screen.getAllByTestId("order-link")[0].getAttribute("href")).toBe("/sales/orders/o-a");

    const totals = screen.getByRole("table", { name: "salesReports.voids.totalsLabel" });
    expect(within(totals).getByText("Burnt")).toBeTruthy();
    expect(within(totals).getByText("Changed mind")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("salesReports.voids.employee"), { target: { value: "u1" } });
    expect(within(totals).queryByText("Changed mind")).toBeNull();
    fireEvent.click(screen.getByText("salesReports.csv"));
    expect(state.csv).toHaveLength(1);
    expect(state.csv[0].rows.map((r) => r.voidId)).toEqual(["a"]);
    expect(state.csv[0].name).toMatch(/^voids-\d{4}-\d{2}-\d{2}-\d{4}-\d{2}-\d{2}$/);

    fireEvent.change(screen.getByLabelText("salesReports.groupBy"), { target: { value: "manager" } });
    expect(within(totals).getByText("Omar")).toBeTruthy();
  });

  it("void report: an invoiced order's waste is shown greyed as counted in the waste report, left out of the totals, and the CSV says where", () => {
    const invoiced = { ...row("b", { waste: 7.25 }), wasteInWasteReport: true };
    state.voids = { count: 2, quantity: 2, amount: 20, restockedValue: 0, wasteValue: 4, byReason: [], byRequester: [], byApprover: [], byProduct: [], rows: [row("a"), invoiced] };
    expect(countedWaste(invoiced)).toBe(0);
    expect(groupVoids([row("a"), invoiced], "reason")[0].wasteValue).toBe(4);

    render(<MemoryRouter><SalesReportsView companyId="c1" branchId="b1" currencyCode="SAR" /></MemoryRouter>);
    expect(screen.queryByText("11.25")).toBeNull();                       // never 4 + 7.25 anywhere
    const detail = screen.getByRole("table", { name: "salesReports.voids.detail" });
    const flagged = detail.querySelector('[data-in-waste-report="true"]');
    expect(flagged.textContent).toContain("7.25");
    expect(flagged.textContent).toContain("salesReports.voids.inWasteReport");
    const totals = screen.getByRole("table", { name: "salesReports.voids.totalsLabel" });
    expect(within(totals).queryByText("7.25")).toBeNull();

    fireEvent.click(screen.getByText("salesReports.csv"));
    const { columns, rows } = state.csv[0];
    const waste = columns.findIndex((column) => column.header === "salesReports.voids.wasteValue (SAR)");
    expect(columns[waste + 1].header).toBe("salesReports.voids.countedIn");
    expect(rows.map((r) => [columns[waste].value(r), columns[waste + 1].value(r)])).toEqual([
      [4, "salesReports.voids.countedIn.voids"],
      [7.25, "salesReports.voids.countedIn.waste"],
    ]);
  });

  it("void report: another branch is asked for that branch, and a period over 92 days asks nothing and says why", () => {
    state.voids = { rows: [] };
    render(<MemoryRouter><SalesReportsView companyId="c1" branchId="b1" currencyCode="SAR" /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText("salesReports.branch"), { target: { value: "b2" } });
    expect(state.voidCalls.at(-1)[1]).toBe("b2");
    fireEvent.change(screen.getByLabelText("salesReports.from"), { target: { value: "2026-01-01" } });
    fireEvent.change(screen.getByLabelText("salesReports.to"), { target: { value: "2026-06-01" } });
    expect(state.voidCalls.at(-1)[3]).toBe(false);
    expect(screen.getByText('salesReports.periodTooLong {"days":92}')).toBeTruthy();
  });

  it("table report: per table checks, total, average and the two average times; checks without a table are named", () => {
    state.tables = {
      checkCount: 3, totalValue: 150, averageValue: 50, averageCheckMinutes: 42.5, averageSeatedMinutes: 55, tables: [
        { restaurantTableId: "t1", tableCode: "T1", tableName: "Window", checkCount: 2, totalValue: 120, averageValue: 60, averageCheckMinutes: 40, averageSeatedMinutes: 55 },
        { restaurantTableId: null, tableCode: null, tableName: null, checkCount: 1, totalValue: 30, averageValue: 30, averageCheckMinutes: null, averageSeatedMinutes: null },
      ],
    };
    render(<MemoryRouter><SalesReportsView companyId="c1" branchId="b1" currencyCode="SAR" /></MemoryRouter>);
    fireEvent.click(screen.getByText("salesReports.report.tables"));
    const table = screen.getByRole("table", { name: "salesReports.report.tables" });
    expect(within(table).getByText("T1 · Window")).toBeTruthy();
    expect(within(table).getByText("salesReports.tables.noTable")).toBeTruthy();
    expect(within(table).getByText("40.0")).toBeTruthy();
    expect(screen.getByText("42.5")).toBeTruthy();
    fireEvent.click(screen.getByText("salesReports.csv"));
    expect(state.csv[0].rows).toHaveLength(2);
  });
});
