// A wasted quantity typed by hand: more than zero, a comma accepted as the decimal sign. null when it is not a usable number.
// (Whole units and recipes are checked by the server, which knows each item's unit.)
export function parseWasteQuantity(raw) {
  const text = String(raw ?? "").trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const value = Number(text);
  return value > 0 ? value : null;
}

// The body the API takes, or the first problem a person must fix before it is sent.
export function toWasteInput(value) {
  for (const [index, line] of value.lines.entries()) {
    const what = line.kind === "Item" ? line.inventoryItemId : line.productVariantId;
    if (!what) return { error: "inventory.waste.lineNeedsWhat", line: index + 1 };
    if (parseWasteQuantity(line.quantity) === null) return { error: "inventory.waste.lineNeedsQuantity", line: index + 1 };
    if (line.reason === "Other" && !line.note.trim()) return { error: "inventory.waste.lineNeedsNote", line: index + 1 };
  }
  return {
    body: {
      inventoryLocationId: value.inventoryLocationId,
      note: value.note.trim() || null,
      lines: value.lines.map((line) => ({
        kind: line.kind,
        inventoryItemId: line.kind === "Item" ? line.inventoryItemId : null,
        productVariantId: line.kind === "Product" ? line.productVariantId : null,
        quantity: parseWasteQuantity(line.quantity),
        reason: line.reason,
        note: line.note.trim() || null,
      })),
    },
  };
}
