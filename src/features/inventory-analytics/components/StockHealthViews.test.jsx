import { cleanup, fireEvent, render as rtlRender, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// Inventory Phase 4.4: COGS (reconciliation per location, the food cost check, items, CSV), days on hand and dead / slow stock -- the
// scope select (branch / location / company, with the message when the company is refused), the parameters, and the helpers.
const state = vi.hoisted(() => ({ cogs: null, cogsError: null, onHand: null, slow: null, turnover: null, asked: [], csv: [] }));
vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ lang: "en", t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key) }),
}));
vi.mock("../../companies/context/CompanyContext", () => ({ useCompany: () => ({ currentCompanyId: "c" }) }));
vi.mock("../../branches/context/BranchContext", () => ({ useBranch: () => ({ currentBranchId: "b" }) }));
vi.mock("../../inventory/hooks/useInventory", () => ({
  useOperationalInventoryLocations: () => ({ data: [{ inventoryLocationId: "l1", name: "Main" }, { inventoryLocationId: "l2", name: "Kitchen" }] }),
}));
vi.mock("../../../shared/utils/csv", () => ({ downloadCsv: (name, columns, rows) => state.csv.push({ name, columns, rows }) }));
vi.mock("../api/inventoryAnalyticsApi", () => ({
  useCogs: (companyId, scope, from, to, enabled) => {
    state.asked.push({ report: "cogs", scope, from, to, enabled });
    return { data: state.cogsError ? undefined : state.cogs, isLoading: false, isError: Boolean(state.cogsError), error: state.cogsError };
  },
  useDaysOnHand: (companyId, scope, days) => {
    state.asked.push({ report: "onHand", scope, days });
    return { data: state.onHand, isLoading: false, isError: false };
  },
  useTurnover: (companyId, scope, from, to, enabled) => {
    state.asked.push({ report: "turnover", scope, from, to, enabled });
    return { data: state.turnover, isLoading: false, isError: false };
  },
  useSlowStock: (companyId, scope, days, slowDays) => {
    state.asked.push({ report: "slow", scope, days, slowDays });
    return { data: state.slow, isLoading: false, isError: false };
  },
}));

import { CogsView, DaysOnHandView, SlowStockView, TurnoverView } from "./StockHealthViews";
import { cogsCsvColumns, isBalanced, lossesOf, scopeOf, slowStockCsvColumns, turnoverCsvColumns, turnoverRangeError, wholeNumber } from "../utils/stockHealth";
import { MemoryRouter } from "react-router-dom";
// Report review item ب: the item names are links now.
const render = (ui, options) => rtlRender(<MemoryRouter>{ui}</MemoryRouter>, options);

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} disconnect() {} unobserve() {} };
});
afterEach(() => {
  cleanup();
  Object.assign(state, { cogs: null, cogsError: null, onHand: null, slow: null, turnover: null, asked: [], csv: [] });
});

const columns = (overrides = {}) => ({
  opening: 100, receipts: 60, revaluation: 4, transfersIn: 0, transfersOut: 49.5, closing: 83.7, sold: 11, refundWaste: 5.5, voidWaste: 3.3,
  wasteDocuments: 11, transitLoss: 5.5, countVariance: 5.5, manualAdjustments: -11, totalWithLosses: 30.8, difference: 0, ...overrides,
});

const cogs = (overrides = {}) => ({
  fromDay: "2026-11-29", toDay: "2026-12-28", timeZone: "UTC", scope: "Branch", branchId: "b", inventoryLocationId: null,
  totals: columns(), costMissing: false, uncostedLines: 0,
  locations: [
    { inventoryLocationId: "l1", code: "MAIN", name: "Main", branchId: "b", branchName: "B1", values: columns(), costMissing: false },
    { inventoryLocationId: "l2", code: "KIT", name: "Kitchen", branchId: "b", branchName: "B1", values: columns({ difference: 1.25 }), costMissing: false },
  ],
  items: [{ inventoryItemId: "x", code: "X", name: "Beef", unitSymbol: "kg", categoryId: "m", categoryName: "Meat", openingQuantity: 10, closingQuantity: 9.7,
    values: columns(), costMissing: true }],
  foodCost: { netSales: 100, foodCostNetCost: 11, foodCostRefundWaste: 5.5, foodCostVoidWaste: 3.3, foodCostOtherWaste: 16.5, soldDifference: 0,
    refundWasteDifference: 0, voidWasteDifference: 0, otherWasteDifference: 0, cogsPercent: 30.8 },
  ...overrides,
});

describe("CogsView", () => {
  it("shows the totals, the reconciliation per location with its difference, the food cost check and the items; CSV exports the items", () => {
    // The default period ends today: pinned (the file name held the day it was written and failed after midnight, 2026-12-29).
    vi.useFakeTimers({ now: new Date("2026-12-28T12:00:00"), toFake: ["Date"] });
    state.cogs = cogs();
    render(<CogsView />);
    vi.useRealTimers();
    expect(screen.getByText("30.8%")).toBeTruthy();
    const kitchen = document.querySelector('[data-location="l2"]');
    expect(within(kitchen).getByLabelText("inventoryAnalytics.cogs.unbalanced")).toBeTruthy();
    expect(within(document.querySelector('[data-location="l1"]')).getByLabelText("inventoryAnalytics.cogs.balanced")).toBeTruthy();
    expect(within(document.querySelector('[data-location="total"]')).getByText("inventoryAnalytics.cogs.total")).toBeTruthy();
    expect(within(screen.getByTestId("cogs-food-cost")).getAllByText("0.00")).toHaveLength(4);
    expect(within(document.querySelector('[data-item="X"]')).getByLabelText("inventoryAnalytics.stock.costMissing")).toBeTruthy();
    fireEvent.click(screen.getByText("inventory.analysis.csv"));
    expect(state.csv[0].name).toBe("cogs-2026-11-29-2026-12-28");
    expect(state.csv[0].rows).toHaveLength(1);
    // The first render of the file pays the module and lucide icon load: 5.2 s once with the whole folder in parallel (default limit 5 s).
  }, 15_000);

  it("asks for the branch, a location of it, or the whole company -- and explains a refused company", () => {
    state.cogs = cogs({ foodCost: null, scope: "Location" });
    render(<CogsView />);
    expect(screen.queryByTestId("cogs-food-cost")).toBeNull();
    const select = screen.getByLabelText("inventoryAnalytics.stock.scope");
    fireEvent.change(select, { target: { value: "loc:l2" } });
    expect(state.asked.at(-1).scope).toEqual({ branchId: "b", locationId: "l2" });
    fireEvent.change(select, { target: { value: "company" } });
    expect(state.asked.at(-1).scope).toEqual({ branchId: null, locationId: null });

    cleanup();
    state.cogsError = { response: { data: { errors: [{ code: "InventoryReport.AllBranchesDenied" }] } } };
    render(<CogsView />);
    expect(screen.getByTestId("stock-denied")).toBeTruthy();
  });

  it("flags lines without a cost", () => {
    state.cogs = cogs({ costMissing: true, uncostedLines: 3 });
    render(<CogsView />);
    expect(screen.getByTestId("stock-cost-missing").textContent).toContain('{"count":3}');
  });

  // Item 7: waste counted here that is still in "تالف" waiting for its minutes is named under the reconciliation; nothing when none.
  it("names the waste still pending write-off", () => {
    state.cogs = cogs({ pendingWriteOffValue: 31.5 });
    render(<CogsView />);
    expect(screen.getByTestId("cogs-pending-write-off").textContent).toContain("inventoryAnalytics.cogs.pendingWriteOff");
    cleanup();
    state.cogs = cogs({ pendingWriteOffValue: 0 });
    render(<CogsView />);
    expect(screen.queryByTestId("cogs-pending-write-off")).toBeNull();
  });
});

describe("DaysOnHandView", () => {
  it("asks for the chosen window and shows no usage plainly", () => {
    state.onHand = {
      scope: "Branch", windowDays: 30, totalValue: 120, asOfUtc: "2026-12-28T12:00:00Z",
      items: [
        { inventoryItemId: "s", code: "S", name: "Salt", unitSymbol: "kg", categoryName: null, quantity: 5, value: 20, usageQuantity: 0, averageDailyUsage: null,
          daysOnHand: null, lastUsedAtUtc: null, costMissing: false },
        { inventoryItemId: "x", code: "X", name: "Beef", unitSymbol: "kg", categoryName: "Meat", quantity: 10, value: 100, usageQuantity: 15, averageDailyUsage: 0.5,
          daysOnHand: 20, lastUsedAtUtc: "2026-12-27T10:00:00Z", costMissing: false },
      ],
    };
    render(<DaysOnHandView />);
    expect(state.asked.at(-1)).toMatchObject({ report: "onHand", days: 30, scope: { branchId: "b", locationId: null } });
    fireEvent.click(screen.getByText('inventoryAnalytics.coverage.windowDays {"days":90}'));
    expect(state.asked.at(-1).days).toBe(90);
    expect(within(document.querySelector('[data-item="S"]')).getByText("inventoryAnalytics.coverage.noUse")).toBeTruthy();
    expect(within(document.querySelector('[data-item="X"]')).getByText("2026-12-27")).toBeTruthy();
  });
});

describe("SlowStockView", () => {
  it("sends the dead and slow limits, refuses a bad number, and labels each row", () => {
    state.slow = {
      scope: "Branch", deadDays: 30, slowDays: 90, deadCount: 1, deadValue: 7.5, slowCount: 1, slowValue: 100, asOfUtc: "2026-12-28T12:00:00Z",
      items: [
        { inventoryItemId: "s", code: "S", name: "Salt", unitSymbol: "kg", categoryName: null, status: "Dead", quantity: 5, value: 7.5, usageQuantity: 0,
          daysOnHand: null, lastUsedAtUtc: null, daysSinceLastUse: null, costMissing: false },
        { inventoryItemId: "x", code: "X", name: "Beef", unitSymbol: "kg", categoryName: "Meat", status: "Slow", quantity: 10, value: 100, usageQuantity: 1,
          daysOnHand: 300, lastUsedAtUtc: "2026-12-26T10:00:00Z", daysSinceLastUse: 2, costMissing: false },
      ],
    };
    render(<SlowStockView />);
    expect(state.asked.at(-1)).toMatchObject({ days: 30, slowDays: 90 });
    fireEvent.change(screen.getByTestId("slow-dead-days"), { target: { value: "60" } });
    expect(state.asked.at(-1)).toMatchObject({ days: 60, slowDays: 90 });
    fireEvent.change(screen.getByTestId("slow-slow-days"), { target: { value: "0" } });
    expect(state.asked.at(-1).slowDays).toBe(90);
    expect(screen.getByTestId("slow-slow-days").getAttribute("aria-invalid")).toBe("true");
    expect(document.querySelector('[data-item="S"]').getAttribute("data-status")).toBe("Dead");
    expect(within(document.querySelector('[data-item="S"]')).getByText("inventoryAnalytics.slow.neverYear")).toBeTruthy();
    expect(within(document.querySelector('[data-item="X"]')).getByText("inventoryAnalytics.slow.status.Slow")).toBeTruthy();
    fireEvent.click(screen.getByText("inventory.analysis.csv"));
    expect(state.csv[0].rows).toHaveLength(2);
  });
});

describe("TurnoverView", () => {
  it("shows the categories and the items with their turns, asks 90 days by default, a year on request, and refuses more than 366 days", () => {
    state.turnover = {
      fromDay: "2026-09-30", toDay: "2026-12-28", timeZone: "UTC", scope: "Branch", days: 90, averageValue: 115, usageValue: 80, turnover: 0.7, daysPerTurn: 128.6,
      costMissing: false,
      categories: [{ categoryId: "d", categoryName: "Dry", itemCount: 1, averageValue: 25, usageValue: 30, turnover: 1.2, daysPerTurn: 75 },
        { categoryId: null, categoryName: null, itemCount: 1, averageValue: 2, usageValue: 0, turnover: 0, daysPerTurn: null }],
      items: [{ inventoryItemId: "x", code: "X", name: "Beef", unitSymbol: "kg", categoryName: "Meat", openingValue: 100, closingValue: 80, averageValue: 90,
        usageQuantity: 5, usageValue: 50, turnover: 0.56, daysPerTurn: 160.7, costMissing: false }],
    };
    render(<TurnoverView />);
    const first = state.asked.at(-1);
    expect(first.report).toBe("turnover");
    expect(Math.round((new Date(first.to) - new Date(first.from)) / 86_400_000) + 1).toBe(90);
    expect(within(document.querySelector("[data-category=\"Dry\"]")).getByText("1.20")).toBeTruthy();
    expect(within(document.querySelector("[data-category=\"\"]")).getByText("inventoryAnalytics.turnover.noCategory")).toBeTruthy();
    expect(within(document.querySelector("[data-item=\"X\"]")).getByText("0.56")).toBeTruthy();
    fireEvent.click(screen.getByText("inventoryAnalytics.preset.365d"));
    const year = state.asked.at(-1);
    expect(Math.round((new Date(year.to) - new Date(year.from)) / 86_400_000) + 1).toBe(365);
    fireEvent.click(screen.getByText("inventoryAnalytics.preset.custom"));
    fireEvent.change(screen.getByLabelText("inventoryAnalytics.filter.from"), { target: { value: "2025-01-01" } });
    expect(screen.getByTestId("turnover-invalid")).toBeTruthy();
    expect(state.asked.at(-1).enabled).toBe(false);
    fireEvent.click(screen.getByText("inventory.analysis.csv"));
    expect(state.csv[0].rows).toHaveLength(1);
  });
});

// Items 5 + 6 follow-up (owner decision 2026-12-28): lines at cost 0 count as not costed in every report, with the count shown.
describe("not-costed lines in every report", () => {
  const item = { inventoryItemId: "x", code: "X", name: "Beef", unitSymbol: "kg", categoryName: "Meat", quantity: 10, value: 100, usageQuantity: 1,
    averageDailyUsage: 0.03, daysOnHand: 300, lastUsedAtUtc: "2026-12-26T10:00:00Z", daysSinceLastUse: 2, status: "Slow", costMissing: true, uncostedLines: 4 };

  it("days on hand and dead / slow show the note and the item's count", () => {
    state.onHand = { scope: "Branch", windowDays: 30, totalValue: 100, asOfUtc: "2026-12-28T12:00:00Z", items: [item], costMissing: true, uncostedLines: 4 };
    render(<DaysOnHandView />);
    expect(screen.getByTestId("stock-cost-missing").textContent).toContain('{"count":4}');
    expect(within(document.querySelector('[data-item="X"]')).getByTestId("uncosted-mark").getAttribute("data-count")).toBe("4");

    cleanup();
    state.slow = { scope: "Branch", deadDays: 30, slowDays: 90, deadCount: 0, deadValue: 0, slowCount: 1, slowValue: 100, asOfUtc: "2026-12-28T12:00:00Z",
      items: [item], costMissing: true, uncostedLines: 4 };
    render(<SlowStockView />);
    expect(screen.getByTestId("stock-cost-missing").textContent).toContain('{"count":4}');
    expect(within(document.querySelector('[data-item="X"]')).getByLabelText('inventoryAnalytics.ledger.uncosted {"count":4}')).toBeTruthy();
    fireEvent.click(screen.getByText("inventory.analysis.csv"));
    const column = state.csv[0].columns.find((entry) => entry.header === "inventoryAnalytics.stock.col.uncostedLines");
    expect(column.value(state.csv[0].rows[0])).toBe(4);
  });

  it("turnover and COGS show the counts too; a clean report shows nothing", () => {
    state.turnover = {
      fromDay: "2026-09-30", toDay: "2026-12-28", timeZone: "UTC", scope: "Branch", days: 90, averageValue: 90, usageValue: 50, turnover: 0.56, daysPerTurn: 160.7,
      costMissing: true, uncostedLines: 2, categories: [],
      items: [{ inventoryItemId: "x", code: "X", name: "Beef", unitSymbol: "kg", categoryName: "Meat", openingValue: 100, closingValue: 80, averageValue: 90,
        usageQuantity: 5, usageValue: 50, turnover: 0.56, daysPerTurn: 160.7, costMissing: true, uncostedLines: 2 }],
    };
    render(<TurnoverView />);
    expect(screen.getByTestId("stock-cost-missing").textContent).toContain('{"count":2}');
    expect(within(document.querySelector('[data-item="X"]')).getByTestId("uncosted-mark").getAttribute("data-count")).toBe("2");

    cleanup();
    state.cogs = cogs({ costMissing: true, uncostedLines: 5, items: [{ inventoryItemId: "x", code: "X", name: "Beef", unitSymbol: "kg", categoryName: "Meat",
      openingQuantity: 1, closingQuantity: 1, values: columns(), costMissing: true, uncostedLines: 5 }] });
    render(<CogsView />);
    expect(within(document.querySelector('[data-item="X"]')).getByTestId("uncosted-mark").getAttribute("data-count")).toBe("5");

    cleanup();
    state.onHand = { scope: "Branch", windowDays: 30, totalValue: 100, asOfUtc: "2026-12-28T12:00:00Z", items: [{ ...item, costMissing: false, uncostedLines: 0 }],
      costMissing: false, uncostedLines: 0 };
    render(<DaysOnHandView />);
    expect(screen.queryByTestId("stock-cost-missing")).toBeNull();
    expect(screen.queryByTestId("uncosted-mark")).toBeNull();
  });
});

describe("stock health helpers", () => {
  it("maps the scope, parses whole numbers, sums the losses and ignores rounding noise", () => {
    expect(scopeOf("branch", "b")).toEqual({ branchId: "b", locationId: null });
    expect(scopeOf("loc:l1", "b")).toEqual({ branchId: "b", locationId: "l1" });
    expect(scopeOf("company", "b")).toEqual({ branchId: null, locationId: null });
    expect([wholeNumber("30", 1, 366), wholeNumber("0", 1, 366), wholeNumber("2.5", 1, 9), wholeNumber("", 1, 9), wholeNumber("400", 1, 366)])
      .toEqual([30, null, null, null, null]);
    expect(lossesOf(columns())).toBeCloseTo(19.8, 6);
    expect([isBalanced(0.004), isBalanced(-0.004), isBalanced(0.01)]).toEqual([true, true, false]);
  });

  it("turnover: a period of at most 366 days; no turns stay empty in the CSV", () => {
    expect([turnoverRangeError("2026-01-01", "2027-01-01"), turnoverRangeError("2026-01-01", "2027-01-02"), turnoverRangeError("2026-02-02", "2026-02-01"),
      turnoverRangeError("", "2026-01-01")]).toEqual([null, "kitchenAnalytics.range.tooLong", "kitchenAnalytics.range.backwards", "kitchenAnalytics.range.required"]);
    const column = turnoverCsvColumns((key) => key).find((entry) => entry.header === "inventoryAnalytics.turnover.col.turnover");
    expect([column.value({ turnover: null }), column.value({ turnover: "0.56" })]).toEqual([null, 0.56]);
  });

  it("CSV: plain numbers in the reading order, the status translated", () => {
    const t = (key) => key;
    const cogsHeaders = cogsCsvColumns(t).map((column) => column.header);
    expect(cogsHeaders.indexOf("inventoryAnalytics.cogs.col.opening")).toBeLessThan(cogsHeaders.indexOf("inventoryAnalytics.cogs.col.sold"));
    expect(cogsCsvColumns(t).find((column) => column.header === "inventoryAnalytics.cogs.col.sold").value({ values: { sold: "11.5" } })).toBe(11.5);
    const slow = slowStockCsvColumns(t);
    expect(slow[0].value({ status: "Dead" })).toBe("inventoryAnalytics.slow.status.Dead");
    expect(slow.map((column) => column.header)).not.toContain("inventoryAnalytics.coverage.col.daily");
  });
});
