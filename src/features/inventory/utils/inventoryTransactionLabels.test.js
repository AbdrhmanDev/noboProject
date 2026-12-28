import { describe, expect, it } from "vitest";
import { translations } from "../../../i18n/translations";
import { INVENTORY_TRANSACTION_TYPES, getTransactionTypeTone, isNeutralMove, userLabel, writeOffHoldLeg } from "./inventoryTransactionLabels";

// Bug 4 (dev 2026-12-28): "inventory.type.WriteOff" / "inventory.type.WriteOffHold" showed as raw keys. Every type of the API's
// InventoryStockTransactionType (1..13) is listed and translated in every language.
const API_TYPES = [
  "ManualAdjustment", "SalesConsumption", "SalesReversal", "PurchaseReceipt", "SalesReturn", "SalesReturnReversal", "CostAdjustment",
  "CountAdjustment", "Waste", "TransferOut", "TransferIn", "WriteOffHold", "WriteOff",
];

describe("stock movement labels", () => {
  it("lists every API movement type and translates each in every language", () => {
    expect([...INVENTORY_TRANSACTION_TYPES].sort()).toEqual([...API_TYPES].sort());
    for (const [lang, map] of Object.entries(translations))
      for (const type of API_TYPES) expect(map[`inventory.type.${type}`], `${lang}: ${type}`).toBeTruthy();
    expect(translations.ar["inventory.type.WriteOff"]).toBe("إتلاف بمحضر");
    expect(translations.ar["inventory.type.WriteOffHold"]).toBe("نقل إلى التالف");
  });

  it("the move into تالف is neutral on both legs; only the final write-off is red", () => {
    expect(isNeutralMove("WriteOffHold")).toBe(true);
    expect(getTransactionTypeTone("WriteOffHold")).toBe("text-ink");
    expect(getTransactionTypeTone("WriteOff")).toBe("text-danger");
    expect(writeOffHoldLeg({ transactionType: "WriteOffHold", inventoryLocationKind: "Regular" })).toBe("out");
    expect(writeOffHoldLeg({ transactionType: "WriteOffHold", inventoryLocationKind: "WriteOffHolding" })).toBe("in");
    expect(writeOffHoldLeg({ transactionType: "WriteOff", inventoryLocationKind: "WriteOffHolding" })).toBeNull();
  });

  it("the user is named, the short id only when the name is missing", () => {
    expect(userLabel("Ahmed", "01a13f0a-02e9")).toBe("Ahmed");
    expect(userLabel(null, "01a13f0a-02e9")).toBe("01a13f0a");
  });
});
