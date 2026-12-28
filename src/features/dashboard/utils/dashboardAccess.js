import {
  ENTITLEMENT_INVENTORY,
  ENTITLEMENT_POS,
  ENTITLEMENT_PROCUREMENT,
  ENTITLEMENT_RESTAURANT_KITCHEN,
} from "../../companies/constants/entitlementCodes";
import { FEATURE_INVENTORY_ANALYTICS, FEATURE_KITCHEN_ANALYTICS, FEATURE_LOSS_PREVENTION } from "../../feature-flags/constants/featureCodes";

// Which dashboard blocks this user sees. There is no page-level gate: each block asks for what the page it
// summarizes asks for (the same rules as the sidebar / routes), and the backend re-checks every call anyway.
export function dashboardBlocks(access) {
  const company = Boolean(access?.hasCompany);
  const can = (permission) => company && access.hasPermission(permission);
  const owns = (code) => company && access.hasEntitlement(code);
  return {
    sales: can("SalesOrders.View"),
    kitchen: owns(ENTITLEMENT_RESTAURANT_KITCHEN) && access.featureOn(FEATURE_KITCHEN_ANALYTICS) && can("Kitchen.Analytics"),
    kitchenLate: owns(ENTITLEMENT_RESTAURANT_KITCHEN) && can("Kitchen.View"),
    shifts: owns(ENTITLEMENT_POS) && can("Pos.View"),
    purchases: owns(ENTITLEMENT_PROCUREMENT) && can("Purchases.View"),
    edgeAgents: can("EdgeAgents.View"),
    compliance: can("Compliance.Manage"),
    stock: owns(ENTITLEMENT_INVENTORY) && can("Inventory.View"),
    // Inventory Phase 2, step 3: transfers in transit too long (for the sending and the receiving branch).
    transfers: owns(ENTITLEMENT_INVENTORY) && (can("Inventory.View") || can("Inventory.Transfer")),
    // Inventory Phase 4.3: price rises of the last 7 days and items over their max food cost (inventory.analytics + Inventory.Analytics).
    prices: owns(ENTITLEMENT_INVENTORY) && access.featureOn(FEATURE_INVENTORY_ANALYTICS) && can("Inventory.Analytics"),
    // Item 8b: loss-prevention alerts of the last 7 days nobody reviewed (reports.lossPrevention + Owner or Reports.LossPrevention).
    lossPrevention: company && access.featureOn(FEATURE_LOSS_PREVENTION) && can("Reports.LossPrevention"),
  };
}

/** Is there anything at all for the "needs attention" block to check? (approvals are counted separately) */
export const hasAttentionSources = (blocks) =>
  blocks.sales || blocks.kitchenLate || blocks.shifts || blocks.purchases || blocks.edgeAgents || blocks.compliance || blocks.stock || blocks.transfers || blocks.prices || blocks.lossPrevention;
