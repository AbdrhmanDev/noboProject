import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ suggestions: null, rules: [], orders: [], saved: [] }));

vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key), lang: "en" }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("../api/inventoryCountsApi", async (importOriginal) => ({
  ...(await importOriginal()),
  useCountOptions: () => ({
    data: { locations: [{ inventoryLocationId: "main", code: "MAIN", name: "Main store", isDefault: true }, { inventoryLocationId: "fridge", code: "FRIDGE", name: "Kitchen fridge", isDefault: false }], items: [] },
    isLoading: false,
  }),
}));
vi.mock("../api/inventoryReorderApi", async (importOriginal) => ({
  ...(await importOriginal()),
  useReorderSuggestions: () => ({ data: state.suggestions, isLoading: false, isError: false }),
  useReorderRules: () => ({ data: state.rules, isLoading: false, isError: false }),
  useReorderMutation: (_c, _b, run) => ({ isPending: false, mutate: (args, options) => Promise.resolve(run(args)).then((result) => options?.onSuccess?.(result)) }),
  inventoryReorderApi: {
    createOrders: async (_c, _b, orders) => {
      state.orders.push(orders);
      return orders.map((order, index) => ({ supplierId: order.supplierId, purchaseOrderId: `po${index}`, number: 100 + index }));
    },
    saveRules: async (_c, _b, location, rules) => {
      state.saved.push({ location, rules });
      return state.rules;
    },
  },
}));

import { toast } from "sonner";
import { InventoryReorderView } from "./InventoryReorderViews";
import { toOrdersInput, toRulesInput } from "../utils/inventoryReorder";

const line = (patch = {}) => ({
  inventoryItemId: "flour", code: "FLOUR", name: "Flour", unitSymbol: "kg", quantityOnHand: 12, minQuantity: 20, parQuantity: 50, openPurchaseQuantity: 10,
  draftPurchaseQuantity: 7, orderMultiple: 25, suggestedQuantity: 50, unitCost: 2.1, costSource: "LastPurchase", value: 105, ...patch,
});
const renderView = (props = {}) =>
  render(
    <MemoryRouter>
      <InventoryReorderView companyId="c1" branchId="b1" canConfigure canPurchase currencyCode="SAR" {...props} />
    </MemoryRouter>,
  );

beforeEach(() => {
  state.orders = [];
  state.saved = [];
  vi.mocked(toast.error).mockClear();
  state.suggestions = {
    receivingLocationId: "main",
    receivingLocationName: "Main store",
    groups: [
      { supplierId: "mill", supplierName: "Golden Mill", supplierSuspended: false, total: 105, lines: [line()] },
      { supplierId: "dairy", supplierName: "Fresh Dairy", supplierSuspended: false, total: 25, lines: [line({ inventoryItemId: "eggs", code: "EGGS", name: "Eggs", unitSymbol: "ea", orderMultiple: null, suggestedQuantity: 50, unitCost: 0.5, value: 25, draftPurchaseQuantity: 0 })] },
      { supplierId: null, supplierName: null, supplierSuspended: false, total: 7.2, lines: [line({ inventoryItemId: "salt", code: "SALT", name: "Salt", suggestedQuantity: 9, unitCost: 0.8, costSource: "StandardCost", value: 7.2, orderMultiple: null, draftPurchaseQuantity: 0 })] },
    ],
    belowMinElsewhere: [{ inventoryLocationId: "fridge", locationName: "Kitchen fridge", isDefaultLocation: false, inventoryItemId: "cream", code: "CREAM", name: "Cream", unitSymbol: "kg", quantityOnHand: 1, minQuantity: 3, parQuantity: 6 }],
  };
  state.rules = [
    { inventoryItemId: "flour", code: "FLOUR", name: "Flour", unitSymbol: "kg", allowsFractionalQuantity: true, quantityOnHand: 12, minQuantity: 20, parQuantity: 50 },
    { inventoryItemId: "eggs", code: "EGGS", name: "Eggs", unitSymbol: "ea", allowsFractionalQuantity: false, quantityOnHand: 40, minQuantity: null, parQuantity: null },
  ];
});
afterEach(cleanup);

describe("suggested purchase", () => {
  it("groups by supplier, shows what is on order (drafts apart) and the cost source; other locations below min are an alert only", () => {
    renderView();
    expect(screen.getByRole("region", { name: "Golden Mill" })).toBeTruthy();
    expect(screen.getByText(/\+7 inventory\.reorder\.draft/)).toBeTruthy();
    expect(screen.getByText("inventory.reorder.costSource.StandardCost")).toBeTruthy();
    const none = screen.getByRole("region", { name: "inventory.reorder.noSupplier" });
    expect(within(none).getByLabelText("inventory.reorder.suggested Salt").disabled).toBe(true);
    const elsewhere = screen.getByRole("region", { name: "inventory.reorder.elsewhereTitle" });
    expect(within(elsewhere).getByText("Cream")).toBeTruthy();
    expect(within(elsewhere).getByText("Kitchen fridge")).toBeTruthy();
  });

  it("creates one draft order per supplier with the edited quantities, leaving out unticked lines and the no-supplier group", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderView();
    fireEvent.change(screen.getByLabelText("inventory.reorder.suggested Flour"), { target: { value: "75" } });
    fireEvent.click(screen.getByLabelText("inventory.reorder.include Eggs"));
    fireEvent.click(screen.getByText("inventory.reorder.createOrders").closest("button"));
    await vi.waitFor(() => expect(state.orders).toHaveLength(1));
    expect(state.orders[0]).toEqual([{ supplierId: "mill", lines: [{ inventoryItemId: "flour", orderedQuantity: 75, unitCost: 2.1 }] }]);
    expect(await screen.findByText("PO-100")).toBeTruthy();
  });

  it("without Purchases.Manage the orders cannot be created", () => {
    renderView({ canPurchase: false });
    expect(screen.getByText("inventory.reorder.createOrders").closest("button").disabled).toBe(true);
  });
});

describe("reorder rules", () => {
  const openRules = () => {
    renderView();
    fireEvent.click(screen.getByText("inventory.reorder.views.rules").closest("button"));
  };

  it("par below min is stopped before sending; a valid change is saved for the chosen location", async () => {
    openRules();
    expect(screen.getByText("inventory.reorder.rulesHintReceiving")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("inventory.reorder.par Flour"), { target: { value: "10" } });
    fireEvent.click(screen.getByText("inventory.phase1.save").closest("button"));
    expect(toast.error).toHaveBeenCalledWith('inventory.reorder.parBelowMin {"item":"Flour"}');
    expect(state.saved).toEqual([]);

    fireEvent.change(screen.getByLabelText("inventory.reorder.par Flour"), { target: { value: "60" } });
    fireEvent.change(screen.getByLabelText("inventory.reorder.min Eggs"), { target: { value: "24" } });
    fireEvent.change(screen.getByLabelText("inventory.reorder.par Eggs"), { target: { value: "48" } });
    fireEvent.click(screen.getByText("inventory.phase1.save").closest("button"));
    await vi.waitFor(() => expect(state.saved).toHaveLength(1));
    expect(state.saved[0]).toEqual({ location: "main", rules: [{ inventoryItemId: "flour", minQuantity: 20, parQuantity: 60 }, { inventoryItemId: "eggs", minQuantity: 24, parQuantity: 48 }] });
  });

  it("another location's rules are alert-only (the hint says so)", () => {
    openRules();
    fireEvent.change(screen.getByLabelText("inventory.overview.location"), { target: { value: "fridge" } });
    expect(screen.getByText("inventory.reorder.rulesHintOther")).toBeTruthy();
  });
});

describe("reorder input rules", () => {
  const rows = [{ inventoryItemId: "eggs", name: "Eggs", allowsFractionalQuantity: false, minQuantity: 10, parQuantity: 20 }];
  it("rules: both empty removes the rule; whole units for whole-unit items; par at least min", () => {
    expect(toRulesInput(rows, { eggs: { min: "", par: "" } }).rules).toEqual([{ inventoryItemId: "eggs", minQuantity: null, parQuantity: null }]);
    expect(toRulesInput(rows, { eggs: { min: "1.5" } }).error).toBe("inventory.reorder.levelsInvalid");
    expect(toRulesInput(rows, { eggs: { par: "5" } }).error).toBe("inventory.reorder.parBelowMin");
    expect(toRulesInput(rows, {}).rules).toEqual([]);
  });

  it("orders: only supplier groups, ticked lines, quantities above zero", () => {
    const groups = [{ supplierId: "s", lines: [{ inventoryItemId: "a", name: "A", suggestedQuantity: 5, unitCost: 1 }] }, { supplierId: null, lines: [{ inventoryItemId: "b", name: "B", suggestedQuantity: 2, unitCost: 1 }] }];
    expect(toOrdersInput(groups, {}, {}).orders).toEqual([{ supplierId: "s", lines: [{ inventoryItemId: "a", orderedQuantity: 5, unitCost: 1 }] }]);
    expect(toOrdersInput(groups, { a: "0" }, {}).error).toBe("inventory.reorder.quantityInvalid");
    expect(toOrdersInput(groups, {}, { a: true }).error).toBe("inventory.reorder.nothingToOrder");
  });
});
