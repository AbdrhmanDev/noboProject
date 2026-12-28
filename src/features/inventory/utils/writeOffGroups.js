// Feature 6 (owner 2026-12-28): a write-off minutes line is one component; the API gives the menu item it belongs to (parentKey /
// parentName / parentQuantity: a waste line of a product, a void, a refunded order line). The screen and the A4 print show each menu item
// ("وجبة برجر × 1") with its components under it, and totals per menu item and per component. An item wasted as it is has no parent.

const cents = (value) => Math.round(Number(value || 0) * 100);
const qtyUnits = (value) => Math.round(Number(value || 0) * 10000);

/** Rows for the table: a "group" row per menu item (its total of the counted lines) followed by its "line" rows; parentless lines alone. */
export function writeOffRows(lines, counts = () => true) {
  const groups = new Map();
  const order = [];
  for (const line of lines) {
    const key = line.parentKey || null;
    if (!key) {
      order.push({ kind: "line", key: line.id, line, child: false });
      continue;
    }
    let group = groups.get(key);
    if (!group) {
      group = { kind: "group", key: `group:${key}`, name: line.parentName || "", quantity: line.parentQuantity ?? null, valueCents: 0, lines: [] };
      groups.set(key, group);
      order.push(group);
    }
    group.lines.push(line);
    if (counts(line)) group.valueCents += cents(line.value);
  }
  return order.flatMap((entry) =>
    entry.kind === "group"
      ? [{ kind: "group", key: entry.key, name: entry.name, quantity: entry.quantity, value: entry.valueCents / 100, count: entry.lines.length },
        ...entry.lines.map((line) => ({ kind: "line", key: line.id, line, child: true }))]
      : [entry],
  );
}

/** The counted lines summed per component (inventory item): quantity in its unit and value, largest value first. */
export function componentTotals(lines) {
  const byItem = new Map();
  for (const line of lines) {
    const row = byItem.get(line.inventoryItemId) ?? { key: line.inventoryItemId, name: line.itemName, code: line.itemCode, unitSymbol: line.unitSymbol, units: 0, valueCents: 0 };
    row.units += qtyUnits(line.quantity);
    row.valueCents += cents(line.value);
    byItem.set(line.inventoryItemId, row);
  }
  return [...byItem.values()]
    .map((row) => ({ key: row.key, name: row.name, code: row.code, unitSymbol: row.unitSymbol, quantity: row.units / 10000, value: row.valueCents / 100 }))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
}
