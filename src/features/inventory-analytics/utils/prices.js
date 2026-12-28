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
