// Recipe yield on the screens: the same rule as the backend (InventoryQuantityConversion). Recipes are NET; stock leaves
// GROSS = net x 100 / yield, rounded to 6 decimals, half away from zero.

export const FULL_YIELD = 100;

function roundHalfAwayFromZero(value, digits) {
  const factor = 10 ** digits;
  const scaled = Math.abs(value) * factor;
  const rounded = Math.round(Number(scaled.toPrecision(15))) / factor;
  return value < 0 ? -rounded : rounded;
}

export function grossFromNet(net, yieldPercent) {
  const amount = Number(net);
  const percent = Number(yieldPercent ?? FULL_YIELD);
  if (!Number.isFinite(amount) || !Number.isFinite(percent) || percent <= 0) return amount;
  if (percent === FULL_YIELD) return amount;
  return roundHalfAwayFromZero((amount * FULL_YIELD) / percent, 6);
}

/** The yield a recipe line uses: its own override, else the item's. */
export const effectiveYield = (override, itemYield) => (override === null || override === undefined ? Number(itemYield ?? FULL_YIELD) : Number(override));

/**
 * Parses a yield input. Empty -> null (for an override: use the item's). 1-100 with at most 2 decimals; an item counted in whole
 * units keeps 100. Returns { value, errorKey }.
 */
export function parseYield(input, { allowsFractional = true, allowEmpty = false } = {}) {
  const text = String(input ?? "").trim().replace(",", ".");
  if (text === "") return allowEmpty ? { value: null, errorKey: null } : { value: null, errorKey: "inventory.yield.invalid" };
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return { value: null, errorKey: "inventory.yield.invalid" };
  const value = Number(text);
  if (value < 1 || value > FULL_YIELD) return { value: null, errorKey: "inventory.yield.invalid" };
  if (!allowsFractional && value !== FULL_YIELD) return { value: null, errorKey: "inventory.yield.wholeUnits" };
  return { value, errorKey: null };
}
