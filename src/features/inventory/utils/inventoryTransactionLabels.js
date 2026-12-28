// Every stock movement type the API returns (InventoryStockTransactionType), in the ledger filter's order.
export const INVENTORY_TRANSACTION_TYPES = [
  "ManualAdjustment",
  "SalesConsumption",
  "SalesReversal",
  "PurchaseReceipt",
  "SalesReturn",
  "SalesReturnReversal",
  "CostAdjustment",
  "CountAdjustment",
  "Waste",
  "TransferOut",
  "TransferIn",
  "WriteOffHold",
  "WriteOff",
];

export function getTransactionTypeLabel(type) {
  if (type === "ManualAdjustment") return "Manual Adjustment";
  if (type === "SalesConsumption") return "Sales Consumption";
  if (type === "SalesReversal") return "Sales Reversal";
  return type;
}

// Bug 5 (dev 2026-12-28): the move into the تالف location (WriteOffHold, both legs) is an internal move -- neutral; only the final
// write-off (WriteOff, the approved minutes) and waste leave the books -- red.
export function getTransactionTypeTone(type) {
  if (type === "ManualAdjustment") return "text-accent";
  if (type === "SalesConsumption") return "text-warning";
  if (type === "SalesReversal") return "text-success";
  if (type === "PurchaseReceipt") return "text-success";
  if (type === "SalesReturn") return "text-success";
  if (type === "SalesReturnReversal") return "text-warning";
  if (type === "CountAdjustment") return "text-accent";
  if (type === "Waste") return "text-danger";
  if (type === "TransferOut") return "text-warning";
  if (type === "TransferIn") return "text-success";
  if (type === "WriteOffHold") return "text-ink";
  if (type === "WriteOff") return "text-danger";
  return "text-muted";
}

/** True for a movement whose quantities are not gains or losses (an internal move): shown without red / green. */
export function isNeutralMove(type) {
  return type === "WriteOffHold";
}

/** The leg of a move into تالف: "out" from the store, "in" to the holding location; null for any other movement. */
export function writeOffHoldLeg(transaction) {
  if (transaction?.transactionType !== "WriteOffHold") return null;
  return transaction.inventoryLocationKind === "WriteOffHolding" ? "in" : "out";
}

/** The user's name, else the short id (a user that is gone). */
export function userLabel(name, userId) {
  return name || shortId(userId);
}

export function shortId(value) {
  return value ? value.slice(0, 8) : "-";
}
