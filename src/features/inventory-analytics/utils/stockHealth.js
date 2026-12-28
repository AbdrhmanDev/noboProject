// Inventory Phase 4.4: helpers for COGS, days on hand and dead / slow stock.

/** The scope select's value -> the API scope: "branch" (the current branch), "company", or "loc:<id>" (a location of the current branch). */
export function scopeOf(value, branchId) {
  if (value === "company") return { branchId: null, locationId: null };
  if (typeof value === "string" && value.startsWith("loc:")) return { branchId, locationId: value.slice(4) };
  return { branchId, locationId: null };
}

/** A whole number typed in a field, kept between min and max; anything else -> null (the field shows an error, nothing is asked). */
export function wholeNumber(text, min, max) {
  const trimmed = String(text ?? "").trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return value >= min && value <= max ? value : null;
}

/** The error code of a failed report request (e.g. InventoryReport.AllBranchesDenied), or null. */
export const errorCode = (error) => error?.response?.data?.errors?.[0]?.code ?? null;

/** The COGS columns in their reading order: what came in, what went out, then the consumption and losses that make the total. */
export const COGS_FLOW = ["opening", "receipts", "revaluation", "transfersIn", "transfersOut", "closing"];
export const COGS_USE = ["sold", "refundWaste", "voidWaste", "wasteDocuments", "transitLoss", "countVariance", "manualAdjustments"];

/** Losses = everything in the total except what was sold. */
export const lossesOf = (values) => COGS_USE.filter((key) => key !== "sold").reduce((sum, key) => sum + Number(values[key] ?? 0), 0);

/** Rounding noise below half a cent is not a difference. */
export const isBalanced = (difference) => Math.abs(Number(difference ?? 0)) < 0.005;

export function cogsCsvColumns(t) {
  return [
    { header: t("inventoryAnalytics.stock.col.code"), value: (row) => row.code },
    { header: t("inventoryAnalytics.stock.col.item"), value: (row) => row.name },
    { header: t("inventoryAnalytics.stock.col.category"), value: (row) => row.categoryName ?? "" },
    { header: t("inventoryAnalytics.stock.col.unit"), value: (row) => row.unitSymbol },
    { header: t("inventoryAnalytics.cogs.col.openingQuantity"), value: (row) => Number(row.openingQuantity) },
    { header: t("inventoryAnalytics.cogs.col.closingQuantity"), value: (row) => Number(row.closingQuantity) },
    ...[...COGS_FLOW, ...COGS_USE, "totalWithLosses", "difference"].map((key) => ({
      header: t(`inventoryAnalytics.cogs.col.${key}`),
      value: (row) => Number(row.values[key]),
    })),
    { header: t("inventoryAnalytics.stock.col.costMissing"), value: (row) => row.costMissing },
    { header: t("inventoryAnalytics.stock.col.uncostedLines"), value: (row) => row.uncostedLines ?? 0 },
  ];
}

export function daysOnHandCsvColumns(t) {
  return [
    { header: t("inventoryAnalytics.stock.col.code"), value: (row) => row.code },
    { header: t("inventoryAnalytics.stock.col.item"), value: (row) => row.name },
    { header: t("inventoryAnalytics.stock.col.category"), value: (row) => row.categoryName ?? "" },
    { header: t("inventoryAnalytics.stock.col.unit"), value: (row) => row.unitSymbol },
    { header: t("inventoryAnalytics.stock.col.quantity"), value: (row) => Number(row.quantity) },
    { header: t("inventoryAnalytics.stock.col.value"), value: (row) => Number(row.value) },
    { header: t("inventoryAnalytics.stock.col.usage"), value: (row) => Number(row.usageQuantity) },
    { header: t("inventoryAnalytics.coverage.col.daily"), value: (row) => (row.averageDailyUsage == null ? null : Number(row.averageDailyUsage)) },
    { header: t("inventoryAnalytics.coverage.col.days"), value: (row) => (row.daysOnHand == null ? null : Number(row.daysOnHand)) },
    { header: t("inventoryAnalytics.stock.col.lastUsed"), value: (row) => row.lastUsedAtUtc ?? "" },
    { header: t("inventoryAnalytics.stock.col.costMissing"), value: (row) => row.costMissing },
    { header: t("inventoryAnalytics.stock.col.uncostedLines"), value: (row) => row.uncostedLines ?? 0 },
  ];
}

export function slowStockCsvColumns(t) {
  return [
    { header: t("inventoryAnalytics.slow.col.status"), value: (row) => t(`inventoryAnalytics.slow.status.${row.status}`) },
    ...daysOnHandCsvColumns(t).filter((column) => column.header !== t("inventoryAnalytics.coverage.col.daily")),
    { header: t("inventoryAnalytics.slow.col.since"), value: (row) => row.daysSinceLastUse },
  ];
}

export const MAX_TURNOVER_DAYS = 366;

/** A custom turnover period: both days, in order, at most 366 days (the analytics range message keys). */
export function turnoverRangeError(from, to) {
  if (!from || !to) return "kitchenAnalytics.range.required";
  const days = Math.round((new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / 86_400_000) + 1;
  if (days < 1) return "kitchenAnalytics.range.backwards";
  return days > MAX_TURNOVER_DAYS ? "kitchenAnalytics.range.tooLong" : null;
}

export function turnoverCsvColumns(t) {
  return [
    { header: t("inventoryAnalytics.stock.col.code"), value: (row) => row.code },
    { header: t("inventoryAnalytics.stock.col.item"), value: (row) => row.name },
    { header: t("inventoryAnalytics.stock.col.category"), value: (row) => row.categoryName ?? "" },
    { header: t("inventoryAnalytics.turnover.col.opening"), value: (row) => Number(row.openingValue) },
    { header: t("inventoryAnalytics.turnover.col.closing"), value: (row) => Number(row.closingValue) },
    { header: t("inventoryAnalytics.turnover.col.average"), value: (row) => Number(row.averageValue) },
    { header: t("inventoryAnalytics.stock.col.usage"), value: (row) => Number(row.usageQuantity) },
    { header: t("inventoryAnalytics.turnover.col.usageValue"), value: (row) => Number(row.usageValue) },
    { header: t("inventoryAnalytics.turnover.col.turnover"), value: (row) => (row.turnover == null ? null : Number(row.turnover)) },
    { header: t("inventoryAnalytics.turnover.col.daysPerTurn"), value: (row) => (row.daysPerTurn == null ? null : Number(row.daysPerTurn)) },
    { header: t("inventoryAnalytics.stock.col.costMissing"), value: (row) => row.costMissing },
    { header: t("inventoryAnalytics.stock.col.uncostedLines"), value: (row) => row.uncostedLines ?? 0 },
  ];
}
