// Inventory Phase 4.1: helpers for the AvT screen.
import { businessToday } from "../../../shared/utils/businessDay";

/** The guided check, in the order to look. */
export const CHECK_STEPS = ["RecipeAndPrice", "Counts", "PhysicalLoss"];

/** Item 9: how many items the period view lists (owner decision 10: 20 by default, or 50). */
export const AVT_TOPS = [20, 50];

const iso = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** A preset period ending today: 7d, 30d or 90d (the server takes at most 92 days). */
export function periodRange(preset, today = businessToday()) {
  const days = preset === "7d" ? 7 : preset === "90d" ? 90 : 30;
  const to = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const from = new Date(to);
  from.setDate(from.getDate() - (days - 1));
  return { from: iso(from), to: iso(to) };
}

/** The CSV of the period's top items (values as plain numbers). */
export function avtPeriodCsvColumns(t) {
  return [
    { header: t("inventoryAnalytics.avtPeriod.csv.code"), value: (row) => row.code },
    { header: t("inventoryAnalytics.avt.col.item"), value: (row) => row.name },
    { header: t("inventoryAnalytics.avt.col.category"), value: (row) => row.categoryName ?? "" },
    { header: t("inventoryAnalytics.avtPeriod.col.abc"), value: (row) => row.abc },
    { header: t("inventoryAnalytics.avtPeriod.csv.unit"), value: (row) => row.unitSymbol },
    { header: t("inventoryAnalytics.avt.col.theoreticalQuantity"), value: (row) => Number(row.theoreticalQuantity) },
    { header: t("inventoryAnalytics.avt.col.actualQuantity"), value: (row) => Number(row.actualQuantity) },
    { header: t("inventoryAnalytics.avtPeriod.col.gapQuantity"), value: (row) => Number(row.gapQuantity) },
    { header: t("inventoryAnalytics.avt.col.theoretical"), value: (row) => Number(row.theoreticalValue) },
    { header: t("inventoryAnalytics.avt.col.actual"), value: (row) => Number(row.actualValue) },
    { header: t("inventoryAnalytics.avtPeriod.col.gapValue"), value: (row) => Number(row.gapValue) },
    { header: t("inventoryAnalytics.avtPeriod.col.gapPercent"), value: (row) => (row.gapPercentOfTheoretical == null ? "" : Number(row.gapPercentOfTheoretical)) },
    { header: t("inventoryAnalytics.avtPeriod.col.waste"), value: (row) => Number(row.wasteValue) },
    { header: t("inventoryAnalytics.avtPeriod.col.manual"), value: (row) => Number(row.manualAdjustmentValue) },
    { header: t("inventoryAnalytics.avtPeriod.col.unexplained"), value: (row) => Number(row.unexplainedValue) },
    { header: t("inventoryAnalytics.avt.col.afterValue"), value: (row) => Number(row.afterToleranceValue) },
  ];
}

/** Review item د: the CSV of one count's AvT lines (values as plain numbers). */
export function avtCsvColumns(t) {
  return [
    { header: t("inventoryAnalytics.avtPeriod.csv.code"), value: (row) => row.code },
    { header: t("inventoryAnalytics.avt.col.item"), value: (row) => row.name },
    { header: t("inventoryAnalytics.avt.col.category"), value: (row) => row.categoryName ?? "" },
    { header: t("inventoryAnalytics.avtPeriod.csv.unit"), value: (row) => row.unitSymbol },
    { header: t("inventoryAnalytics.avt.col.theoreticalQuantity"), value: (row) => Number(row.theoreticalQuantity) },
    { header: t("inventoryAnalytics.avt.col.actualQuantity"), value: (row) => Number(row.actualQuantity) },
    { header: t("inventoryAnalytics.avt.col.gapQuantity"), value: (row) => Number(row.gapQuantity) },
    { header: t("inventoryAnalytics.avt.col.tolerance"), value: (row) => (row.tolerancePercent == null ? "" : Number(row.tolerancePercent)) },
    { header: t("inventoryAnalytics.avt.col.afterQuantity"), value: (row) => Number(row.afterToleranceQuantity) },
    { header: t("inventoryAnalytics.avt.col.afterValue"), value: (row) => Number(row.afterToleranceValue) },
  ];
}

/**
 * A percent typed by the user: "" = null (inherit / not set); a number with at most 2 decimals = that number; anything else = undefined
 * (refused before it is sent). The ranges are the server's to check.
 */
export function parsePercent(text) {
  const value = String(text ?? "").trim().replace(",", ".");
  if (value === "") return null;
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return undefined;
  return Number(value);
}
