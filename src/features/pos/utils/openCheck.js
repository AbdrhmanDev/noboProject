// Open check (dine-in, rounds): a confirmed dine-in order stays open for new items until it is paid.
export const isOpenCheckOrder = (order) => Boolean(order) && order.status === "Confirmed" && order.fulfillmentType === "DineIn";

// The editable view of an open check holds only its lines not sent yet: a draft update carries only those (the server never
// touches sent lines). Any other order is returned as is.
export function toEditableOrder(order) {
  if (!isOpenCheckOrder(order)) return order;
  return { ...order, lines: (order.lines ?? []).filter((line) => line.roundNumber == null) };
}

// The sent lines of an open check (empty otherwise), in round then line order.
export function sentLinesOf(order) {
  if (!isOpenCheckOrder(order)) return [];
  return (order.lines ?? [])
    .filter((line) => line.roundNumber != null)
    .slice()
    .sort((a, b) => a.roundNumber - b.roundNumber || a.lineNumber - b.lineNumber);
}
