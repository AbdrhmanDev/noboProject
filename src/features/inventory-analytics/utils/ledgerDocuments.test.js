import { describe, expect, it } from "vitest";
import { translations } from "../../../i18n/translations";
import { documentLink } from "./stockLedger";

// Report review (2026-12-29): the stock ledger's drill-down names the document behind each line -- every type the API sends
// (StockHealthStore MovementsSql) is translated in every language; "WriteOff" (an approved minutes) showed its raw key.
const API_DOCUMENT_TYPES = ["Count", "Waste", "Valuation", "Transfer", "GoodsReceipt", "CreditNote", "SalesOrder", "WriteOff"];

describe("stock ledger documents", () => {
  it("every document type is translated in every language", () => {
    for (const [lang, map] of Object.entries(translations))
      for (const type of API_DOCUMENT_TYPES) expect(map[`inventoryAnalytics.ledger.doc.${type}`], `${lang}: ${type}`).toBeTruthy();
  });

  it("an approved write-off minutes opens the minutes (current branch only)", () => {
    expect(documentLink({ documentType: "WriteOff", documentId: "m1", branchId: "b1" }, "b1")).toContain("tab=waste&writeoff=m1");
    expect(documentLink({ documentType: "WriteOff", documentId: "m1", branchId: "b2" }, "b1")).toBeNull();
  });
});
