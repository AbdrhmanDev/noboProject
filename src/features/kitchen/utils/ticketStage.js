// KDS Phase 2: a ticket's stage, its one action and its type label (shared by the card and the overlays).

// The card's stage, from its status and timer: blue = new, yellow = accepted / preparing, dark pink =
// late (past its station's target), grey struck-through = cancelled after the kitchen had seen it.
export function ticketStage(ticket, late) {
  if (ticket.status === "Cancelled") return "is-cancelled";
  if (late) return "is-late";
  if (ticket.status === "New") return "is-new";
  return "is-preparing";
}

// The one big action: Accept (stations that require it), then Start, then Ready.
export function ticketAction(ticket, requireAccept) {
  if (ticket.status === "New") return requireAccept ? "accept" : "start";
  if (ticket.status === "Accepted") return "start";
  if (ticket.status === "Preparing") return "ready";
  return null;
}

export function ticketTypeLabel(ticket, t) {
  const type = t(`kitchen.type.${ticket.fulfillmentType}`);
  return ticket.restaurantTable ? `${type} · ${ticket.restaurantTable.code}` : type;
}
