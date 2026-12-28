import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ suggested: null, document: null, saves: [], posts: 0, foodCost: null, card: null, prices: null }));

vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key), lang: "ar" }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("../hooks/useInventory", () => ({
  useInventoryLocations: () => ({ data: [{ inventoryLocationId: "loc", name: "Main", code: "MAIN", isDefault: true, status: "Active" }], isLoading: false }),
}));
vi.mock("../api/inventoryPhase1Api", async (importOriginal) => ({
  ...(await importOriginal()),
  useValuation: () => ({ data: state.document, isLoading: false, isError: false }),
  useValuations: () => ({ data: [], isLoading: false, isError: false }),
  useValuationMutation: (_c, _b, run) => ({ isPending: false, mutate: (args, options) => Promise.resolve(run(args)).then((result) => options?.onSuccess?.(result)) }),
  inventoryPhase1Api: {
    saveValuation: async (_c, _b, _id, body) => state.saves.push(body),
    postValuation: async () => (state.posts += 1),
    suggestValuation: async () => state.suggested,
  },
  useFoodCost: () => ({ data: state.foodCost, isLoading: false, isError: false }),
  useRecipeCosts: () => ({ data: { variants: [], modifiers: [] }, isLoading: false, isError: false }),
  useItemCard: () => ({ data: state.card, isLoading: false, isError: false }),
  usePurchasePrices: () => ({ data: state.prices, isLoading: false, isError: false }),
  useSetStandardCost: () => ({ isPending: false, mutate: vi.fn() }),
  useSetYield: () => ({ isPending: false, mutate: vi.fn() }),
}));

import { toast } from "sonner";
import { InventoryValuationForm } from "./InventoryValuationViews";
import { InventoryReportsView } from "./InventoryReportsView";
import { InventoryItemForm } from "./InventoryItemForm";

afterEach(cleanup);

const line = (id, unitCost, source) => ({
  inventoryItemId: id, code: id.toUpperCase(), name: id, unitSymbol: "ea", quantity: 10, currentValue: 0, currentAverageUnitCost: 0, isCosted: false,
  unitCost, source, newValue: unitCost === null ? null : unitCost * 10, lastPurchaseUnitCost: 0.5, lastPurchaseAtUtc: null, standardCost: null,
});
const doc = (status, lines) => ({
  id: "v1", number: 7, status, branchId: "b1", inventoryLocationId: "loc", note: null, createdAtUtc: "2026-12-20T10:00:00Z",
  postedAtUtc: status === "Posted" ? "2026-12-20T11:00:00Z" : null, stockTransactionId: null, lineCount: lines.length,
  missingCostCount: lines.filter((l) => l.unitCost === null).length, totalNewValue: null, lines,
});

describe("opening valuation form", () => {
  it("shows Draft -> Posted, flags a missing cost, and posts only once every line has a cost (typed costs saved first)", async () => {
    state.document = doc("Draft", [line("bun", 0.5, "LastPurchase"), line("salt", null, "None")]);
    state.saves = [];
    state.posts = 0;
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<InventoryValuationForm companyId="c1" branchId="b1" documentId="v1" canAdjust currencyCode="SAR" />);

    expect(screen.getByText("inventory.phase1.status.Draft").closest("[aria-current]")).toBeTruthy();
    expect(screen.getByText('inventory.phase1.missingCosts {"count":1}')).toBeTruthy();
    const post = screen.getByText("inventory.phase1.post").closest("button");
    expect(post.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText("inventory.phase1.col.unitCost salt"), { target: { value: "1.25" } });
    expect(post.disabled).toBe(false);
    fireEvent.click(post);
    await vi.waitFor(() => expect(state.posts).toBe(1));
    expect(state.saves[0].lines).toEqual([{ inventoryItemId: "salt", unitCost: 1.25, source: "Manual" }]);
  });

  it("suggest costs with nothing to suggest says so and highlights every empty line", async () => {
    state.document = doc("Draft", [line("bun", 0.5, "Manual"), line("salt", null, "None"), line("oil", null, "None")]);
    state.suggested = state.document; // no receipt, no standard cost: unchanged
    render(<InventoryValuationForm companyId="c1" branchId="b1" documentId="v1" canAdjust />);
    expect(screen.getByLabelText("inventory.phase1.col.unitCost salt").closest("tr").className).not.toContain("bg-warning-soft");

    fireEvent.click(screen.getByText("inventory.phase1.suggest").closest("button"));
    const message = 'inventory.phase1.suggestNone {"missing":2}';
    await vi.waitFor(() => expect(screen.getByRole("status").textContent).toBe(message));
    expect(toast.warning).toHaveBeenCalledWith(message);
    expect(screen.getByLabelText("inventory.phase1.col.unitCost salt").closest("tr").className).toContain("bg-warning-soft");
    expect(screen.getByLabelText("inventory.phase1.col.unitCost oil").closest("tr").className).toContain("bg-warning-soft");
    expect(screen.getByLabelText("inventory.phase1.col.unitCost bun").closest("tr").className).not.toContain("bg-warning-soft");
  });

  it("suggest costs reports how many lines got a cost and how many are left to type", async () => {
    toast.warning.mockClear();
    toast.success.mockClear();
    state.document = doc("Draft", [line("bun", null, "None"), line("salt", null, "None"), line("oil", null, "None")]);
    state.suggested = doc("Draft", [line("bun", 0.5, "LastPurchase"), line("salt", 2, "StandardCost"), line("oil", null, "None")]);
    render(<InventoryValuationForm companyId="c1" branchId="b1" documentId="v1" canAdjust />);
    fireEvent.click(screen.getByText("inventory.phase1.suggest").closest("button"));
    const message = 'inventory.phase1.suggestPartial {"count":2,"missing":1}';
    await vi.waitFor(() => expect(toast.warning).toHaveBeenCalledWith(message));
    expect(screen.getByRole("status").textContent).toBe(message);
  });

  it("suggest costs that fills every line is a success", async () => {
    toast.success.mockClear();
    state.document = doc("Draft", [line("bun", null, "None")]);
    state.suggested = doc("Draft", [line("bun", 0.5, "LastPurchase")]);
    render(<InventoryValuationForm companyId="c1" branchId="b1" documentId="v1" canAdjust />);
    fireEvent.click(screen.getByText("inventory.phase1.suggest").closest("button"));
    await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith('inventory.phase1.suggestDone {"count":1}'));
  });

  it("a posted valuation is read-only", () => {
    state.document = doc("Posted", [line("bun", 0.5, "LastPurchase")]);
    render(<InventoryValuationForm companyId="c1" branchId="b1" documentId="v1" canAdjust />);
    expect(screen.queryByText("inventory.phase1.post")).toBeNull();
    expect(screen.queryByLabelText("inventory.phase1.col.unitCost bun")).toBeNull();
  });
});

describe("food cost report", () => {
  it("shows net sales after refunds, net cost, food cost %, waste and the total with waste", () => {
    const day = { day: "2026-12-11", salesNet: 60, refundsNet: 40, netSales: 20, consumptionCost: 15, refundedCost: 10, netCost: 5, foodCostPercent: 25,
      refundWasteValue: 5, otherWasteValue: 0, wasteValue: 5, totalWithWastePercent: 50, costMissing: false };
    state.foodCost = { fromDay: "2026-12-11", toDay: "2026-12-11", timeZone: "Asia/Riyadh", salesNet: 60, refundsNet: 40, netSales: 20, consumptionCost: 15,
      refundedCost: 10, netCost: 5, foodCostPercent: 25, wasteValue: 5, totalWithWastePercent: 50, costMissing: false, days: [day], products: [] };
    render(<InventoryReportsView companyId="c1" branchId="b1" currencyCode="SAR" />);
    expect(screen.getAllByText("25.00%").length).toBe(2); // the tile and the day row
    expect(screen.getAllByText("50.00%").length).toBeGreaterThan(0);
    expect(screen.getByText("2026-12-11")).toBeTruthy();
  });

  it("shows the waste from item voids in its own column next to the waste total (already inside it)", () => {
    const day = { day: "2026-12-12", salesNet: 100, refundsNet: 0, netSales: 100, consumptionCost: 30, refundedCost: 0, netCost: 30, foodCostPercent: 30,
      refundWasteValue: 1, otherWasteValue: 2, voidWasteValue: 3.5, wasteValue: 6.5, totalWithWastePercent: 36.5, costMissing: false };
    state.foodCost = { fromDay: "2026-12-12", toDay: "2026-12-12", timeZone: "Asia/Riyadh", salesNet: 100, refundsNet: 0, netSales: 100, consumptionCost: 30,
      refundedCost: 0, netCost: 30, foodCostPercent: 30, wasteValue: 6.5, totalWithWastePercent: 36.5, costMissing: false, days: [day], products: [] };
    render(<InventoryReportsView companyId="c1" branchId="b1" currencyCode="SAR" />);
    const table = screen.getByRole("table", { name: "inventory.phase1.byDay" });
    const headers = [...table.querySelectorAll("thead th")].map((cell) => cell.textContent);
    const voidColumn = headers.indexOf("inventory.phase1.voidWaste (SAR)");
    expect(voidColumn).toBeGreaterThan(-1);
    expect(headers[voidColumn + 1]).toBe("inventory.phase1.waste (SAR)");
    expect(table.querySelector("tbody tr").querySelectorAll("td")[voidColumn].textContent).toBe("3.50");
  });

  // Items 5 + 6 follow-up (owner decision 2026-12-28): movements at cost 0 are flagged with their count, like the stock ledger.
  it("says how many movements had no cost, on the report and on the day", () => {
    const day = { day: "2026-12-13", salesNet: 40, refundsNet: 0, netSales: 40, consumptionCost: 2, refundedCost: 0, netCost: 2, foodCostPercent: 5,
      refundWasteValue: 0, otherWasteValue: 0, wasteValue: 0, totalWithWastePercent: 5, costMissing: true, uncostedLines: 3 };
    state.foodCost = { fromDay: "2026-12-13", toDay: "2026-12-13", timeZone: "Asia/Riyadh", salesNet: 40, refundsNet: 0, netSales: 40, consumptionCost: 2,
      refundedCost: 0, netCost: 2, foodCostPercent: 5, wasteValue: 0, totalWithWastePercent: 5, costMissing: true, uncostedLines: 3, days: [day], products: [] };
    render(<InventoryReportsView companyId="c1" branchId="b1" currencyCode="SAR" />);
    expect(screen.getByTestId("food-cost-missing").textContent).toContain('{"count":3}');
    expect(screen.getByText('inventory.phase1.costMissing.count {"count":3}')).toBeTruthy();
  });
});

describe("item form", () => {
  it("smart buttons show on hand, value and average; the card shows running balances and a move without cost is flagged", () => {
    state.card = {
      item: { inventoryItemId: "bun", code: "BUN", name: "Bun", unitSymbol: "ea", classification: "Raw", status: "Active", standardCost: 0.5 },
      inventoryLocationId: "loc", onHandQuantity: 14, stockValue: 7, averageUnitCost: 0.5, isCosted: true, fromUtc: "", toUtc: "",
      openingQuantity: 5, openingValue: 0, closingQuantity: 14, closingValue: 7, isTruncated: false,
      lines: [
        { stockTransactionId: "t1", type: "SalesConsumption", createdAtUtc: "2026-12-18T10:00:00Z", reason: null, sourceSalesOrderId: "o", sourcePurchaseGoodsReceiptId: null,
          sourceInvoiceId: null, quantityDelta: -1, unitCost: null, valueDelta: null, runningQuantity: 4, runningValue: 0, hasCost: false },
        { stockTransactionId: "t2", type: "PurchaseReceipt", createdAtUtc: "2026-12-19T10:00:00Z", reason: null, sourceSalesOrderId: null, sourcePurchaseGoodsReceiptId: "r",
          sourceInvoiceId: null, quantityDelta: 10, unitCost: 0.5, valueDelta: 5, runningQuantity: 14, runningValue: 7, hasCost: true },
      ],
    };
    state.prices = { inventoryItemId: "bun", lastUnitCost: 0.5, minUnitCost: 0.4, maxUnitCost: 0.5, averageUnitCost: 0.45, standardCost: 0.5, lastVersusStandardPercent: 0, receipts: [] };
    render(<InventoryItemForm companyId="c1" branchId="b1" itemId="bun" locationId="loc" currencyCode="SAR" canConfigure={false} />);
    expect(screen.getByText("Bun")).toBeTruthy();
    expect(screen.getByText("inventory.phase1.noCost")).toBeTruthy();
    expect(screen.getByText("inventory.type.PurchaseReceipt")).toBeTruthy();
    expect(screen.queryByText("inventory.phase1.edit")).toBeNull(); // no Inventory.Configure: standard cost read-only
  });
});
