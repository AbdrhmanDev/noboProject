import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// Inventory Phase 4.2: the menu engineering screen -- KPI tiles, the variants of the chosen menu category grouped by product with their
// class and the move since the previous period, what to do per class, the left-out variants with the reason, the category switch, and
// the empty state.
const state = vi.hoisted(() => ({ data: null, asked: [] }));
vi.mock("../../../components/AppLayout", () => ({ default: ({ children }) => children }));
vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ lang: "en", t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key) }),
}));
vi.mock("../../companies/context/CompanyContext", () => ({ useCompany: () => ({ currentCompanyId: "c" }) }));
vi.mock("../../branches/context/BranchContext", () => ({ useBranch: () => ({ currentBranchId: "b" }) }));
vi.mock("../api/inventoryAnalyticsApi", () => ({
  useMenuEngineering: (companyId, branchId, from, to) => {
    state.asked.push({ from, to });
    return { data: state.data, isLoading: false, isError: false };
  },
}));

import { InventoryAnalyticsPage } from "./InventoryAnalyticsPage";
import { groupByProduct, movement, variantLabel } from "../utils/menuEngineering";

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} disconnect() {} unobserve() {} };
});

const item = (overrides) => ({
  productVariantId: overrides.id, productId: overrides.productId ?? overrides.id, productName: overrides.product ?? overrides.id, variantName: overrides.variant ?? "Regular",
  quantity: 10, menuMixPercent: 25, netSales: 300, netCost: 100, averagePrice: 30, averageCost: 10, contributionMargin: 20, totalContributionMargin: 200,
  foodCostPercent: 33.33, isPopular: true, isHighMargin: true, class: "Star", previousClass: null, ...overrides,
});

const data = (overrides = {}) => ({
  fromDay: "2026-11-23", toDay: "2026-12-22", previousFromDay: "2026-10-24", previousToDay: "2026-11-22", timeZone: "Asia/Riyadh",
  netSales: 5000, netCost: 1600, totalContributionMargin: 3400, foodCostPercent: 32, classCounts: { Star: 2, Plowhorse: 1, Puzzle: 0, Dog: 1 },
  categories: [
    {
      categoryId: "mains", categoryName: "Mains", itemCount: 3, quantity: 60, netSales: 3000, totalContributionMargin: 2000, popularityThresholdPercent: 23.33,
      averageContributionMargin: 18.5,
      items: [
        item({ id: "burger-s", productId: "burger", product: "Burger", variant: "Small", totalContributionMargin: 300, class: "Plowhorse", previousClass: "Star" }),
        item({ id: "burger-l", productId: "burger", product: "Burger", variant: "Large", totalContributionMargin: 900 }),
        item({ id: "wrap", product: "Wrap", totalContributionMargin: 100, class: "Dog", previousClass: "Dog" }),
      ],
    },
    {
      categoryId: null, categoryName: null, itemCount: 1, quantity: 5, netSales: 50, totalContributionMargin: 40, popularityThresholdPercent: 70,
      averageContributionMargin: 8, items: [item({ id: "water", product: "Water", totalContributionMargin: 40 })],
    },
  ],
  excluded: [
    { productVariantId: "fries", productId: "fries", productName: "Fries", variantName: "Regular", categoryName: "Sides", quantity: 4, netSales: 40, reason: "CostMissing" },
    { productVariantId: "cola", productId: "cola", productName: "Cola", variantName: "Can", categoryName: "Drinks", quantity: 9, netSales: 45, reason: "NoRecipe" },
  ],
  ...overrides,
});

describe("menu engineering helpers", () => {
  it("groups variants under their product, products and variants by total margin", () => {
    const groups = groupByProduct(data().categories[0].items);
    expect(groups.map((group) => [group.productName, group.totalContributionMargin])).toEqual([["Burger", 1200], ["Wrap", 100]]);
    expect(groups[0].items.map((entry) => entry.variantName)).toEqual(["Large", "Small"]);
  });

  it("shows a move only when the class changed, and hides a variant name that says nothing", () => {
    expect(movement({ class: "Plowhorse", previousClass: "Star" })).toBe("Star");
    expect(movement({ class: "Dog", previousClass: "Dog" })).toBeNull();
    expect(movement({ class: "Dog", previousClass: null })).toBeNull();
    expect(variantLabel({ productName: "Wrap", variantName: "Regular" })).toBe("");
    expect(variantLabel({ productName: "Burger", variantName: "Large" })).toBe("Large");
  });
});

describe("InventoryAnalyticsPage", () => {
  afterEach(() => {
    cleanup();
    state.asked = [];
  });

  it("shows the KPIs, the first category's variants grouped by product with class and move, actions and left-out items", () => {
    state.data = data();
    render(<InventoryAnalyticsPage />);

    expect(screen.getByText("inventoryAnalytics.kpi.foodCost")).toBeTruthy();
    expect(screen.getByText("32.0%")).toBeTruthy();
    const table = screen.getByRole("table");
    const burger = table.querySelector('[data-product="Burger"]');
    expect(within(burger).getByText("Burger")).toBeTruthy();                                   // the product row
    expect([...burger.querySelectorAll("[data-variant]")].map((row) => row.getAttribute("data-variant"))).toEqual(["burger-l", "burger-s"]);
    const small = burger.querySelector('[data-variant="burger-s"]');
    expect(small.querySelector('[data-class="Plowhorse"]')).toBeTruthy();
    expect(within(small).getAllByText(/inventoryAnalytics.menu.was/).length).toBeGreaterThan(0);
    const wrap = table.querySelector('[data-variant="wrap"]');
    expect(within(wrap).getByText("Wrap")).toBeTruthy();                                       // one variant: the product name itself
    expect(within(wrap).queryByText(/inventoryAnalytics.menu.was/)).toBeNull();                // Dog -> Dog: no move
    expect(within(screen.getByTestId("menu-actions")).getByText("inventoryAnalytics.menu.class.Plowhorse.action")).toBeTruthy();
    const excluded = screen.getByTestId("menu-excluded");
    expect(within(excluded).getByText("inventoryAnalytics.menu.excluded.CostMissing")).toBeTruthy();
    expect(within(excluded).getByText("inventoryAnalytics.menu.excluded.NoRecipe")).toBeTruthy();
    expect(screen.getByText(/inventoryAnalytics.menu.thresholds/).textContent).toContain("23.3%");
  });

  it("switches to another menu category, the one without a category included", () => {
    state.data = data();
    render(<InventoryAnalyticsPage />);
    fireEvent.change(screen.getByLabelText("inventoryAnalytics.filter.category"), { target: { value: "" } });
    expect(screen.getByRole("table").querySelector('[data-variant="water"]')).toBeTruthy();
    expect(screen.getByRole("table").querySelector('[data-variant="wrap"]')).toBeNull();
  });

  it("asks for the last 30 days by default and 7 days on the preset", () => {
    state.data = data();
    render(<InventoryAnalyticsPage />);
    const days = ({ from, to }) => (new Date(to) - new Date(from)) / 86_400_000 + 1;
    expect(days(state.asked.at(-1))).toBe(30);
    fireEvent.click(screen.getByText("inventoryAnalytics.preset.7d"));
    expect(days(state.asked.at(-1))).toBe(7);
    fireEvent.click(screen.getByText("inventoryAnalytics.preset.90d"));
    expect(days(state.asked.at(-1))).toBe(90);
  });

  it("explains an empty period and still lists what was left out", () => {
    state.data = data({ categories: [], classCounts: { Star: 0, Plowhorse: 0, Puzzle: 0, Dog: 0 } });
    render(<InventoryAnalyticsPage />);
    expect(screen.getByTestId("menu-empty")).toBeTruthy();
    expect(within(screen.getByTestId("menu-excluded")).getByText("Fries")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });
});
