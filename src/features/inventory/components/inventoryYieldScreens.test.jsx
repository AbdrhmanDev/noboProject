import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ componentSaves: [], yieldSaves: [], card: null }));

vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key), lang: "en" }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("../../catalog/hooks/useCatalog", () => ({
  useActiveUnitsOfMeasure: () => ({ data: [
    { id: "kg", symbol: "kg", dimension: "Mass", toReferenceFactor: 1, allowsFractionalQuantity: true },
    { id: "g", symbol: "g", dimension: "Mass", toReferenceFactor: 0.001, allowsFractionalQuantity: true },
    { id: "ea", symbol: "ea", dimension: "Count", toReferenceFactor: null, allowsFractionalQuantity: false },
  ] }),
}));
vi.mock("./ProductVariantPicker", () => ({
  ProductVariantPicker: ({ onVariantChange }) => <button type="button" onClick={() => onVariantChange("v1")}>pick</button>,
}));
vi.mock("../hooks/useInventory", () => ({
  useActiveInventoryItems: () => ({ data: [
    { inventoryItemId: "onion", name: "Onion", baseUnitOfMeasure: { id: "kg", symbol: "kg" } },
    { inventoryItemId: "bun", name: "Bun", baseUnitOfMeasure: { id: "ea", symbol: "ea" } },
  ], isLoading: false }),
  useProductVariantInventoryConsumption: () => ({
    data: { productVariantId: "v1", components: [
      { inventoryItemId: "onion", code: "ONION", name: "Onion", quantityPerSalesUnit: 0.05, baseUnitOfMeasure: { id: "kg", symbol: "kg", allowsFractionalQuantity: true },
        yieldPercentOverride: null, itemYieldPercent: 90 },
      { inventoryItemId: "bun", code: "BUN", name: "Bun", quantityPerSalesUnit: 1, baseUnitOfMeasure: { id: "ea", symbol: "ea", allowsFractionalQuantity: false },
        yieldPercentOverride: null, itemYieldPercent: 100 },
    ] },
    isLoading: false, isError: false, refetch: vi.fn(),
  }),
  useSetProductVariantInventoryComponent: () => ({ isPending: false, mutateAsync: async (args) => state.componentSaves.push(args) }),
  useRemoveProductVariantInventoryComponent: () => ({ isPending: false, mutateAsync: vi.fn() }),
}));
vi.mock("../api/inventoryPhase1Api", async (importOriginal) => ({
  ...(await importOriginal()),
  useItemCard: () => ({ data: state.card, isLoading: false, isError: false }),
  usePurchasePrices: () => ({ data: null, isLoading: false, isError: false }),
  useSetStandardCost: () => ({ isPending: false, mutate: vi.fn() }),
  useSetYield: () => ({ isPending: false, mutate: (args, options) => { state.yieldSaves.push(args); options?.onSuccess?.(); } }),
}));

import { toast } from "sonner";
import { VariantConsumptionPanel } from "./VariantConsumptionPanel";
import { InventoryItemForm } from "./InventoryItemForm";

afterEach(() => {
  cleanup();
  state.componentSaves = [];
  state.yieldSaves = [];
  vi.mocked(toast.error).mockClear();
});

describe("recipe lines with yield", () => {
  it("shows net and gross side by side with the item's yield; an override is saved with the quantity, empty means the item's", async () => {
    render(<VariantConsumptionPanel companyId="c1" canView canConfigure />);
    fireEvent.click(screen.getByText("pick"));
    expect(screen.getByText("0.055556")).toBeTruthy();                // 0.05 kg net at 90 % -> 0.055556 kg out of stock
    expect(screen.getByText("(90%)")).toBeTruthy();

    const override = screen.getByLabelText("inventory.yield.override Onion");
    expect(override.getAttribute("placeholder")).toBe("90");
    fireEvent.change(override, { target: { value: "80" } });
    fireEvent.blur(override);
    await vi.waitFor(() => expect(state.componentSaves).toHaveLength(1));
    expect(state.componentSaves[0]).toEqual({ inventoryItemId: "onion", payload: { quantityPerSalesUnit: 0.05, yieldPercentOverride: 80, entryUnitOfMeasureId: null, entryQuantity: null } });

    // A whole-unit item keeps 100 %: its override is disabled, and it shows only the net.
    expect(screen.getByLabelText("inventory.yield.override Bun").disabled).toBe(true);
  });

  it("an invalid override is refused on the screen and nothing is saved", async () => {
    render(<VariantConsumptionPanel companyId="c1" canView canConfigure />);
    fireEvent.click(screen.getByText("pick"));
    const override = screen.getByLabelText("inventory.yield.override Onion");
    fireEvent.change(override, { target: { value: "120" } });
    fireEvent.blur(override);
    expect(await screen.findByText("inventory.yield.invalid")).toBeTruthy();
    expect(state.componentSaves).toHaveLength(0);
  });
});

describe("recipe lines in another unit of the same kind", () => {
  it("150 g for an item kept in kg is saved as 0.15 kg with the entry kept; whole-unit items offer no other unit", async () => {
    render(<VariantConsumptionPanel companyId="c1" canView canConfigure />);
    fireEvent.click(screen.getByText("pick"));
    expect(screen.queryByLabelText("inventory.units.entryUnit Bun")).toBeNull();   // ea converts to nothing else
    const onionUnit = screen.getByLabelText("inventory.units.entryUnit Onion");
    expect([...onionUnit.options].map((option) => option.value)).toEqual(["kg", "g"]);

    fireEvent.change(screen.getByLabelText("inventory.variantConsumption.field.quantityPerSalesUnit Onion"), { target: { value: "150" } });
    fireEvent.change(onionUnit, { target: { value: "g" } });
    await vi.waitFor(() => expect(state.componentSaves).toHaveLength(1));
    expect(state.componentSaves[0]).toEqual({ inventoryItemId: "onion",
      payload: { quantityPerSalesUnit: 0.15, yieldPercentOverride: null, entryUnitOfMeasureId: "g", entryQuantity: 150 } });
  });
});

describe("item form yield", () => {
  const card = (item) => ({
    item: { inventoryItemId: "onion", code: "ONION", name: "Onion", unitSymbol: "kg", classification: "Raw", status: "Active", standardCost: null, ...item },
    inventoryLocationId: "loc", onHandQuantity: 0, stockValue: 0, averageUnitCost: 0, isCosted: false, fromUtc: "", toUtc: "",
    openingQuantity: 0, openingValue: 0, closingQuantity: 0, closingValue: 0, isTruncated: false, lines: [],
  });

  it("edits the yield with Inventory.Configure and refuses a value out of 1-100", () => {
    state.card = card({ yieldPercent: 90, allowsFractionalQuantity: true });
    render(<InventoryItemForm companyId="c1" branchId="b1" itemId="onion" locationId="loc" canConfigure />);
    expect(screen.getByText("90.00%")).toBeTruthy();
    fireEvent.click(screen.getAllByText("inventory.phase1.edit")[1]);
    const input = screen.getByRole("textbox", { name: "inventory.yield.label" });
    fireEvent.change(input, { target: { value: "0.5" } });
    fireEvent.click(screen.getByText("inventory.phase1.save"));
    expect(toast.error).toHaveBeenCalledWith("inventory.yield.invalid");
    fireEvent.change(input, { target: { value: "87.5" } });
    fireEvent.click(screen.getByText("inventory.phase1.save"));
    expect(state.yieldSaves).toEqual([{ itemId: "onion", yieldPercent: 87.5 }]);
  });

  it("a whole-unit item keeps 100 % and cannot be edited", () => {
    state.card = card({ unitSymbol: "ea", yieldPercent: 100, allowsFractionalQuantity: false });
    render(<InventoryItemForm companyId="c1" branchId="b1" itemId="onion" locationId="loc" canConfigure />);
    expect(screen.getByText("inventory.yield.wholeUnitsNote")).toBeTruthy();
    expect(screen.getAllByText("inventory.phase1.edit")).toHaveLength(1);   // the standard cost only
  });
});
