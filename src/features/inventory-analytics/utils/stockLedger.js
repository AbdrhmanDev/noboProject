// Inventory phase 2, items 5 + 6: helpers for the stock ledger (ميزان المخزون) and the valuation as of a day.
import { ROUTES } from "../../../utils/routes";
import { presetRange } from "../../kitchen-analytics/utils/analyticsFormat";
import { lastDays } from "./prices";

export const LEDGER_PRESETS = ["7d", "30d", "90d", "custom"];
export const MAX_LEDGER_DAYS = 92;

/** The period of a preset (90d = the last 90 days), or the custom one. */
export const ledgerRange = (preset, custom) => (preset === "custom" ? custom : preset === "90d" ? lastDays(90) : presetRange(preset));

/** Today, local, as yyyy-mm-dd (the last day of the 7-day preset). */
export const today = () => presetRange("7d").to;

/** The ledger columns in reading order: what was there, what came in, what went out, the signed adjustments, what is left. */
export const LEDGER_IN = ["receipts", "transfersIn", "revaluation", "salesReturns"];
// Item 7: "writtenOff" = held waste leaving the books with its approved minutes; "writeOffHold" (signed) = pending waste moving to / back from "تالف".
export const LEDGER_OUT = ["sales", "transfersOut", "transitLoss", "waste", "writtenOff"];
export const LEDGER_ADJUST = ["countVariance", "manualAdjustments", "writeOffHold"];
export const LEDGER_COLUMNS = ["opening", ...LEDGER_IN, ...LEDGER_OUT, ...LEDGER_ADJUST, "closing"];

const WRITE_OFF_COLUMNS = ["writtenOff", "writeOffHold"];

/**
 * The columns to show: the two write-off columns only when the company has pending write-off (inventory.writeOff) and the answer has
 * anything in them; the difference always adds every column (a missing one is 0).
 */
export function ledgerColumns(showWriteOff) {
  const keep = (keys) => (showWriteOff ? keys : keys.filter((key) => !WRITE_OFF_COLUMNS.includes(key)));
  return { in: LEDGER_IN, out: keep(LEDGER_OUT), adjust: keep(LEDGER_ADJUST), all: keep(LEDGER_COLUMNS) };
}

/** Anything moved in the write-off columns (any row, location or total), so they are worth showing. */
export function hasWriteOffMovements(data) {
  const used = (columns) => WRITE_OFF_COLUMNS.some((key) => Number(columns?.[key]?.quantity ?? 0) !== 0 || Number(columns?.[key]?.value ?? 0) !== 0);
  return Boolean(data) && (used(data.totals) || (data.locations ?? []).some((row) => used(row.columns)) || (data.rows ?? []).some((row) => used(row.columns)));
}

/** A drill-down line's column (as the API names it) -> the ledger column key. */
export const columnKey = (column) => (column ? column.charAt(0).toLowerCase() + column.slice(1) : "");

/** Opening + in - out + adjustments - closing (values, or quantities of one item): 0 when the row adds up. */
export function ledgerDifference(columns, field = "value") {
  const v = (key) => Number(columns?.[key]?.[field] ?? 0);
  return v("opening") + LEDGER_IN.reduce((sum, key) => sum + v(key), 0) - LEDGER_OUT.reduce((sum, key) => sum + v(key), 0)
    + LEDGER_ADJUST.reduce((sum, key) => sum + v(key), 0) - v("closing");
}

/**
 * Where a drill-down line's document opens: counts / waste / transfers / valuations on the inventory page and receipts on their purchase
 * order (all of the current branch only -- those pages read the current branch), the sales order of a sale, a return or a credit note.
 * Null when there is nothing to open.
 */
export function documentLink(line, currentBranchId) {
  const sameBranch = line.branchId === currentBranchId;
  switch (line.documentType) {
    case "Count": return sameBranch ? `${ROUTES.INVENTORY}?tab=counts&count=${line.documentId}` : null;
    case "Waste": return sameBranch ? `${ROUTES.INVENTORY}?tab=waste&waste=${line.documentId}` : null;
    case "Transfer": return sameBranch ? `${ROUTES.INVENTORY}?tab=transfers&transfer=${line.documentId}` : null;
    case "WriteOff": return sameBranch ? `${ROUTES.INVENTORY}?tab=waste&writeoff=${line.documentId}` : null;
    case "Valuation": return sameBranch ? `${ROUTES.INVENTORY}?tab=valuation&valuation=${line.documentId}` : null;
    case "GoodsReceipt": return sameBranch && line.purchaseOrderId ? ROUTES.PURCHASE_ORDER_DETAILS.replace(":purchaseOrderId", line.purchaseOrderId) : null;
    case "SalesOrder":
    case "CreditNote": return line.salesOrderId && sameBranch ? ROUTES.SALES_ORDER_DETAILS.replace(":orderId", line.salesOrderId) : null;
    default: return null;
  }
}

/** Why an item has no complete cost, as message keys (most important first). */
export function uncostedReasons(item) {
  return [
    item.noCostNow && "inventoryAnalytics.uncosted.reason.noCostNow",
    item.zeroCostLines > 0 && "inventoryAnalytics.uncosted.reason.zeroCost",
    item.unvaluedLines > 0 && "inventoryAnalytics.uncosted.reason.unvalued",
  ].filter(Boolean);
}

const num = (value) => (value === null || value === undefined ? null : Number(value));

export function ledgerCsvColumns(t, keys = LEDGER_COLUMNS) {
  return [
    { header: t("inventoryAnalytics.ledger.col.branch"), value: (row) => row.branchName },
    { header: t("inventoryAnalytics.ledger.col.location"), value: (row) => row.locationName },
    { header: t("inventoryAnalytics.stock.col.code"), value: (row) => row.code },
    { header: t("inventoryAnalytics.stock.col.item"), value: (row) => row.name },
    { header: t("inventoryAnalytics.stock.col.category"), value: (row) => row.categoryName ?? "" },
    { header: t("inventoryAnalytics.stock.col.unit"), value: (row) => row.unitSymbol },
    ...keys.flatMap((key) => [
      { header: `${t(`inventoryAnalytics.ledger.col.${key}`)} — ${t("inventoryAnalytics.ledger.quantity")}`, value: (row) => num(row.columns[key]?.quantity) },
      { header: `${t(`inventoryAnalytics.ledger.col.${key}`)} — ${t("inventoryAnalytics.ledger.value")}`, value: (row) => num(row.columns[key]?.value) },
    ]),
    { header: t("inventoryAnalytics.ledger.col.uncostedLines"), value: (row) => row.columns.closing.uncostedLines },
    { header: t("inventoryAnalytics.stock.col.costMissing"), value: (row) => row.costMissing },
  ];
}

export function ledgerLinesCsvColumns(t) {
  return [
    { header: t("inventoryAnalytics.ledger.col.date"), value: (line) => line.createdAtUtc },
    { header: t("inventoryAnalytics.ledger.col.column"), value: (line) => t(`inventoryAnalytics.ledger.col.${columnKey(line.column)}`) },
    { header: t("inventoryAnalytics.ledger.col.document"), value: (line) => (line.documentType ? t(`inventoryAnalytics.ledger.doc.${line.documentType}`) : "") },
    { header: t("inventoryAnalytics.ledger.col.number"), value: (line) => line.documentNumber ?? "" },
    { header: t("inventoryAnalytics.ledger.col.reason"), value: (line) => line.reason ?? "" },
    { header: t("inventoryAnalytics.ledger.col.quantityDelta"), value: (line) => num(line.quantityDelta) },
    { header: t("inventoryAnalytics.ledger.col.unitCost"), value: (line) => num(line.unitCost) },
    { header: t("inventoryAnalytics.ledger.col.valueDelta"), value: (line) => num(line.valueDelta) },
    { header: t("inventoryAnalytics.ledger.col.runningQuantity"), value: (line) => num(line.runningQuantity) },
    { header: t("inventoryAnalytics.ledger.col.runningValue"), value: (line) => num(line.runningValue) },
    { header: t("inventoryAnalytics.stock.col.costMissing"), value: (line) => line.uncosted },
  ];
}

export function valuationCsvColumns(t) {
  return [
    { header: t("inventoryAnalytics.ledger.col.branch"), value: (row) => row.branchName },
    { header: t("inventoryAnalytics.ledger.col.location"), value: (row) => row.locationName },
    { header: t("inventoryAnalytics.stock.col.code"), value: (row) => row.code },
    { header: t("inventoryAnalytics.stock.col.item"), value: (row) => row.name },
    { header: t("inventoryAnalytics.stock.col.category"), value: (row) => row.categoryName ?? "" },
    { header: t("inventoryAnalytics.stock.col.unit"), value: (row) => row.unitSymbol },
    { header: t("inventoryAnalytics.stock.col.quantity"), value: (row) => num(row.quantity) },
    { header: t("inventoryAnalytics.valuation.col.average"), value: (row) => num(row.averageUnitCost) },
    { header: t("inventoryAnalytics.stock.col.value"), value: (row) => num(row.value) },
    { header: t("inventoryAnalytics.ledger.col.uncostedLines"), value: (row) => row.uncostedLines },
    { header: t("inventoryAnalytics.stock.col.costMissing"), value: (row) => row.costMissing },
  ];
}

export function uncostedCsvColumns(t) {
  return [
    { header: t("inventoryAnalytics.ledger.col.branch"), value: (row) => row.branchName },
    { header: t("inventoryAnalytics.ledger.col.location"), value: (row) => row.locationName },
    { header: t("inventoryAnalytics.stock.col.code"), value: (row) => row.code },
    { header: t("inventoryAnalytics.stock.col.item"), value: (row) => row.name },
    { header: t("inventoryAnalytics.stock.col.quantity"), value: (row) => num(row.quantityOnHand) },
    { header: t("inventoryAnalytics.uncosted.col.reasons"), value: (row) => uncostedReasons(row).map((key) => t(key)).join(" / ") },
    { header: t("inventoryAnalytics.uncosted.col.zeroCost"), value: (row) => row.zeroCostLines },
    { header: t("inventoryAnalytics.uncosted.col.unvalued"), value: (row) => row.unvaluedLines },
  ];
}
