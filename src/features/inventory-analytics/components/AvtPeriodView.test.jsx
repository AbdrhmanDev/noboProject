import { cleanup, fireEvent, render as rtlRender, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// Item 9: AvT over a period -- the categories with waste / manual / unexplained, the top items by variance value with their ABC class, top 20
// or 50 and "high cost only" sent to the server, the empty state, and the CSV columns.
const state = vi.hoisted(() => ({ data: null, asked: [] }));
vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ lang: "en", t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key) }),
}));
vi.mock("../../companies/context/CompanyContext", () => ({ useCompany: () => ({ currentCompanyId: "c" }) }));
vi.mock("../../branches/context/BranchContext", () => ({ useBranch: () => ({ currentBranchId: "b" }) }));
vi.mock("../../../shared/utils/csv", () => ({ downloadCsv: vi.fn() }));
vi.mock("../api/inventoryAnalyticsApi", () => ({
  useAvtPeriod: (companyId, branchId, from, to, top, highCost, enabled) => {
    state.asked.push({ from, to, top, highCost, enabled });
    return { data: state.data, isLoading: false, isError: false };
  },
}));

import { downloadCsv } from "../../../shared/utils/csv";
import { AvtPeriodView } from "./AvtPeriodView";
import { AVT_TOPS, avtPeriodCsvColumns, periodRange } from "../utils/avt";
import { MemoryRouter } from "react-router-dom";
// Report review item ب: the item names are links now.
const render = (ui, options) => rtlRender(<MemoryRouter>{ui}</MemoryRouter>, options);

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} disconnect() {} unobserve() {} };
});
afterEach(() => {
  cleanup();
  state.data = null;
  state.asked = [];
  vi.mocked(downloadCsv).mockClear();
});

const item = (overrides) => ({
  inventoryItemId: overrides.code, code: overrides.code, name: overrides.code, unitSymbol: "kg", categoryId: "meat", categoryName: "Meat",
  theoreticalQuantity: 55, actualQuantity: 59, gapQuantity: 4, theoreticalValue: 1100, actualValue: 1180, gapValue: 80, wasteValue: 0, manualAdjustmentValue: 0,
  unexplainedValue: 80, afterToleranceValue: 58, gapPercentOfTheoretical: 7.27, shareOfTheoreticalPercent: 95.65, abc: "A", windows: 2, ...overrides,
});

const period = (overrides = {}) => ({
  fromDay: "2026-12-01", toDay: "2026-12-30", counts: [{ countId: "k1", number: 2, inventoryLocationId: "l", postedAtUtc: "2026-12-11T04:00:00Z" }],
  truncated: false, top: 20, highCostOnly: false, theoreticalValue: 1150, actualValue: 1232, gapValue: 82, wasteValue: 0, manualAdjustmentValue: 0,
  unexplainedValue: 82, afterToleranceValue: 59, gapPercentOfTheoretical: 7.13, itemCount: 2, highCostItemCount: 1, highCostTheoreticalValue: 1100,
  highCostGapValue: 80,
  categories: [
    { categoryId: "meat", categoryName: "Meat", itemCount: 1, highCostItemCount: 1, theoreticalValue: 1100, actualValue: 1180, gapValue: 80, wasteValue: 0,
      manualAdjustmentValue: 0, unexplainedValue: 80, afterToleranceValue: 58, gapPercentOfTheoretical: 7.27 },
    { categoryId: null, categoryName: null, itemCount: 1, highCostItemCount: 0, theoreticalValue: 50, actualValue: 52, gapValue: 2, wasteValue: 0,
      manualAdjustmentValue: 0, unexplainedValue: 2, afterToleranceValue: 1, gapPercentOfTheoretical: 4 },
  ],
  topItems: [item({ code: "MEAT" }), item({ code: "BUNS", categoryId: null, categoryName: null, gapValue: 2, abc: "C" })],
  notComparableCount: 3,
  ...overrides,
});

describe("AvtPeriodView", () => {
  it("shows the categories and the top items with their class, the high-cost count and the lines not compared", () => {
    state.data = period();
    render(<AvtPeriodView />);

    const categories = screen.getByRole("table", { name: "inventoryAnalytics.avtPeriod.categories.title" });
    expect(within(categories).getAllByRole("row")).toHaveLength(3);
    expect(within(categories).getByText("inventoryAnalytics.menu.noCategory")).toBeTruthy();
    const items = screen.getByRole("table", { name: 'inventoryAnalytics.avtPeriod.items.title {"count":20}' });
    const meat = items.querySelector('[data-item="MEAT"]');
    expect(meat.querySelector('[data-abc="A"]')).toBeTruthy();
    expect(within(meat).getAllByText("80.00")).toHaveLength(2);   // the variance value, all of it unexplained
    expect(items.querySelector('[data-item="BUNS"] [data-abc="C"]')).toBeTruthy();
    expect(screen.getByText('inventoryAnalytics.avtPeriod.kpi.highCostValue {"count":1,"total":2}')).toBeTruthy();
    expect(screen.getByText('inventoryAnalytics.avtPeriod.notComparable {"count":3}')).toBeTruthy();
  });

  it("asks for the top 20 by default, then 50 and class A only", () => {
    state.data = period();
    render(<AvtPeriodView />);
    expect(state.asked.at(-1)).toMatchObject({ top: 20, highCost: false, enabled: true });

    fireEvent.click(screen.getByRole("button", { name: 'inventoryAnalytics.avtPeriod.topN {"count":50}' }));
    expect(state.asked.at(-1)).toMatchObject({ top: 50, highCost: false });
    fireEvent.click(screen.getByRole("checkbox", { name: "inventoryAnalytics.avtPeriod.highCostOnly" }));
    expect(state.asked.at(-1)).toMatchObject({ top: 50, highCost: true });
  });

  it("exports the top items as CSV", () => {
    state.data = period();
    render(<AvtPeriodView />);
    fireEvent.click(screen.getByRole("button", { name: "inventoryAnalytics.avtPeriod.csv" }));

    const [name, columns, rows] = vi.mocked(downloadCsv).mock.calls[0];
    expect(name).toBe("avt-2026-12-01-2026-12-30");
    expect(rows.map((row) => row.code)).toEqual(["MEAT", "BUNS"]);
    expect(columns).toHaveLength(16);
  });

  it("without a posted count in the period it says so; too many counts are flagged", () => {
    state.data = period({ counts: [], topItems: [], categories: [] });
    render(<AvtPeriodView />);
    expect(screen.getByTestId("avt-period-empty")).toBeTruthy();
    cleanup();

    state.data = period({ truncated: true });
    render(<AvtPeriodView />);
    expect(screen.getByTestId("avt-period-truncated")).toBeTruthy();
  });
});

describe("avt period helpers", () => {
  it("presets end today; 90 days stays within the server's 92", () => {
    const today = new Date(2026, 11, 28);
    expect(periodRange("7d", today)).toEqual({ from: "2026-12-22", to: "2026-12-28" });
    expect(periodRange("30d", today)).toEqual({ from: "2026-11-29", to: "2026-12-28" });
    expect(periodRange("90d", today)).toEqual({ from: "2026-09-30", to: "2026-12-28" });
    expect(AVT_TOPS).toEqual([20, 50]);
  });

  it("the CSV keeps numbers as numbers and an empty percent empty", () => {
    const columns = avtPeriodCsvColumns((key) => key);
    const row = item({ code: "MEAT", gapPercentOfTheoretical: null });
    const byHeader = Object.fromEntries(columns.map((column) => [column.header, column.value(row)]));
    expect(byHeader["inventoryAnalytics.avtPeriod.col.gapValue"]).toBe(80);
    expect(byHeader["inventoryAnalytics.avtPeriod.col.gapPercent"]).toBe("");
    expect(byHeader["inventoryAnalytics.avtPeriod.col.abc"]).toBe("A");
  });
});
