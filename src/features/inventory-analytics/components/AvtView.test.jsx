import { cleanup, fireEvent, render as rtlRender, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// Inventory Phase 4.1: the AvT screen -- the gap tiles and the over-target warning, the guided check in its order, categories, items beyond
// tolerance only (or all), tolerance editing with Inventory.Configure (empty = inherit, bad input refused), the analytics settings, and the
// empty states.
const state = vi.hoisted(() => ({ data: null, canConfigure: false, sent: [], asked: [] }));
vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ lang: "en", t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key) }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../../companies/context/CompanyContext", () => ({ useCompany: () => ({ currentCompanyId: "c" }) }));
vi.mock("../../branches/context/BranchContext", () => ({ useBranch: () => ({ currentBranchId: "b" }) }));
vi.mock("../../companies/hooks/useCompanies", () => ({ useHasPermission: () => ({ hasPermission: state.canConfigure }) }));
vi.mock("../../inventory/api/inventoryPhase0Api", () => ({
  useInventorySettings: () => ({ data: { defaultVarianceTolerancePercent: 2, targetFoodCostPercent: 35, priceAlertPercent: 10 } }),
}));
vi.mock("../api/inventoryAnalyticsApi", () => {
  const mutation = (kind) => ({ isPending: false, mutate: (body, options) => { state.sent.push({ kind, body }); options?.onSuccess?.(); } });
  return {
    useAvt: (companyId, branchId, count) => { state.asked.push(count); return { data: state.data, isLoading: false, isError: false }; },
    useAvtMutations: () => ({ itemTolerance: mutation("item"), categoryTolerance: mutation("category"), settings: mutation("settings") }),
  };
});

import { toast } from "sonner";
import { AvtView } from "./AvtView";
import { parsePercent } from "../utils/avt";
import { MemoryRouter } from "react-router-dom";
// Report review item ب: the item names are links now.
const render = (ui, options) => rtlRender(<MemoryRouter>{ui}</MemoryRouter>, options);

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} disconnect() {} unobserve() {} };
});

const line = (overrides) => ({
  inventoryItemId: overrides.code, code: overrides.code, name: overrides.code, unitSymbol: "kg", categoryName: "Meat",
  theoreticalQuantity: 45, actualQuantity: 48, gapQuantity: 3, theoreticalValue: 900, actualValue: 960, gapValue: 60, wasteQuantity: 0, wasteValue: 0,
  manualAdjustmentValue: 0, unexplainedValue: 60, tolerancePercent: 2, toleranceSource: "Category", allowanceQuantity: 0.9, afterToleranceQuantity: 2.1,
  afterToleranceValue: 42, isFlagged: true, ...overrides,
});

const avt = (overrides = {}) => {
  const meat = line({ code: "MEAT" });
  const oil = line({ code: "OIL", gapQuantity: 0.5, afterToleranceQuantity: 0, afterToleranceValue: 0, isFlagged: false, toleranceSource: "Item", tolerancePercent: 5 });
  return {
    countId: "k2", countNumber: 2, fromUtc: "2026-12-01T08:00:00Z", toUtc: "2026-12-21T20:00:00Z",
    counts: [{ countId: "k2", number: 2, inventoryLocationId: "l", postedAtUtc: "2026-12-21T22:00:00Z" }, { countId: "k1", number: 1, inventoryLocationId: "l", postedAtUtc: "2026-12-01T10:00:00Z" }],
    netSales: 4000, theoreticalValue: 900, actualValue: 960, gapValue: 60, afterToleranceValue: 42, theoreticalPercent: 22.5, actualPercent: 24, gapPoints: 1.5,
    gapPercentOfTheoretical: 6.67, targetFoodCostPercent: 23,
    categories: [{ categoryId: "meat", categoryName: "Meat", categoryTolerancePercent: 2, theoreticalValue: 900, actualValue: 960, gapValue: 60, afterToleranceValue: 42, theoreticalPercent: 22.5, actualPercent: 24 }],
    lines: [meat, oil], topLeaks: [meat],
    checks: [
      { step: "RecipeAndPrice", key: "VariantsCostMissing", count: 0, value: null, examples: [] },
      { step: "RecipeAndPrice", key: "VariantsNoRecipe", count: 1, value: null, examples: ["Water"] },
      { step: "RecipeAndPrice", key: "UsedButNotInRecipes", count: 0, value: 0, examples: [] },
      { step: "Counts", key: "NotComparable", count: 0, value: null, examples: [] },
      { step: "Counts", key: "MoreThanExpected", count: 0, value: 0, examples: [] },
      { step: "PhysicalLoss", key: "LossWithoutWaste", count: 1, value: 42, examples: ["MEAT"] },
    ],
    notComparable: [],
    ...overrides,
  };
};

describe("parsePercent", () => {
  it("empty is null (inherit), up to 2 decimals is the number, anything else is refused", () => {
    expect(parsePercent("")).toBeNull();
    expect(parsePercent(" 2.5 ")).toBe(2.5);
    expect(parsePercent("3,25")).toBe(3.25);
    expect(parsePercent("1.234")).toBeUndefined();
    expect(parsePercent("-1")).toBeUndefined();
    expect(parsePercent("abc")).toBeUndefined();
  });
});

describe("AvtView", () => {
  afterEach(() => {
    cleanup();
    state.sent = [];
    state.asked = [];
    state.canConfigure = false;
    vi.mocked(toast.error).mockClear();
  });

  it("shows the gap three ways, warns above the target, and lists the checks in their order", () => {
    state.data = avt();
    render(<AvtView />);
    const tile = (key) => document.querySelector(`[data-kpi="inventoryAnalytics.avt.kpi.${key}"]`).textContent;
    expect(tile("theoretical")).toContain("22.5%");
    expect(tile("actual")).toContain("24.0%");
    expect(tile("points")).toContain("1.50");
    expect(tile("after")).toContain("42.00");
    expect(screen.getByTestId("avt-over-target").textContent).toContain("24.0%");
    const steps = [...screen.getByTestId("avt-checks").querySelectorAll("li[data-check]")].map((row) => row.getAttribute("data-check"));
    expect(steps).toEqual(["VariantsCostMissing", "VariantsNoRecipe", "UsedButNotInRecipes", "NotComparable", "MoreThanExpected", "LossWithoutWaste"]);
    expect(within(screen.getByTestId("avt-checks")).getByText("Water")).toBeTruthy();
    expect(screen.getByRole("table", { name: "inventoryAnalytics.avt.categories.title" }).querySelector('[data-category="Meat"]')).toBeTruthy();
  });

  it("shows only the items beyond tolerance, all of them when asked; read-only without Inventory.Configure", () => {
    state.data = avt();
    render(<AvtView />);
    const items = () => screen.getByRole("table", { name: "inventoryAnalytics.avt.items.title" });
    expect(items().querySelector('[data-item="MEAT"]')).toBeTruthy();
    expect(items().querySelector('[data-item="OIL"]')).toBeNull();
    fireEvent.click(screen.getByLabelText("inventoryAnalytics.avt.items.flaggedOnly"));
    expect(items().querySelector('[data-item="OIL"]')).toBeTruthy();
    expect(screen.queryByLabelText("inventoryAnalytics.avt.col.tolerance MEAT")).toBeNull();
    expect(screen.queryByTestId("avt-settings")).toBeNull();
  });

  it("with Inventory.Configure edits an item's and a category's tolerance (empty = inherit) and refuses bad input", () => {
    state.canConfigure = true;
    state.data = avt();
    render(<AvtView />);
    const meat = screen.getByLabelText("inventoryAnalytics.avt.col.tolerance MEAT");
    expect(meat.value).toBe("");                                   // inherits the category's 2%
    expect(meat.getAttribute("placeholder")).toBe("2.00");
    fireEvent.change(meat, { target: { value: "4.5" } });
    fireEvent.blur(meat);
    fireEvent.change(meat, { target: { value: "1.234" } });
    fireEvent.blur(meat);
    expect(toast.error).toHaveBeenCalledWith("inventoryAnalytics.avt.error.tolerance");
    const category = screen.getByLabelText("inventoryAnalytics.avt.col.tolerance Meat");
    fireEvent.change(category, { target: { value: "" } });
    fireEvent.blur(category);
    expect(state.sent).toEqual([
      { kind: "item", body: { itemId: "MEAT", percent: 4.5 } },
      { kind: "category", body: { categoryId: "meat", percent: null } },
    ]);
  });

  it("saves the analytics settings", () => {
    state.canConfigure = true;
    state.data = avt();
    render(<AvtView />);
    fireEvent.change(screen.getByLabelText("inventoryAnalytics.avt.settings.target"), { target: { value: "30" } });
    fireEvent.click(screen.getByText("inventoryAnalytics.avt.settings.save"));
    expect(state.sent).toEqual([{ kind: "settings", body: { defaultVarianceTolerancePercent: 2, targetFoodCostPercent: 30, priceAlertPercent: 10 } }]);
  });

  it("closes on another count when chosen", () => {
    state.data = avt();
    render(<AvtView />);
    fireEvent.change(screen.getByLabelText("inventoryAnalytics.avt.count"), { target: { value: "k1" } });
    expect(state.asked.at(-1)).toBe("k1");
  });

  it("explains when there is no posted count, or no item counted twice", () => {
    state.data = avt({ countId: null, counts: [], lines: [], categories: [], topLeaks: [], checks: [] });
    render(<AvtView />);
    expect(screen.getByTestId("avt-no-count")).toBeTruthy();
    cleanup();
    state.data = avt({ lines: [], categories: [], topLeaks: [] });
    render(<AvtView />);
    expect(screen.getByTestId("avt-no-lines")).toBeTruthy();
  });
});
