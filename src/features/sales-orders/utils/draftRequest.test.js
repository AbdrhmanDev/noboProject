import { describe, expect, it, vi } from "vitest";

// KDS Phase 1: a draft update replaces the whole draft. A path that is not about the note (changing
// the customer, the table/order type, or a line) must still carry the loaded kitchen notes, or the
// kitchen would silently lose them.
vi.mock("../../../shared/api/httpClient", () => ({
  httpClient: {
    get: vi.fn(async () => ({
      data: {
        salesOrderId: "order-1",
        companyId: "company-1",
        branchId: "branch-1",
        status: "Draft",
        draftVersion: 4,
        fulfillmentType: "Takeaway",
        restaurantTable: null,
        customer: { customerId: "customer-1", customerNumberFormatted: "C-1", name: "Ali" },
        currencyCode: "SAR",
        kitchenNote: "no onions on anything",
        discounts: [],
        taxSummaries: [],
        payments: [],
        kitchenTickets: [],
        lines: [
          { salesOrderLineId: "line-1", lineNumber: 1, productVariantId: "burger", productName: "Burger", quantity: 2,
            unitFinalPrice: 20, sellingMode: "PerUnit", kitchenNote: "well done", modifiers: [] },
          { salesOrderLineId: "line-2", lineNumber: 2, productVariantId: "cola", productName: "Cola", quantity: 1,
            unitFinalPrice: 5, sellingMode: "PerUnit", modifiers: [] },
        ],
      },
    })),
  },
}));

import { getSalesOrderDetails } from "../api/draftSalesOrdersApi";
import { buildDraftRequest, buildDraftUpdateRequest, findMergeTarget, mapDraftLinesToRequest, withLineKitchenNote } from "./draftRequest";

describe("draft requests keep the kitchen notes", () => {
  it("loads the order and line notes from the order details", async () => {
    const draft = await getSalesOrderDetails("company-1", "branch-1", "order-1");
    expect(draft.kitchenNote).toBe("no onions on anything");
    expect(draft.lines.map((line) => line.kitchenNote)).toEqual(["well done", null]);
  });

  it("a customer change (not a POS note edit) still sends both notes", async () => {
    const draft = await getSalesOrderDetails("company-1", "branch-1", "order-1");
    const request = buildDraftUpdateRequest(draft, { customerId: "customer-2" });
    expect(request.customerId).toBe("customer-2");
    expect(request.kitchenNote).toBe("no onions on anything");
    expect(request.lines[0].kitchenNote).toBe("well done");
    expect(request.lines[1]).not.toHaveProperty("kitchenNote");
    expect(request.expectedDraftVersion).toBe(4);
  });

  it("a table / order type change still sends both notes", async () => {
    const draft = await getSalesOrderDetails("company-1", "branch-1", "order-1");
    const request = buildDraftUpdateRequest(draft, { fulfillmentType: "DineIn", restaurantTableId: "table-7" });
    expect(request).toMatchObject({ fulfillmentType: "DineIn", restaurantTableId: "table-7", kitchenNote: "no onions on anything" });
    expect(request.lines[0].kitchenNote).toBe("well done");
  });

  it("a line edit built from the loaded lines keeps the other line's note", async () => {
    const draft = await getSalesOrderDetails("company-1", "branch-1", "order-1");
    const lines = mapDraftLinesToRequest(draft.lines.map((line) => (line.salesOrderLineId === "line-2" ? { ...line, quantity: 3 } : line)));
    expect(lines.map((line) => [line.quantity, line.kitchenNote])).toEqual([[2, "well done"], [3, undefined]]);
  });

  it("only clears the order note when asked to, and trims it", async () => {
    const draft = await getSalesOrderDetails("company-1", "branch-1", "order-1");
    expect(buildDraftUpdateRequest(draft, { kitchenNote: "" }).kitchenNote).toBeNull();
    expect(buildDraftUpdateRequest(draft, { kitchenNote: "  extra spicy " }).kitchenNote).toBe("extra spicy");
    expect(buildDraftRequest({ lines: [], fulfillmentType: "Takeaway", restaurantTableId: "t-1" }).restaurantTableId).toBeNull();
  });
});

describe("KDS Phase 2: lines with kitchen notes are never merged", () => {
  const lines = [
    { productVariantId: "burger", quantity: 1, modifierOptionIds: [] },
    { productVariantId: "burger", quantity: 1, modifierOptionIds: [], kitchenNote: "no onions" },
    { productVariantId: "burger", quantity: 2, modifierOptionIds: [], kitchenNote: "extra spicy" },
    { productVariantId: "fish", quantity: 0.8, modifierSelections: [] },
  ];

  it("a plain add merges only into the line without a note", () => {
    expect(findMergeTarget(lines, { productVariantId: "burger", modifierOptionIds: [] })).toBe(0);
    expect(findMergeTarget(lines.slice(1), { productVariantId: "burger", modifierOptionIds: [] })).toBe(-1);   // only noted lines -> new line
  });

  it("lines with different notes stay separate; same note + same item may merge", () => {
    expect(findMergeTarget(lines, { productVariantId: "burger", modifierOptionIds: [], kitchenNote: "no onions", excludeIndex: 2 })).toBe(1);
    expect(findMergeTarget(lines, { productVariantId: "burger", modifierOptionIds: [], kitchenNote: "well done" })).toBe(-1);
    expect(findMergeTarget(lines, { productVariantId: "fish", modifierOptionIds: [] })).toBe(-1);   // a weighed line is never a target
  });

  it("setting one line's note leaves the others as they are and round-trips", async () => {
    const draft = await getSalesOrderDetails("company-1", "branch-1", "order-1");
    const request = withLineKitchenNote(draft.lines, 1, "  no ice ");
    expect(request.map((line) => line.kitchenNote)).toEqual(["well done", "no ice"]);
    expect(withLineKitchenNote(draft.lines, 0, "")[0]).not.toHaveProperty("kitchenNote");
    expect(withLineKitchenNote(draft.lines, 9, "x")).toBeNull();
  });
});
