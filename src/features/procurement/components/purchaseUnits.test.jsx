import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ receipts: [], counted: [], unitSaves: [] }));

vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key), lang: "en" }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("../../companies/hooks/useCompanies", () => ({ useEntitlements: () => ({ hasApp: () => false }) }));
vi.mock("../../inventory/hooks/useInventory", () => ({ useOperationalInventoryLocations: () => ({ data: [], isLoading: false }) }));
vi.mock("../hooks/usePurchaseOrders", () => ({
  usePostPurchaseGoodsReceipt: () => ({ isPending: false, mutateAsync: async (body) => { state.receipts.push(body); return { grnNumber: 1 }; } }),
}));
vi.mock("../../inventory/api/inventoryItemUnitsApi", () => ({
  useItemUnits: () => ({
    data: { baseUnitSymbol: "ea", allowsFractionalQuantity: false, units: [
      { itemUnitId: "carton", name: "Carton", factorToBase: 24, isDefaultPurchaseUnit: true, isActive: true, isUsed: true },
      { itemUnitId: "tray", name: "Tray", factorToBase: 6, isDefaultPurchaseUnit: false, isActive: false, isUsed: false },
    ] },
    isLoading: false,
    isError: false,
  }),
  useItemUnitMutations: () => ({
    save: { isPending: false, mutate: (args, options) => { state.unitSaves.push(args); options?.onSuccess?.(); } },
    setActive: { isPending: false, mutate: vi.fn() },
    remove: { isPending: false, mutate: vi.fn() },
  }),
}));

import { toast } from "sonner";
import { PurchaseOrderLineEditor } from "./PurchaseOrderLineEditor";
import { GoodsReceiptDialog } from "./GoodsReceiptDialog";
import { purchaseLineInUnit, purchaseLineTotal } from "../utils/procurementFormatters";
import { CountQuantityCell } from "../../inventory/components/CountQuantityCell";
import { ItemPurchaseUnits } from "../../inventory/components/ItemPurchaseUnits";
import { toOrdersInput } from "../../inventory/utils/inventoryReorder";

afterEach(() => {
  cleanup();
  state.receipts = [];
  state.counted = [];
  state.unitSaves = [];
  vi.mocked(toast.error).mockClear();
});

const items = [{ inventoryItemId: "cola", code: "COLA", name: "Cola", baseUnitOfMeasure: { id: "ea", symbol: "ea" } }];
const unitsByItem = {
  cola: { baseUnitSymbol: "ea", allowsFractionalQuantity: false, units: [{ itemUnitId: "carton", name: "Carton", factorToBase: 24, isActive: true, isDefaultPurchaseUnit: true }] },
};

function Editor({ initial }) {
  const [lines, setLines] = useState(initial);
  return <PurchaseOrderLineEditor lines={lines} onChange={setLines} items={items} unitsByItem={unitsByItem} />;
}

describe("purchase order lines in purchase units", () => {
  it("3 cartons at 30.00: the line totals 90 and shows its base equivalent (72 ea at 1.25 a can)", () => {
    render(<Editor initial={[{ key: "1", inventoryItemId: "cola", purchaseUnitId: "carton", orderedQuantity: "3", unitCost: "30" }]} />);
    expect(screen.getByTestId("base-equivalent").textContent).toContain("= 72 ea @ 1.25");
    expect(purchaseLineTotal({ purchaseUnitId: "carton", orderedQuantity: "1", unitCost: "10" })).toBe(10);
    expect(purchaseLineTotal({ purchaseUnitId: "", orderedQuantity: "12", unitCost: "0.5" })).toBe(6);
    fireEvent.change(screen.getByLabelText("procurement.po.form.orderedQuantity"), { target: { value: "0.3" } });   // 7.2 cans
    expect(screen.getByText("inventory.units.wholeUnitsOnly")).toBeTruthy();
  });

  it("picking an item preselects its default purchase unit", () => {
    render(<Editor initial={[{ key: "1", inventoryItemId: "", purchaseUnitId: "", orderedQuantity: "", unitCost: "" }]} />);
    fireEvent.change(screen.getAllByRole("combobox")[0], { target: { value: "cola" } });
    expect(screen.getByLabelText("inventory.units.unit").value).toBe("carton");
  });
});

const cartonLine = {
  purchaseOrderLineId: "l1", inventoryItemId: "cola", inventoryItemCode: "COLA", inventoryItemName: "Cola", orderedQuantity: 48, unitCost: 1.25, receivedQuantity: 24,
  remainingQuantity: 24, lineTotal: 60, purchaseUnitId: "carton", purchaseUnitName: "Carton", conversionFactor: 24, purchaseQuantity: 2, purchaseUnitPrice: 30, baseUnitSymbol: "ea",
};

describe("receiving in the purchase order line's unit", () => {
  it("shows the line in cartons and sends cartons; more than what is left is refused", async () => {
    expect(purchaseLineInUnit(cartonLine)).toMatchObject({ unitName: "Carton", ordered: 2, received: 1, remaining: 1, price: 30 });
    render(<GoodsReceiptDialog companyId="c1" branchId="b1" purchaseOrder={{ purchaseOrderId: "po", lines: [cartonLine] }} onClose={() => {}} onSuccess={() => {}} />);
    const input = screen.getByLabelText("procurement.receipt.receiveNow Cola");
    fireEvent.change(input, { target: { value: "2" } });
    fireEvent.submit(input.closest("form"));
    expect(await screen.findByText(/procurement.receipt.form.exceedsRemaining/)).toBeTruthy();
    fireEvent.change(input, { target: { value: "1" } });
    fireEvent.submit(input.closest("form"));
    await vi.waitFor(() => expect(state.receipts).toHaveLength(1));
    expect(state.receipts[0].lines).toEqual([{ purchaseOrderLineId: "l1", receivedQuantity: 1 }]);
  });
});

describe("counting in a unit plus loose units", () => {
  it("3 cartons + 5 cans shows 77 and sends the unit, packs and loose", () => {
    const line = { inventoryItemId: "cola", name: "Cola", unitSymbol: "ea", allowsFractionalQuantity: false, countedQuantity: null };
    render(<CountQuantityCell companyId="c1" line={line} onCount={(entry) => state.counted.push(entry)} />);
    fireEvent.click(screen.getByLabelText("inventory.units.countByUnit Cola"));
    fireEvent.change(screen.getByLabelText("inventory.units.packs Cola"), { target: { value: "3" } });
    fireEvent.change(screen.getByLabelText("inventory.units.loose Cola"), { target: { value: "5" } });
    expect(screen.getByTestId("count-total").textContent).toBe("= 77 ea");
    fireEvent.blur(screen.getByLabelText("inventory.units.loose Cola"));
    expect(state.counted).toEqual([{ inventoryItemId: "cola", itemUnitId: "carton", unitQuantity: 3, looseQuantity: 5 }]);
    expect(screen.queryByText(/Tray/)).toBeNull();                                // an inactive unit is not offered
  });

  it("a line counted in a unit opens in that mode", () => {
    const line = { inventoryItemId: "cola", name: "Cola", unitSymbol: "ea", countedQuantity: 77, entryItemUnitId: "carton", entryUnitQuantity: 3, entryLooseQuantity: 5 };
    render(<CountQuantityCell companyId="c1" line={line} onCount={() => {}} />);
    expect(screen.getByLabelText("inventory.units.packs Cola").value).toBe("3");
  });
});

describe("reorder in purchase units", () => {
  it("a line with a default purchase unit is ordered in cartons at the carton price; others as before", () => {
    const groups = [{ supplierId: "s", lines: [
      { inventoryItemId: "cola", name: "Cola", suggestedQuantity: 72, unitCost: 1.25, purchaseUnitId: "carton", purchaseUnitName: "Carton", purchaseQuantity: 3, purchaseUnitPrice: 30 },
      { inventoryItemId: "salt", name: "Salt", suggestedQuantity: 2, unitCost: 0.8 },
    ] }];
    expect(toOrdersInput(groups, {}, {}).orders[0].lines).toEqual([
      { inventoryItemId: "cola", orderedQuantity: 3, unitCost: 30, purchaseUnitId: "carton" },
      { inventoryItemId: "salt", orderedQuantity: 2, unitCost: 0.8 },
    ]);
    expect(toOrdersInput(groups, { cola: "4" }, {}).orders[0].lines[0].orderedQuantity).toBe(4);
  });
});

describe("the item's purchase units", () => {
  it("lists them and, with Inventory.Configure, adds one (whole sizes only for whole-unit items)", () => {
    render(<ItemPurchaseUnits companyId="c1" itemId="cola" canConfigure />);
    expect(screen.getByText("1 Carton = 24 ea")).toBeTruthy();
    expect(screen.getAllByText("inventory.units.default").length).toBeGreaterThan(0);
    expect(screen.getByText("inventory.units.inactive")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("inventory.units.namePlaceholder"), { target: { value: "Pack" } });
    const factor = screen.getByText(/inventory.units.factor/).querySelector("input");
    fireEvent.change(factor, { target: { value: "1.5" } });
    fireEvent.click(screen.getByText("inventory.units.add"));
    expect(toast.error).toHaveBeenCalledWith("inventory.units.error.factor");
    fireEvent.change(factor, { target: { value: "6" } });
    fireEvent.click(screen.getByText("inventory.units.add"));
    expect(state.unitSaves).toEqual([{ unitId: null, body: { name: "Pack", factorToBase: 6, isDefaultPurchaseUnit: false } }]);
  });

  it("without Inventory.Configure the list is read-only", () => {
    render(<ItemPurchaseUnits companyId="c1" itemId="cola" canConfigure={false} />);
    expect(screen.queryByText("inventory.units.add")).toBeNull();
    expect(screen.queryByText("inventory.units.deactivate")).toBeNull();
  });
});
