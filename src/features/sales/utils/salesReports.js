import { OPEN_CHECK_REPORT_MAX_DAYS } from "../api/openCheckReportsApi";

// Sales reports (open check slice 9): the period check and the void totals, kept apart from the view (fast refresh).

const dayNumber = (day) => Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);

/** The period check the API makes, done first so a wrong period never fires a request. */
export function periodProblem(from, to) {
  if (!from || !to) return "missing";
  const days = dayNumber(to) - dayNumber(from) + 1;
  if (days < 1) return "order";
  if (days > OPEN_CHECK_REPORT_MAX_DAYS) return "tooLong";
  return null;
}

export const groupKey = {
  reason: (row) => row.voidReasonId,
  employee: (row) => row.requestedByUserId,
  manager: (row) => row.approvedByUserId,
  item: (row) => row.productVariantId,
};
export const groupName = {
  reason: (row) => row.reasonName,
  employee: (row) => row.requestedByName,
  manager: (row) => row.approvedByName,
  // The API names the item ("Chicken Burger - Large", or just the product when it has one variant); older payloads fall back here.
  item: (row) => row.itemName ?? (row.variantName && row.variantName !== row.productName ? `${row.productName} - ${row.variantName}` : row.productName),
};

/** Money as the tables show it: each value rounded to 2 decimals (in cents) before it is added, so cards, groups and the detail
 * table always give the same total (a 4-decimal cost summed raw could say 31.16 where the rows add up to 31.15). */
export const toCents = (value) => Math.round((Number(value) || 0) * 100);

/** The waste this report counts: an invoiced order's waste is on its credit note and counted in the waste report (shown, not added). */
export const countedWaste = (row) => (row.wasteInWasteReport ? 0 : row.wasteValue);
export function sumMoney(rows, getValue) {
  return rows.reduce((cents, row) => cents + toCents(getValue(row)), 0) / 100;
}

/** Totals of the (filtered) voids per reason / employee / manager / item, most value first; the name is the latest void's. */
export function groupVoids(rows, by) {
  const groups = new Map();
  for (const row of rows) {
    const key = groupKey[by](row);
    const group = groups.get(key) ?? { key, name: groupName[by](row), latest: row.voidedAtUtc, count: 0, quantity: 0, amountCents: 0, wasteCents: 0, restockedCents: 0 };
    if (row.voidedAtUtc > group.latest) {
      group.latest = row.voidedAtUtc;
      group.name = groupName[by](row);
    }
    group.count += 1;
    group.quantity += Number(row.quantity) || 0;
    group.amountCents += toCents(row.amount);
    group.wasteCents += toCents(countedWaste(row));

    group.restockedCents += toCents(row.restockedValue);
    groups.set(key, group);
  }
  return [...groups.values()]
    .map(({ amountCents, wasteCents, restockedCents, ...group }) => ({ ...group, amount: amountCents / 100, wasteValue: wasteCents / 100, restockedValue: restockedCents / 100 }))
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
}

