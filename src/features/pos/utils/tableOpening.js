// Dev bug 2026-12-25 (Anwar / BIZZA): tapping a table in the POS did nothing. An occupied table was disabled (its open check could not
// be reached from it), and with a sent check on screen every table was disabled too. One tap now does what the table needs.

/**
 * What one tap on a table does.
 *  - "openCheck": the table has an open order -- open it (from the normal grid; never while moving a draft to another table).
 *  - "assign":    a free table and the order on screen is a new order / draft -- put the order on it (the old behaviour).
 *  - "startNew":  a free table while a sent, paid or closed order is on screen -- start a new dine-in order for it.
 *  - "ignore":    moving a draft ("transfer") onto an occupied table, or onto any table once the order cannot change.
 */
export function tableTapAction({ table, mode = "pick", canEditDraftContext }) {
  if (!table) return "ignore";
  if (mode === "transfer") return table.isOccupied || !canEditDraftContext ? "ignore" : "assign";
  if (table.isOccupied) return "openCheck";
  return canEditDraftContext ? "assign" : "startNew";
}

const OPEN_STATUSES = new Set(["Draft", "Confirmed"]);

/**
 * Which order an occupied table opens, from GET /sales-orders/retrievable?restaurantTableId=.
 *  { kind: "current" }          the order on screen is already this table's
 *  { kind: "open", salesOrderId } exactly one open order
 *  { kind: "pick", orders }     several (e.g. split checks): the cashier picks one
 *  { kind: "none" }             nothing open any more (the table list was stale)
 */
export function tableCheckChoice(orders, restaurantTableId, currentSalesOrderId) {
  const open = (orders ?? []).filter((order) => order.restaurantTableId === restaurantTableId && OPEN_STATUSES.has(order.status));
  if (currentSalesOrderId && open.some((order) => order.salesOrderId === currentSalesOrderId)) return { kind: "current" };
  if (open.length === 0) return { kind: "none" };
  if (open.length === 1) return { kind: "open", salesOrderId: open[0].salesOrderId };
  return { kind: "pick", orders: open };
}

// "Pay later — continue service" on a dine-in check (dev bug 2026-12-25: it opened the order history instead). What runs before the POS
// goes back to a clean new order, leaving the check open on its table:
//   a Draft            -> "confirm"   (round 1 goes to the kitchen)
//   a Confirmed check  -> "send" when it has unsent lines (the next round), else nothing to do
//   anything else      -> null        (not a pay-later situation)
export function payLaterStep({ status, pendingCount = 0 }) {
  if (status === "Draft") return "confirm";
  if (status === "Confirmed") return pendingCount > 0 ? "send" : "none";
  return null;
}
