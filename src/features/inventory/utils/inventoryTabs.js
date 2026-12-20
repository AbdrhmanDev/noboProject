import { BarChart3, Coins, History, LayoutDashboard, PackageSearch, Undo2 } from "lucide-react";

// The Inventory module's menu: [id, label key, icon].
export const INVENTORY_TABS = [
  ["overview", "inventory.tabs.overview", LayoutDashboard],
  ["stock", "inventory.tabs.stock", PackageSearch],
  ["ledger", "inventory.tabs.ledger", History],
  ["valuation", "inventory.tabs.valuation", Coins],
  ["reports", "inventory.tabs.reports", BarChart3],
  ["refunds", "inventory.tabs.refunds", Undo2],
];
