// Inventory Phase 4.1: helpers for the AvT screen.

/** The guided check, in the order to look. */
export const CHECK_STEPS = ["RecipeAndPrice", "Counts", "PhysicalLoss"];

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
