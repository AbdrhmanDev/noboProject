import { describe, expect, it, vi } from "vitest";

// Regression: the order details page showed no invoice and no "View / Print A4" because getSalesOrderDetails rebuilt the API
// response field by field and dropped `invoice` and `notes`.
vi.mock("../../../shared/api/httpClient", () => ({
  httpClient: {
    get: vi.fn(async () => ({
      data: {
        salesOrderId: "order-1",
        orderNumber: 100212,
        orderNumberFormatted: "ORD-100212",
        companyId: "company-1",
        branchId: "branch-1",
        status: "Confirmed",
        currencyCode: "SAR",
        lines: [{ salesOrderLineId: "line-1", lineNumber: 1, productName: "Burger", unitFinalPrice: 14 }],
        discounts: [],
        taxSummaries: [],
        payments: [],
        kitchenTickets: [],
        invoice: { invoiceId: "inv-1", invoiceNumber: "INV-000001", invoiceType: "SimplifiedTaxInvoice", legalSubtype: "Simplified", issuedAtUtc: "2026-11-28T18:58:43Z" },
        notes: [{ invoiceId: "cn-1", invoiceNumber: "INV-000002", invoiceType: "CreditNote", legalSubtype: "Simplified", issuedAtUtc: "2026-11-28T19:00:00Z" }],
      },
    })),
  },
}));

import { getSalesOrderDetails } from "./draftSalesOrdersApi";

describe("getSalesOrderDetails", () => {
  it("keeps the issued invoice and its notes from the order details response", async () => {
    const order = await getSalesOrderDetails("company-1", "branch-1", "order-1");
    expect(order.invoice?.invoiceNumber).toBe("INV-000001");
    expect(order.notes?.map((note) => note.invoiceNumber)).toEqual(["INV-000002"]);
  });
});
