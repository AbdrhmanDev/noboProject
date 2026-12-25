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
  item: (row) => (row.variantName && row.variantName !== row.productName ? `${row.productName} — ${row.variantName}` : row.productName),
};

/** Totals of the (filtered) voids per reason / employee / manager / item, most value first; the name is the latest void's. */
export function groupVoids(rows, by) {
  const groups = new Map();
  for (const row of rows) {
    const key = groupKey[by](row);
    const group = groups.get(key) ?? { key, name: groupName[by](row), latest: row.voidedAtUtc, count: 0, quantity: 0, amount: 0, wasteValue: 0, restockedValue: 0 };
    if (row.voidedAtUtc > group.latest) {
      group.latest = row.voidedAtUtc;
      group.name = groupName[by](row);
    }
    group.count += 1;
    group.quantity += Number(row.quantity) || 0;
    group.amount += Number(row.amount) || 0;
    group.wasteValue += Number(row.wasteValue) || 0;
    group.restockedValue += Number(row.restockedValue) || 0;
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
}

