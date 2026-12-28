// Inventory Phase 4.2: helpers for the menu engineering screen.

export const MENU_CLASSES = ["Star", "Plowhorse", "Puzzle", "Dog"];

// Validated categorical colours (dataviz validator, light and dark surfaces), in this fixed order. Never alone: every mark has a label,
// the legend and the table name the class.
export const CLASS_COLOR = {
  Star: "var(--me-star)",
  Plowhorse: "var(--me-plowhorse)",
  Puzzle: "var(--me-puzzle)",
  Dog: "var(--me-dog)",
};

/** A category key the select can hold ("" = no category). */
export const categoryKey = (category) => category.categoryId ?? "";

/**
 * The category's variants grouped by product (sizes differ in price and cost, so each variant is classified on its own; the table
 * shows them under their product). Products are ordered by their total margin, variants inside by theirs.
 */
export function groupByProduct(items) {
  const groups = new Map();
  for (const item of items) {
    const group = groups.get(item.productId) ?? { productId: item.productId, productName: item.productName, totalContributionMargin: 0, items: [] };
    group.totalContributionMargin += Number(item.totalContributionMargin);
    group.items.push(item);
    groups.set(item.productId, group);
  }
  return [...groups.values()]
    .map((group) => ({ ...group, items: [...group.items].sort((a, b) => b.totalContributionMargin - a.totalContributionMargin) }))
    .sort((a, b) => b.totalContributionMargin - a.totalContributionMargin);
}

/** "Regular"/"Standard" or the product's own name says nothing: show the variant name only when it adds something. */
export const variantLabel = (item) =>
  item.variantName && !["Standard", "Regular"].includes(item.variantName) && item.variantName !== item.productName ? item.variantName : "";

/** The movement since the previous period: null when unchanged or not classified then. */
export const movement = (item) => (item.previousClass && item.previousClass !== item.class ? item.previousClass : null);

/** Food cost % against the company target: "over" when above it (the target arrives with the settings in 4.1; until then none). */
export const foodCostTone = (percent, target) => (percent == null || target == null ? "neutral" : Number(percent) > Number(target) ? "over" : "ok");

/** Review item د: the CSV of one category's variants (plain numbers, the class by its translated name). */
export function menuCsvColumns(t) {
  const n = (value) => (value === null || value === undefined ? "" : Number(value));
  return [
    { header: t("inventoryAnalytics.menu.col.item"), value: (item) => item.productName },
    { header: t("inventoryAnalytics.menu.csv.variant"), value: (item) => variantLabel(item) },
    { header: t("inventoryAnalytics.menu.col.class"), value: (item) => t(`inventoryAnalytics.menu.class.${item.class}`) },
    { header: t("inventoryAnalytics.menu.col.quantity"), value: (item) => n(item.quantity) },
    { header: t("inventoryAnalytics.menu.col.mix"), value: (item) => n(item.menuMixPercent) },
    { header: t("inventoryAnalytics.menu.col.price"), value: (item) => n(item.averagePrice) },
    { header: t("inventoryAnalytics.menu.col.cost"), value: (item) => n(item.averageCost) },
    { header: t("inventoryAnalytics.menu.col.cm"), value: (item) => n(item.contributionMargin) },
    { header: t("inventoryAnalytics.menu.col.totalCm"), value: (item) => n(item.totalContributionMargin) },
    { header: t("inventoryAnalytics.menu.col.foodCost"), value: (item) => n(item.foodCostPercent) },
  ];
}
