// What the "needs attention" block counts, from the lists the existing pages already use.

export const LONG_SHIFT_HOURS = 12;
export const DEFAULT_TARGET_PREP_MINUTES = 15;
const HOUR_MS = 60 * 60 * 1000;
const COOKING = new Set(["New", "Accepted", "Preparing"]);

/** Open shifts opened more than 12 hours ago. */
export function longOpenShifts(shifts, nowMs) {
  return (shifts ?? []).filter(
    (shift) => shift.status === "Open" && nowMs - new Date(shift.openedAtUtc).getTime() > LONG_SHIFT_HOURS * HOUR_MS,
  ).length;
}

/** Tickets still being cooked that are older than their station's target (15 minutes when unset). */
export function lateKitchenTickets(tickets, stations, nowMs) {
  const targets = new Map((stations ?? []).map((station) => [station.kitchenStationId, station.targetPrepMinutes ?? DEFAULT_TARGET_PREP_MINUTES]));
  return (tickets ?? []).filter((ticket) => {
    if (!COOKING.has(ticket.status)) return false;
    const target = targets.get(ticket.kitchenStationId) ?? DEFAULT_TARGET_PREP_MINUTES;
    return nowMs - new Date(ticket.createdAtUtc).getTime() > target * 60 * 1000;
  }).length;
}

/** Active Edge Agents that are not reporting (offline or in error). */
export function offlineEdgeAgents(agents) {
  return (agents ?? []).filter((agent) => agent.healthStatus === "Offline" || agent.healthStatus === "Error").length;
}

/** Items with nothing on hand (exactly zero). */
export function outOfStockItems(stockItems) {
  return (stockItems ?? []).filter((item) => Number(item.quantityOnHand) === 0).length;
}

/** Items below zero: sold while the records said there was not enough (the company allows it); the stock needs a look. */
export function negativeStockItems(stockItems) {
  return (stockItems ?? []).filter((item) => Number(item.quantityOnHand) < 0).length;
}

/** ZATCA documents with a problem (the banner's own list, without the certificate). */
export function complianceProblems(summary) {
  if (!summary?.tracked) return 0;
  return summary.rejected + summary.unresolved + summary.preparationFailed + summary.late + summary.retryingLong;
}

export const draftOrders = (overview) => overview?.statusBreakdown?.find((entry) => entry.status === "Draft")?.orderCount ?? 0;
