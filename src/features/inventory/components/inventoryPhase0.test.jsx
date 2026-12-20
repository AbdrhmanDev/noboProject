import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  stock: [],
  settings: { negativeStockPolicy: "Allow", isDefault: true },
  updates: [],
  overrides: [],
  refunds: [],
}));

vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key), lang: "ar" }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../hooks/useInventory", () => ({
  useActiveInventoryItems: () => ({ data: [] }),
  useInventoryLocations: () => ({ data: [{ inventoryLocationId: "loc", name: "Main", code: "MAIN", isDefault: true, status: "Active" }], isLoading: false }),
  useOperationalInventoryLocations: () => ({ data: [] }),
  useInventoryLocationStock: () => ({ data: { items: state.stock }, isLoading: false, isError: false, refetch: vi.fn() }),
}));
vi.mock("../api/inventoryPhase0Api", async (importOriginal) => ({
  ...(await importOriginal()),
  useInventorySettings: () => ({ data: state.settings }),
  useUpdateInventorySettings: () => ({ isPending: false, mutate: (policy, options) => { state.updates.push(policy); options?.onSuccess?.(); } }),
  useRefundDispositions: () => ({ data: { items: state.refunds, totalPages: 1, pageNumber: 1 }, isError: false }),
  useOverrideRefund: () => ({ isPending: false, mutate: (body) => state.overrides.push(body) }),
  useResaleSuggestions: () => ({ data: [] }),
  useSetClassification: () => ({ isPending: false, mutate: vi.fn() }),
}));

import { StockPanel } from "./StockPanel";
import { InventoryRefundsPanel, InventorySettingsPanel } from "./InventoryPhase0Panels";
import { inventoryErrorMessage } from "../utils/inventoryErrors";

afterEach(cleanup);

const item = (id, name, quantityOnHand) => ({ inventoryItemId: id, itemCode: id.toUpperCase(), itemName: name, code: id.toUpperCase(), name, quantityOnHand, baseUnitOfMeasure: { symbol: "ea", name: "Each" }, unitSymbol: "ea" });

describe("negative stock (default: selling never blocked)", () => {
  it("the inventory page alerts when items are below zero, and one click shows them", () => {
    state.stock = [item("cola", "Cola", -3), item("bun", "Bun", -0.5), item("rice", "Rice", 0), item("oil", "Oil", 4)];
    render(<StockPanel companyId="c1" branchId="b1" canView canAdjust={false} notify={() => {}} />);
    const alert = screen.getByTestId("negative-stock-alert");
    expect(alert.getAttribute("role")).toBe("alert");
    expect(alert.textContent).toContain('inventory.stock.negativeAlert {"count":2}');
    fireEvent.click(screen.getByText("inventory.stock.showNegative"));
    expect(screen.queryByText("inventory.stock.showNegative")).toBeNull(); // filter applied
  });

  it("no alert when nothing is below zero", () => {
    state.stock = [item("rice", "Rice", 0), item("oil", "Oil", 4)];
    render(<StockPanel companyId="c1" branchId="b1" canView canAdjust={false} notify={() => {}} />);
    expect(screen.queryByTestId("negative-stock-alert")).toBeNull();
  });

  it("a company that blocks gets a clear translated message at the POS, not the server's English", () => {
    const t = (key) => `t:${key}`;
    expect(inventoryErrorMessage("Inventory.InsufficientStock", t)).toBe("t:pos.error.insufficientStock");
    expect(inventoryErrorMessage("Something.Else", t)).toBeNull();
  });
});

describe("settings", () => {
  it("Allow is the default; choosing Block saves it", () => {
    state.settings = { negativeStockPolicy: "Allow", isDefault: true };
    state.updates = [];
    render(<InventorySettingsPanel companyId="c1" canConfigure />);
    const [allow, block] = screen.getAllByRole("radio");
    expect(allow.checked).toBe(true);
    expect(screen.getByText("inventory.settings.default")).toBeTruthy();
    fireEvent.click(block);
    fireEvent.click(screen.getByText("inventory.settings.save"));
    expect(state.updates).toEqual(["Block"]);
  });

  it("read-only without Inventory.Configure", () => {
    render(<InventorySettingsPanel companyId="c1" canConfigure={false} />);
    expect(screen.getAllByRole("radio").every((radio) => radio.disabled)).toBe(true);
    expect(screen.getByText("inventory.settings.readOnly")).toBeTruthy();
  });
});

describe("refund records", () => {
  const row = (id, disposition, overridden = false) => ({
    dispositionId: id, createdAtUtc: "2026-12-20T10:00:00Z", creditNoteId: "cn", creditNoteNumber: "CN-1", salesOrderId: "o", orderNumber: "ORD-7",
    inventoryItemId: "i", itemCode: "COLA", itemName: "Cola", unitSymbol: "ea", quantity: 1, disposition, defaultDisposition: "Restock", overridden, overriddenAtUtc: null,
  });

  it("shows back-to-stock and waste; a manager switches either way", () => {
    state.refunds = [row("r1", "Restock"), row("r2", "Waste", true)];
    state.overrides = [];
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<InventoryRefundsPanel companyId="c1" branchId="b1" canAdjust />);
    expect([...document.querySelectorAll("[data-disposition]")].map((tr) => tr.dataset.disposition)).toEqual(["Restock", "Waste"]);
    expect(screen.getByText("inventory.refunds.changedByManager")).toBeTruthy();
    fireEvent.click(screen.getByText("inventory.refunds.toWaste"));
    fireEvent.click(screen.getByText("inventory.refunds.toStock"));
    expect(state.overrides).toEqual([{ dispositionId: "r1", disposition: "Waste" }, { dispositionId: "r2", disposition: "Restock" }]);
  });

  it("no switch buttons without Inventory.AdjustStock", () => {
    state.refunds = [row("r1", "Restock")];
    render(<InventoryRefundsPanel companyId="c1" branchId="b1" canAdjust={false} />);
    expect(screen.queryByText("inventory.refunds.toWaste")).toBeNull();
  });
});
