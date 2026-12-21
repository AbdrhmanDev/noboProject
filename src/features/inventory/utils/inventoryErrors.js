// Inventory errors a cashier may meet, in the screen's language (never the server's English text).
// Inventory.InsufficientStock: the company chose "Block" for negative stock and this sale needs more than is on hand.
export function inventoryErrorMessage(code, t) {
  if (code === "Inventory.InsufficientStock") return t("pos.error.insufficientStock");
  if (code === "InventoryItem.YieldInvalid") return t("inventory.yield.invalid");
  return null;
}
