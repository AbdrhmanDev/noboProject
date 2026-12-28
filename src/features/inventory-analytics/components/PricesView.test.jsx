import { cleanup, fireEvent, render as rtlRender, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// Inventory Phase 4.3: the prices screen -- movers with the alert mark and their menu effect, this branch / all branches (and the message
// when all branches is refused), the food cost against the max (edited with Inventory.Configure, bad input refused), and the helpers.
const state = vi.hoisted(() => ({ movers: null, moversError: null, limits: null, canConfigure: false, asked: [], sent: [] }));
vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ lang: "en", t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key) }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../../companies/context/CompanyContext", () => ({ useCompany: () => ({ currentCompanyId: "c" }) }));
vi.mock("../../branches/context/BranchContext", () => ({ useBranch: () => ({ currentBranchId: "b" }) }));
vi.mock("../../companies/hooks/useCompanies", () => ({ useHasPermission: () => ({ hasPermission: state.canConfigure }) }));
vi.mock("../api/inventoryAnalyticsApi", () => ({
  usePriceMovers: (companyId, branchId, all, from, to) => {
    state.asked.push({ all, from, to });
    return { data: state.moversError ? undefined : state.movers, isLoading: false, isError: Boolean(state.moversError), error: state.moversError };
  },
  useFoodCostLimits: () => ({ data: state.limits, isLoading: false, isError: false }),
  useRecipeCostHistory: () => ({ data: undefined, isLoading: false, isError: false }),
  useMaxFoodCostMutation: () => ({ isPending: false, mutate: (body) => state.sent.push(body) }),
}));

import { toast } from "sonner";
import { PricesView } from "./PricesView";
import { initialTab, lastDays, maxCostLine, variantName } from "../utils/prices";
import { MemoryRouter } from "react-router-dom";
// Report review item ب: the item names are links now.
const render = (ui, options) => rtlRender(<MemoryRouter>{ui}</MemoryRouter>, options);

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} disconnect() {} unobserve() {} };
});

const mover = (overrides) => ({
  inventoryItemId: overrides.code, code: overrides.code, name: overrides.code, unitSymbol: "kg", receiptCount: 1, quantityBought: 10, lastPrice: 5.9,
  lastReceivedAtUtc: "2026-12-20T09:00:00Z", previousPrice: 5, changePercent: 18, averagePrice: 5.9, vsAveragePercent: 0, minPrice: 5.9, maxPrice: 5.9, impact: 9,
  isAlert: true, affectedVariantCount: 6, averageVariantCostChange: 0.18, affectedVariants: [], ...overrides,
});

const movers = () => ({
  fromDay: "2026-11-23", toDay: "2026-12-22", allBranches: false, priceAlertPercent: 10, totalImpact: 49,
  items: [mover({ code: "FLOUR", changePercent: 9.52, impact: 40, isAlert: false, affectedVariantCount: 0, averageVariantCostChange: null }), mover({ code: "ONION" })],
});

const limits = () => ({
  targetFoodCostPercent: 35,
  variants: [
    { productVariantId: "burger", productName: "Burger", variantName: "Regular", netPrice: 20, recipeCost: 8, costMissing: false, foodCostPercent: 40, maxFoodCostPercent: 35, isOver: true },
    { productVariantId: "wrap", productName: "Wrap", variantName: "Large", netPrice: 20, recipeCost: 4, costMissing: false, foodCostPercent: 20, maxFoodCostPercent: null, isOver: false },
  ],
});

describe("price helpers", () => {
  it("the max line is max % of the net price; names; the last n days; the tab from the address", () => {
    expect(maxCostLine({ maxFoodCostPercent: 35, netPrice: 20 })).toBe(7);
    expect(maxCostLine({ maxFoodCostPercent: null, netPrice: 20 })).toBeNull();
    expect(variantName({ productName: "Wrap", variantName: "Large" })).toBe("Wrap · Large");
    expect(variantName({ productName: "Burger", variantName: "Regular" })).toBe("Burger");
    expect(lastDays(90, new Date(2026, 11, 22))).toEqual({ from: "2026-09-24", to: "2026-12-22" });
    expect(initialTab(["menu", "avt", "prices"], { hash: "#/inventory/analytics?tab=prices", search: "" })).toBe("prices");
    expect(initialTab(["menu", "avt", "prices"], { hash: "#/inventory/analytics?tab=nope", search: "" })).toBe("menu");
  });
});

describe("PricesView", () => {
  afterEach(() => {
    cleanup();
    Object.assign(state, { movers: null, moversError: null, limits: null, canConfigure: false, asked: [], sent: [] });
    vi.mocked(toast.error).mockClear();
  });

  it("lists the movers with the alert mark and their menu effect, and the items over their max", () => {
    state.movers = movers();
    state.limits = limits();
    render(<PricesView />);
    const table = screen.getByRole("table", { name: "inventoryAnalytics.prices.movers.title" });
    const onion = table.querySelector('[data-item="ONION"]');
    expect(onion.querySelector('[aria-label="inventoryAnalytics.prices.alert"]')).toBeTruthy();
    expect(onion.textContent).toContain("+18.0%");
    expect(onion.textContent).toContain('inventoryAnalytics.prices.affected {"count":6,"change":"0.18"}');
    expect(table.querySelector('[data-item="FLOUR"] [aria-label="inventoryAnalytics.prices.alert"]')).toBeNull();
    const limitsTable = screen.getByRole("table", { name: "inventoryAnalytics.prices.limits.title" });
    expect(limitsTable.querySelector('[data-variant="burger"] [aria-label="inventoryAnalytics.prices.overMax"]')).toBeTruthy();
    expect(screen.queryByLabelText("inventoryAnalytics.prices.col.max Burger")).toBeNull();          // read-only without Inventory.Configure
  });

  it("asks for every branch when chosen, and explains a refusal", () => {
    state.movers = movers();
    render(<PricesView />);
    expect(state.asked.at(-1).all).toBe(false);
    fireEvent.change(screen.getByLabelText("inventoryAnalytics.prices.scope"), { target: { value: "all" } });
    expect(state.asked.at(-1).all).toBe(true);
    cleanup();
    state.moversError = { response: { data: { errors: [{ code: "PriceMovers.AllBranchesDenied" }] } } };
    render(<PricesView />);
    expect(screen.getByTestId("price-denied")).toBeTruthy();
  });

  it("with Inventory.Configure sets a max (empty removes it) and refuses 0 or over 100", () => {
    state.canConfigure = true;
    state.movers = movers();
    state.limits = limits();
    render(<PricesView />);
    const wrap = screen.getByLabelText("inventoryAnalytics.prices.col.max Wrap · Large");
    fireEvent.change(wrap, { target: { value: "30" } });
    fireEvent.blur(wrap);
    fireEvent.change(wrap, { target: { value: "0" } });
    fireEvent.blur(wrap);
    expect(toast.error).toHaveBeenCalledWith("inventoryAnalytics.prices.error.max");
    const burger = screen.getByLabelText("inventoryAnalytics.prices.col.max Burger");
    fireEvent.change(burger, { target: { value: "" } });
    fireEvent.blur(burger);
    expect(state.sent).toEqual([{ variantId: "wrap", percent: 30 }, { variantId: "burger", percent: null }]);
  });
});
