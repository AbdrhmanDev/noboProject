import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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

// Inventory Phase 4.1: actual vs theoretical (GET .../inventory/analytics/avt?count=) and its tolerances / settings (Inventory.Configure).
export type AvtCountOption = { countId: string; number: number; inventoryLocationId: string; postedAtUtc: string };

export type AvtLine = {
  inventoryItemId: string;
  code: string;
  name: string;
  unitSymbol: string;
  categoryName: string | null;
  theoreticalQuantity: number;
  actualQuantity: number;
  gapQuantity: number;
  theoreticalValue: number;
  actualValue: number;
  gapValue: number;
  wasteQuantity: number;
  wasteValue: number;
  manualAdjustmentValue: number;
  unexplainedValue: number;
  tolerancePercent: number;
  toleranceSource: "Item" | "Category" | "Company";
  allowanceQuantity: number;
  afterToleranceQuantity: number;
  afterToleranceValue: number;
  isFlagged: boolean;
};

export type AvtCategory = {
  categoryId: string | null;
  categoryName: string | null;
  categoryTolerancePercent: number | null;
  theoreticalValue: number;
  actualValue: number;
  gapValue: number;
  afterToleranceValue: number;
  theoreticalPercent: number | null;
  actualPercent: number | null;
};

export type AvtCheck = { step: "RecipeAndPrice" | "Counts" | "PhysicalLoss"; key: string; count: number; value: number | null; examples: string[] };

export type Avt = {
  countId: string | null;
  countNumber: number | null;
  fromUtc: string | null;
  toUtc: string | null;
  counts: AvtCountOption[];
  netSales: number | null;
  theoreticalValue: number;
  actualValue: number;
  gapValue: number;
  afterToleranceValue: number;
  theoreticalPercent: number | null;
  actualPercent: number | null;
  gapPoints: number | null;
  gapPercentOfTheoretical: number | null;
  targetFoodCostPercent: number;
  categories: AvtCategory[];
  lines: AvtLine[];
  topLeaks: AvtLine[];
  checks: AvtCheck[];
  notComparable: { inventoryItemId: string; code: string; name: string; why: string }[];
};

export type AnalyticsSettingsBody = { defaultVarianceTolerancePercent: number; targetFoodCostPercent: number; priceAlertPercent: number };

export const inventoryAnalyticsApi = {
  avt: async (companyId: string, branchId: string, count?: string | null) =>
    (await httpClient.get<Avt>(`/api/companies/${companyId}/branches/${branchId}/inventory/analytics/avt`, { params: count ? { count } : {} })).data,
  setItemTolerance: async (companyId: string, itemId: string, percent: number | null) =>
    (await httpClient.put<number | null>(`/api/companies/${companyId}/inventory/items/${itemId}/variance-tolerance`, { percent })).data,
  setCategoryTolerance: async (companyId: string, categoryId: string, percent: number | null) =>
    (await httpClient.put<number | null>(`/api/companies/${companyId}/inventory/categories/${categoryId}/variance-tolerance`, { percent })).data,
  updateSettings: async (companyId: string, body: AnalyticsSettingsBody) =>
    (await httpClient.put(`/api/companies/${companyId}/inventory/settings/analytics`, body)).data,

  menuEngineering: async (companyId: string, branchId: string, from: string, to: string) =>
    (await httpClient.get<MenuEngineering>(`/api/companies/${companyId}/branches/${branchId}/inventory/analytics/menu-engineering`, { params: { from, to } })).data,
};

export const useMenuEngineering = (companyId?: string | null, branchId?: string | null, from?: string, to?: string, enabled = true) =>
  useQuery({
    queryKey: ["inventory-analytics", companyId || "", branchId || "", "menu-engineering", from || "", to || ""],
    queryFn: () => inventoryAnalyticsApi.menuEngineering(companyId as string, branchId as string, from as string, to as string),
    enabled: Boolean(companyId && branchId && from && to && enabled),
  });

export const useAvt = (companyId?: string | null, branchId?: string | null, count?: string | null) =>
  useQuery({
    queryKey: ["inventory-analytics", companyId || "", branchId || "", "avt", count || "latest"],
    queryFn: () => inventoryAnalyticsApi.avt(companyId as string, branchId as string, count),
    enabled: Boolean(companyId && branchId),
  });

/** Tolerance and settings changes; each refreshes the AvT (and the company settings). */
export function useAvtMutations(companyId?: string | null) {
  const queryClient = useQueryClient();
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["inventory-analytics", companyId || ""] });
    queryClient.invalidateQueries({ queryKey: ["inventory", companyId || "", "settings"] });
  };
  return {
    itemTolerance: useMutation({
      mutationFn: ({ itemId, percent }: { itemId: string; percent: number | null }) => inventoryAnalyticsApi.setItemTolerance(companyId as string, itemId, percent),
      onSuccess: refresh,
    }),
    categoryTolerance: useMutation({
      mutationFn: ({ categoryId, percent }: { categoryId: string; percent: number | null }) =>
        inventoryAnalyticsApi.setCategoryTolerance(companyId as string, categoryId, percent),
      onSuccess: refresh,
    }),
    settings: useMutation({
      mutationFn: (body: AnalyticsSettingsBody) => inventoryAnalyticsApi.updateSettings(companyId as string, body),
      onSuccess: refresh,
    }),
  };
}
