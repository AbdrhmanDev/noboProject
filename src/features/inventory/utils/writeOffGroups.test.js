import { describe, expect, it } from "vitest";
import { componentTotals, writeOffRows } from "./writeOffGroups";

const line = (id, item, quantity, value, parent = null, extra = {}) => ({
  id, inventoryItemId: item, itemName: item, itemCode: item.toUpperCase(), unitSymbol: "kg", quantity, value, status: "Active",
  ...(parent ? { parentKey: parent.key, parentName: parent.name, parentQuantity: parent.quantity } : {}), ...extra,
});
const burger = { key: "waste:l1", name: "وجبة برجر", quantity: 1 };
const voided = { key: "void:v1", name: "وجبة برجر", quantity: 2 };

describe("write-off groups", () => {
  it("a menu item row with its components under it, totals of the counted lines; an item wasted as it is stays alone", () => {
    const lines = [
      line("a", "beef", 0.176, 4.4, burger),
      line("b", "bun", 1, 0.5, burger),
      line("c", "onion", 3, 10),
      line("d", "beef", 0.352, 8.8, voided),
      line("e", "oil", 0.05, 0.3, burger, { status: "Removed" }),
    ];
    const rows = writeOffRows(lines, (l) => l.status === "Active");
    expect(rows.map((row) => row.kind === "group" ? `${row.name}×${row.quantity}=${row.value}` : `${row.child ? "  " : ""}${row.line.id}`)).toEqual([
      "وجبة برجر×1=4.9", "  a", "  b", "  e", "c", "وجبة برجر×2=8.8", "  d",
    ]);
  });

  it("per component: quantity and value summed without float drift", () => {
    const totals = componentTotals([line("a", "beef", 0.176, 4.4, burger), line("d", "beef", 0.352, 8.8, voided), line("b", "bun", 1, 0.1), line("x", "bun", 2, 0.2)]);
    expect(totals).toEqual([
      { key: "beef", name: "beef", code: "BEEF", unitSymbol: "kg", quantity: 0.528, value: 13.2 },
      { key: "bun", name: "bun", code: "BUN", unitSymbol: "kg", quantity: 3, value: 0.3 },
    ]);
  });
});
