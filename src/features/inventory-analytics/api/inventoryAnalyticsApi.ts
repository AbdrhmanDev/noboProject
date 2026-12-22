import { useQuery } from "@tanstack/react-query";
import { httpClient } from "../../../shared/api/httpClient";

// Inventory Phase 4.2: menu engineering (GET .../branches/{branchId}/inventory/analytics/menu-engineering).

export type MenuClass = "Star" | "Plowhorse" | "Puzzle" | "Dog";

export type MenuEngineeringItem = {
  productVariantId: string;
  productId: string;
  productName: string;
  variantName: string;
  quantity: number;
  menuMixPercent: number;
  netSales: number;
  netCost: number;
  averagePrice: number;
  averageCost: number;
  contributionMargin: number;
  totalContributionMargin: number;
  foodCostPercent: number | null;
  isPopular: boolean;
  isHighMargin: boolean;
  class: MenuClass;
  previousClass: MenuClass | null;
};

export type MenuEngineeringCategory = {
  categoryId: string | null;
  categoryName: string | null;
  itemCount: number;
  quantity: number;
  netSales: number;
  totalContributionMargin: number;
  popularityThresholdPercent: number;
  averageContributionMargin: number;
  items: MenuEngineeringItem[];
};

export type MenuEngineeringExcluded = {
  productVariantId: string;
  productId: string;
  productName: string;
  variantName: string;
  categoryName: string | null;
  quantity: number;
  netSales: number;
  reason: "CostMissing" | "NoRecipe" | "NoNetQuantity";
};

export type MenuEngineering = {
  fromDay: string;
  toDay: string;
  previousFromDay: string;
  previousToDay: string;
  timeZone: string;
  netSales: number;
  netCost: number;
  totalContributionMargin: number;
  foodCostPercent: number | null;
  classCounts: Record<MenuClass, number>;
  categories: MenuEngineeringCategory[];
  excluded: MenuEngineeringExcluded[];
};

export const inventoryAnalyticsApi = {
  menuEngineering: async (companyId: string, branchId: string, from: string, to: string) =>
    (await httpClient.get<MenuEngineering>(`/api/companies/${companyId}/branches/${branchId}/inventory/analytics/menu-engineering`, { params: { from, to } })).data,
};

export const useMenuEngineering = (companyId?: string | null, branchId?: string | null, from?: string, to?: string, enabled = true) =>
  useQuery({
    queryKey: ["inventory-analytics", companyId || "", branchId || "", "menu-engineering", from || "", to || ""],
    queryFn: () => inventoryAnalyticsApi.menuEngineering(companyId as string, branchId as string, from as string, to as string),
    enabled: Boolean(companyId && branchId && from && to && enabled),
  });
