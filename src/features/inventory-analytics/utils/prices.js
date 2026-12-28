// Inventory Phase 4.3: helpers for the prices screen.
import { isoDate } from "../../kitchen-analytics/utils/analyticsFormat";
import { businessToday } from "../../../shared/utils/businessDay";

/** The last n days of the company, today included. */
export function lastDays(days, today = businessToday()) {
  const to = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const from = new Date(to);
  from.setDate(from.getDate() - (days - 1));
  return { from: isoDate(from), to: isoDate(to) };
}

/** The recipe cost at which the variant reaches its max food cost (max % of its net price), or null. */
export const maxCostLine = (history) =>
  history.maxFoodCostPercent != null && history.netPrice != null ? (Number(history.maxFoodCostPercent) * Number(history.netPrice)) / 100 : null;

/** "Product · Variant", or the product alone when the variant name adds nothing. */
export const variantName = (row) =>
  row.variantName && !["Standard", "Regular"].includes(row.variantName) && row.variantName !== row.productName ? `${row.productName} · ${row.variantName}` : row.productName;

/** The tab the page opens on: ?tab=prices / avt / menu in the address (hash or search), else menu engineering. */
export function initialTab(views, location = typeof window === "undefined" ? null : window.location) {
  const query = location ? (location.hash.split("?")[1] ?? location.search.replace(/^\?/, "")) : "";
  const tab = new URLSearchParams(query).get("tab");
  return views.includes(tab) ? tab : views[0];
}

/** Review item د: the CSV of the price movers (values as plain numbers). */
export function pricesCsvColumns(t) {
  const n = (value) => (value === null || value === undefined ? "" : Number(value));
  return [
    { header: t("inventoryAnalytics.avtPeriod.csv.code"), value: (row) => row.code },
    { header: t("inventoryAnalytics.avt.col.item"), value: (row) => row.name },
    { header: t("inventoryAnalytics.prices.col.last"), value: (row) => n(row.lastPrice) },
    { header: t("inventoryAnalytics.prices.col.previous"), value: (row) => n(row.previousPrice) },
    { header: t("inventoryAnalytics.prices.col.change"), value: (row) => n(row.changePercent) },
    { header: t("inventoryAnalytics.prices.col.vsAverage"), value: (row) => n(row.vsAveragePercent) },
    { header: t("inventoryAnalytics.prices.col.bought"), value: (row) => n(row.quantityBought) },
    { header: t("inventoryAnalytics.avtPeriod.csv.unit"), value: (row) => row.unitSymbol },
    { header: t("inventoryAnalytics.prices.col.impact"), value: (row) => n(row.impact) },
    { header: t("inventoryAnalytics.prices.col.menu"), value: (row) => row.affectedVariantCount ?? 0 },
  ];
}
