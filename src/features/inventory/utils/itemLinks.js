// Report review item ب (owner 2026-12-29): an item in a report opens its card (Inventory → Stock → the item), and "الحركات" opens the
// stock movements of that item for the report's period (company days; see InventoryLedgerPanel).
import { ROUTES } from "../../../utils/routes";

const query = (entries) => {
  const params = new URLSearchParams();
  Object.entries(entries).forEach(([key, value]) => value && params.set(key, value));
  return params.toString();
};

export const itemCardHref = (itemId, locationId) => `${ROUTES.INVENTORY}?${query({ tab: "stock", item: itemId, location: locationId })}`;

export const itemLedgerHref = (itemId, { from, to, locationId } = {}) =>
  `${ROUTES.INVENTORY}?${query({ tab: "ledger", item: itemId, location: locationId, from, to })}`;
