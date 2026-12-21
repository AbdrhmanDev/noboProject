import { ArrowLeftRight, BarChart3, PackagePlus, ClipboardCheck, Coins, History, LayoutDashboard, PackageSearch, Trash2, Undo2 } from "lucide-react";

// The Inventory module's menu: [id, label key, icon].
export const INVENTORY_TABS = [
  ["overview", "inventory.tabs.overview", LayoutDashboard],
  ["stock", "inventory.tabs.stock", PackageSearch],
  ["ledger", "inventory.tabs.ledger", History],
  ["counts", "inventory.tabs.counts", ClipboardCheck],
  ["waste", "inventory.tabs.waste", Trash2],
  ["transfers", "inventory.tabs.transfers", ArrowLeftRight],
  ["reorder", "inventory.tabs.reorder", PackagePlus],
  ["valuation", "inventory.tabs.valuation", Coins],
  ["reports", "inventory.tabs.reports", BarChart3],
  ["refunds", "inventory.tabs.refunds", Undo2],
];
