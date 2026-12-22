// The order types the POS offers. Dine-in needs RESTAURANT (tables): with RESTAURANT off the backend refuses a dine-in order, so the
// button is not shown at all (owner decision 2026-12-22, first SelfHosted customer). Takeaway stays first and is the default.
export const ALL_ORDER_TYPES = ["Takeaway", "DineIn", "Delivery"];
export const DEFAULT_ORDER_TYPE = "Takeaway";

export function availableOrderTypes(restaurantEnabled) {
  return restaurantEnabled ? ALL_ORDER_TYPES : ALL_ORDER_TYPES.filter((type) => type !== "DineIn");
}
