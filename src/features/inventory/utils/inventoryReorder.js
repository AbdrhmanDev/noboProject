import { parseCountedQuantity } from "./inventoryCounts";
import { parseWasteQuantity } from "./inventoryWaste";

// The rules a person changed, as the API takes them, or the first problem. Both boxes empty removes the rule; min >= 0, par >= min,
// whole numbers for whole units.
export function toRulesInput(rows, edits) {
  const rules = [];
  for (const row of rows) {
    const edit = edits[row.inventoryItemId];
    if (!edit) continue;
    const minRaw = edit.min ?? (row.minQuantity === null ? "" : String(row.minQuantity));
    const parRaw = edit.par ?? (row.parQuantity === null ? "" : String(row.parQuantity));
    if (minRaw.trim() === "" && parRaw.trim() === "") {
      rules.push({ inventoryItemId: row.inventoryItemId, minQuantity: null, parQuantity: null });
      continue;
    }
    const min = parseCountedQuantity(minRaw, row.allowsFractionalQuantity);
    const par = parseCountedQuantity(parRaw, row.allowsFractionalQuantity);
    if (min === null || par === null) return { error: "inventory.reorder.levelsInvalid", item: row.name };
    if (par < min) return { error: "inventory.reorder.parBelowMin", item: row.name };
    rules.push({ inventoryItemId: row.inventoryItemId, minQuantity: min, parQuantity: par });
  }
  return { rules };
}

/** What a suggestion line is edited in: whole purchase units (cartons) when the item has a default purchase unit, else the base unit. */
export const suggestionInUnit = (line) =>
  line.purchaseUnitId
    ? { quantity: line.purchaseQuantity, unitName: line.purchaseUnitName, price: line.purchaseUnitPrice, inPurchaseUnit: true }
    : { quantity: line.suggestedQuantity, unitName: line.unitSymbol, price: line.unitCost, inPurchaseUnit: false };

// The suggestion groups with a supplier, as the user edited them (quantity per line; a line can be left out), as orders.
// Inventory Phase 3: a line with a default purchase unit is ordered in it (quantity and price per carton, with its purchaseUnitId).
export function toOrdersInput(groups, quantities, excluded) {
  const orders = [];
  for (const group of groups) {
    if (!group.supplierId) continue;
    const lines = [];
    for (const line of group.lines) {
      if (excluded[line.inventoryItemId]) continue;
      const view = suggestionInUnit(line);
      const raw = quantities[line.inventoryItemId] ?? String(view.quantity);
      const quantity = parseWasteQuantity(raw);
      if (quantity === null) return { error: "inventory.reorder.quantityInvalid", item: line.name };
      lines.push(view.inPurchaseUnit
        ? { inventoryItemId: line.inventoryItemId, orderedQuantity: quantity, unitCost: view.price, purchaseUnitId: line.purchaseUnitId }
        : { inventoryItemId: line.inventoryItemId, orderedQuantity: quantity, unitCost: line.unitCost });
    }
    if (lines.length) orders.push({ supplierId: group.supplierId, lines });
  }
  return orders.length ? { orders } : { error: "inventory.reorder.nothingToOrder" };
}
