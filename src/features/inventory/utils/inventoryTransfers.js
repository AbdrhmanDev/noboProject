import { parseCountedQuantity } from "./inventoryCounts";
import { parseWasteQuantity } from "./inventoryWaste";

// A draft's body for the API, or the first problem to fix before it is sent. Quantities: more than zero (a comma works).
export function toTransferInput(value) {
  if (!value.destinationBranchId || !value.destinationLocationId) return { error: "inventory.transfers.needsDestination" };
  if (value.destinationLocationId === value.sourceLocationId) return { error: "inventory.transfers.sameLocation" };
  const seen = new Set();
  for (const [index, line] of value.lines.entries()) {
    if (!line.inventoryItemId) return { error: "inventory.transfers.lineNeedsItem", line: index + 1 };
    if (seen.has(line.inventoryItemId)) return { error: "inventory.transfers.lineDuplicate", line: index + 1 };
    seen.add(line.inventoryItemId);
    if (parseWasteQuantity(line.quantity) === null) return { error: "inventory.transfers.lineNeedsQuantity", line: index + 1 };
  }
  return {
    body: {
      sourceLocationId: value.sourceLocationId,
      destinationBranchId: value.destinationBranchId,
      destinationLocationId: value.destinationLocationId,
      note: value.note.trim() || null,
      lines: value.lines.map((line) => ({ inventoryItemId: line.inventoryItemId, quantity: parseWasteQuantity(line.quantity) })),
    },
  };
}

// What the receiver typed, checked against what was sent: 0 to the sent quantity (whole units where the unit says so); less than sent
// needs a reason, Other a note.
export function toReceiveInput(document, entries, destinationLocationId) {
  const lines = [];
  for (const line of document.lines) {
    const entry = entries[line.inventoryItemId] ?? {};
    const raw = entry.received ?? String(line.quantity);
    const received = parseCountedQuantity(raw, line.allowsFractionalQuantity);
    if (received === null) return { error: "inventory.transfers.receivedInvalid", line: line.lineNumber };
    if (received > line.quantity) return { error: "inventory.transfers.overReceipt", line: line.lineNumber };
    const short = received < line.quantity;
    if (short && !entry.reason) return { error: "inventory.transfers.reasonRequired", line: line.lineNumber };
    if (short && entry.reason === "Other" && !(entry.note || "").trim()) return { error: "inventory.transfers.noteRequired", line: line.lineNumber };
    lines.push({ inventoryItemId: line.inventoryItemId, receivedQuantity: received, shortageReason: short ? entry.reason : null, note: (entry.note || "").trim() || null });
  }
  return { body: { destinationLocationId: destinationLocationId || null, lines } };
}
