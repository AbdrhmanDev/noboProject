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

// Item 9: AvT over a period (GET .../inventory/analytics/avt/period?from&to&top=20|50&highCost=true), by category, with the top items by
// variance value and their ABC class (A = the items making up the first 80% of the theoretical usage value).
export type AvtAbc = "A" | "B" | "C";

export type AvtPeriodItem = {
  inventoryItemId: string;
  code: string;
  name: string;
  unitSymbol: string;
  categoryId: string | null;
  categoryName: string | null;
  theoreticalQuantity: number;
  actualQuantity: number;
  gapQuantity: number;
  theoreticalValue: number;
  actualValue: number;
  gapValue: number;
  wasteValue: number;
  manualAdjustmentValue: number;
  unexplainedValue: number;
  afterToleranceValue: number;
  gapPercentOfTheoretical: number | null;
  shareOfTheoreticalPercent: number | null;
  abc: AvtAbc;
  windows: number;
};

export type AvtPeriodCategory = {
  categoryId: string | null;
  categoryName: string | null;
  itemCount: number;
  highCostItemCount: number;
  theoreticalValue: number;
  actualValue: number;
  gapValue: number;
  wasteValue: number;
  manualAdjustmentValue: number;
  unexplainedValue: number;
  afterToleranceValue: number;
  gapPercentOfTheoretical: number | null;
};

export type AvtPeriod = {
  fromDay: string;
  toDay: string;
  counts: AvtCountOption[];
  truncated: boolean;
  top: number;
  highCostOnly: boolean;
  theoreticalValue: number;
  actualValue: number;
  gapValue: number;
  wasteValue: number;
  manualAdjustmentValue: number;
  unexplainedValue: number;
  afterToleranceValue: number;
  gapPercentOfTheoretical: number | null;
  itemCount: number;
  highCostItemCount: number;
  highCostTheoreticalValue: number;
  highCostGapValue: number;
  categories: AvtPeriodCategory[];
  topItems: AvtPeriodItem[];
  notComparableCount: number;
};

export type AnalyticsSettingsBody = { defaultVarianceTolerancePercent: number; targetFoodCostPercent: number; priceAlertPercent: number };

export const inventoryAnalyticsApi = {
  avt: async (companyId: string, branchId: string, count?: string | null) =>
    (await httpClient.get<Avt>(`/api/companies/${companyId}/branches/${branchId}/inventory/analytics/avt`, { params: count ? { count } : {} })).data,
  avtPeriod: async (companyId: string, branchId: string, from: string, to: string, top: number, highCost: boolean) =>
    (await httpClient.get<AvtPeriod>(`/api/companies/${companyId}/branches/${branchId}/inventory/analytics/avt/period`, {
      params: { from, to, top, ...(highCost ? { highCost: true } : {}) },
    })).data,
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

export const useAvtPeriod = (companyId?: string | null, branchId?: string | null, from?: string, to?: string, top = 20, highCost = false, enabled = true) =>
  useQuery({
    queryKey: ["inventory-analytics", companyId || "", branchId || "", "avt-period", from || "", to || "", top, highCost],
    queryFn: () => inventoryAnalyticsApi.avtPeriod(companyId as string, branchId as string, from as string, to as string, top, highCost),
    enabled: Boolean(companyId && branchId && from && to && enabled),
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

// ---- Inventory Phase 4.3: price intelligence ----

export type PriceAffectedVariant = { productVariantId: string; productName: string; variantName: string; grossQuantity: number; costChange: number };

export type PriceMover = {
  inventoryItemId: string;
  code: string;
  name: string;
  unitSymbol: string;
  receiptCount: number;
  quantityBought: number;
  lastPrice: number;
  lastReceivedAtUtc: string;
  previousPrice: number | null;
  changePercent: number | null;
  averagePrice: number;
  vsAveragePercent: number | null;
  minPrice: number;
  maxPrice: number;
  impact: number;
  isAlert: boolean;
  affectedVariantCount: number;
  averageVariantCostChange: number | null;
  affectedVariants: PriceAffectedVariant[];
};

export type PriceMovers = { fromDay: string; toDay: string; allBranches: boolean; priceAlertPercent: number; totalImpact: number; items: PriceMover[] };

export type FoodCostLimit = {
  productVariantId: string;
  productName: string;
  variantName: string;
  netPrice: number | null;
  recipeCost: number | null;
  costMissing: boolean;
  foodCostPercent: number | null;
  maxFoodCostPercent: number | null;
  isOver: boolean;
};

export type FoodCostLimits = { targetFoodCostPercent: number; variants: FoodCostLimit[] };

export type RecipeCostHistory = {
  productVariantId: string;
  productName: string;
  variantName: string;
  fromDay: string;
  toDay: string;
  currentRecipeCost: number | null;
  netPrice: number | null;
  currentFoodCostPercent: number | null;
  maxFoodCostPercent: number | null;
  days: { day: string; quantitySold: number; consumedCost: number; costPerUnit: number | null; costMissing: boolean }[];
};

export type PriceAttention = { priceAlertPercent: number; priceRises: PriceMover[]; overMaxFoodCost: FoodCostLimit[]; uncostedItems?: UncostedItem[] };

const analytics = (companyId: string, branchId: string) => `/api/companies/${companyId}/branches/${branchId}/inventory/analytics`;

export const priceIntelligenceApi = {
  movers: async (companyId: string, branchId: string, all: boolean, from: string, to: string) =>
    (await httpClient.get<PriceMovers>(`${analytics(companyId, branchId)}/price-movers`, { params: { from, to, ...(all ? { all: true } : {}) } })).data,
  history: async (companyId: string, branchId: string, variant: string, from: string, to: string) =>
    (await httpClient.get<RecipeCostHistory>(`${analytics(companyId, branchId)}/recipe-cost-history`, { params: { variant, from, to } })).data,
  limits: async (companyId: string, branchId: string) => (await httpClient.get<FoodCostLimits>(`${analytics(companyId, branchId)}/food-cost-limits`)).data,
  attention: async (companyId: string, branchId: string) => (await httpClient.get<PriceAttention>(`${analytics(companyId, branchId)}/attention`)).data,
  setMaxFoodCost: async (companyId: string, variantId: string, percent: number | null) =>
    (await httpClient.put<number | null>(`/api/companies/${companyId}/inventory/variants/${variantId}/max-food-cost`, { percent })).data,
};

export const usePriceMovers = (companyId?: string | null, branchId?: string | null, all = false, from?: string, to?: string, enabled = true) =>
  useQuery({
    queryKey: ["inventory-analytics", companyId || "", branchId || "", "price-movers", all, from || "", to || ""],
    queryFn: () => priceIntelligenceApi.movers(companyId as string, branchId as string, all, from as string, to as string),
    enabled: Boolean(companyId && branchId && from && to && enabled),
  });

export const useRecipeCostHistory = (companyId?: string | null, branchId?: string | null, variant?: string | null, from?: string, to?: string) =>
  useQuery({
    queryKey: ["inventory-analytics", companyId || "", branchId || "", "recipe-cost-history", variant || "", from || "", to || ""],
    queryFn: () => priceIntelligenceApi.history(companyId as string, branchId as string, variant as string, from as string, to as string),
    enabled: Boolean(companyId && branchId && variant && from && to),
  });

export const useFoodCostLimits = (companyId?: string | null, branchId?: string | null) =>
  useQuery({
    queryKey: ["inventory-analytics", companyId || "", branchId || "", "food-cost-limits"],
    queryFn: () => priceIntelligenceApi.limits(companyId as string, branchId as string),
    enabled: Boolean(companyId && branchId),
  });

/** The dashboard's Needs attention: price rises of the last 7 days, variants over their max food cost, items without a cost. */
export const usePriceAttention = (companyId?: string | null, branchId?: string | null, enabled = true) =>
  useQuery({
    queryKey: ["inventory-analytics", companyId || "", branchId || "", "attention"],
    queryFn: () => priceIntelligenceApi.attention(companyId as string, branchId as string),
    enabled: Boolean(companyId && branchId && enabled),
    staleTime: 5 * 60_000,
  });

export function useMaxFoodCostMutation(companyId?: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ variantId, percent }: { variantId: string; percent: number | null }) => priceIntelligenceApi.setMaxFoodCost(companyId as string, variantId, percent),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["inventory-analytics", companyId || ""] }),
  });
}

// ---- Inventory Phase 4.4: COGS, days on hand, dead / slow stock (GET /api/companies/{c}/inventory/analytics/...?branch=&location=) ----
// No branch = the whole company (the owner or a member with every branch); a location needs its branch.

export type StockScopeParams = { branchId: string | null; locationId: string | null };

export type CogsColumns = {
  opening: number;
  receipts: number;
  revaluation: number;
  transfersIn: number;
  transfersOut: number;
  closing: number;
  sold: number;
  refundWaste: number;
  voidWaste: number;
  wasteDocuments: number;
  transitLoss: number;
  countVariance: number;
  manualAdjustments: number;
  totalWithLosses: number;
  difference: number;
};

export type CogsItem = {
  inventoryItemId: string;
  code: string;
  name: string;
  unitSymbol: string;
  categoryId: string | null;
  categoryName: string | null;
  openingQuantity: number;
  closingQuantity: number;
  values: CogsColumns;
  costMissing: boolean;
  uncostedLines?: number;
};

export type CogsLocation = { inventoryLocationId: string; code: string; name: string; branchId: string; branchName: string; values: CogsColumns; costMissing: boolean;
  uncostedLines?: number };

export type CogsFoodCostCheck = {
  netSales: number;
  foodCostNetCost: number;
  foodCostRefundWaste: number;
  foodCostVoidWaste: number;
  foodCostOtherWaste: number;
  soldDifference: number;
  refundWasteDifference: number;
  voidWasteDifference: number;
  otherWasteDifference: number;
  cogsPercent: number | null;
};

export type CogsReport = {
  fromDay: string;
  toDay: string;
  timeZone: string;
  scope: "Company" | "Branch" | "Location";
  branchId: string | null;
  inventoryLocationId: string | null;
  totals: CogsColumns;
  costMissing: boolean;
  uncostedLines: number;
  locations: CogsLocation[];
  items: CogsItem[];
  foodCost: CogsFoodCostCheck | null;
  pendingWriteOffValue?: number | null;
};

export type DaysOnHandItem = {
  inventoryItemId: string;
  code: string;
  name: string;
  unitSymbol: string;
  categoryId: string | null;
  categoryName: string | null;
  quantity: number;
  value: number;
  usageQuantity: number;
  averageDailyUsage: number | null;
  daysOnHand: number | null;
  lastUsedAtUtc: string | null;
  costMissing: boolean;
  uncostedLines?: number;
};

export type DaysOnHandReport = { scope: string; branchId: string | null; inventoryLocationId: string | null; windowDays: number; asOfUtc: string; totalValue: number; items: DaysOnHandItem[];
  costMissing?: boolean; uncostedLines?: number };

export type SlowStockItem = {
  inventoryItemId: string;
  code: string;
  name: string;
  unitSymbol: string;
  categoryId: string | null;
  categoryName: string | null;
  status: "Dead" | "Slow";
  quantity: number;
  value: number;
  usageQuantity: number;
  daysOnHand: number | null;
  lastUsedAtUtc: string | null;
  daysSinceLastUse: number | null;
  costMissing: boolean;
  uncostedLines?: number;
};

export type SlowStockReport = {
  scope: string;
  branchId: string | null;
  inventoryLocationId: string | null;
  deadDays: number;
  slowDays: number;
  asOfUtc: string;
  deadCount: number;
  deadValue: number;
  slowCount: number;
  slowValue: number;
  items: SlowStockItem[];
  costMissing?: boolean;
  uncostedLines?: number;
};

const scopeParams = (scope: StockScopeParams) => ({
  ...(scope.branchId ? { branch: scope.branchId } : {}),
  ...(scope.branchId && scope.locationId ? { location: scope.locationId } : {}),
});
const companyAnalytics = (companyId: string) => `/api/companies/${companyId}/inventory/analytics`;
const scopeKey = (scope: StockScopeParams) => `${scope.branchId || "company"}:${scope.locationId || ""}`;

export const stockHealthApi = {
  cogs: async (companyId: string, scope: StockScopeParams, from: string, to: string) =>
    (await httpClient.get<CogsReport>(`${companyAnalytics(companyId)}/cogs`, { params: { ...scopeParams(scope), from, to } })).data,
  daysOnHand: async (companyId: string, scope: StockScopeParams, days: number) =>
    (await httpClient.get<DaysOnHandReport>(`${companyAnalytics(companyId)}/days-on-hand`, { params: { ...scopeParams(scope), days } })).data,
  slowStock: async (companyId: string, scope: StockScopeParams, days: number, slowDays: number) =>
    (await httpClient.get<SlowStockReport>(`${companyAnalytics(companyId)}/slow-stock`, { params: { ...scopeParams(scope), days, slowDays } })).data,
};

export const useCogs = (companyId: string | null | undefined, scope: StockScopeParams, from?: string, to?: string, enabled = true) =>
  useQuery({
    queryKey: ["inventory-analytics", companyId || "", "cogs", scopeKey(scope), from || "", to || ""],
    queryFn: () => stockHealthApi.cogs(companyId as string, scope, from as string, to as string),
    enabled: Boolean(companyId && from && to && enabled),
    retry: false,
  });

export const useDaysOnHand = (companyId: string | null | undefined, scope: StockScopeParams, days: number, enabled = true) =>
  useQuery({
    queryKey: ["inventory-analytics", companyId || "", "days-on-hand", scopeKey(scope), days],
    queryFn: () => stockHealthApi.daysOnHand(companyId as string, scope, days),
    enabled: Boolean(companyId && enabled),
    retry: false,
  });

export const useSlowStock = (companyId: string | null | undefined, scope: StockScopeParams, days: number, slowDays: number, enabled = true) =>
  useQuery({
    queryKey: ["inventory-analytics", companyId || "", "slow-stock", scopeKey(scope), days, slowDays],
    queryFn: () => stockHealthApi.slowStock(companyId as string, scope, days, slowDays),
    enabled: Boolean(companyId && enabled),
    retry: false,
  });

export type TurnoverItem = {
  inventoryItemId: string;
  code: string;
  name: string;
  unitSymbol: string;
  categoryId: string | null;
  categoryName: string | null;
  openingValue: number;
  closingValue: number;
  averageValue: number;
  usageQuantity: number;
  usageValue: number;
  turnover: number | null;
  daysPerTurn: number | null;
  costMissing: boolean;
  uncostedLines?: number;
};

export type TurnoverCategory = {
  categoryId: string | null;
  categoryName: string | null;
  itemCount: number;
  averageValue: number;
  usageValue: number;
  turnover: number | null;
  daysPerTurn: number | null;
};

export type TurnoverReport = {
  fromDay: string;
  toDay: string;
  timeZone: string;
  scope: string;
  branchId: string | null;
  inventoryLocationId: string | null;
  days: number;
  averageValue: number;
  usageValue: number;
  turnover: number | null;
  daysPerTurn: number | null;
  costMissing: boolean;
  uncostedLines?: number;
  categories: TurnoverCategory[];
  items: TurnoverItem[];
};

export const fetchTurnover = async (companyId: string, scope: StockScopeParams, from: string, to: string) =>
  (await httpClient.get<TurnoverReport>(`${companyAnalytics(companyId)}/turnover`, { params: { ...scopeParams(scope), from, to } })).data;

export const useTurnover = (companyId: string | null | undefined, scope: StockScopeParams, from?: string, to?: string, enabled = true) =>
  useQuery({
    queryKey: ["inventory-analytics", companyId || "", "turnover", scopeKey(scope), from || "", to || ""],
    queryFn: () => fetchTurnover(companyId as string, scope, from as string, to as string),
    enabled: Boolean(companyId && from && to && enabled),
    retry: false,
  });

// ---- Inventory phase 2, items 5 + 6: the stock ledger (ميزان المخزون), its drill-down, the valuation as of a day ----

/** A ledger column: quantity (0 on location / company totals: different items do not add up), value, and its lines without a cost. */
export type StockLedgerCell = { quantity: number; value: number; uncostedLines: number };

export type StockLedgerColumns = {
  opening: StockLedgerCell;
  receipts: StockLedgerCell;
  transfersIn: StockLedgerCell;
  revaluation: StockLedgerCell;
  salesReturns: StockLedgerCell;
  sales: StockLedgerCell;
  transfersOut: StockLedgerCell;
  transitLoss: StockLedgerCell;
  waste: StockLedgerCell;
  countVariance: StockLedgerCell;
  manualAdjustments: StockLedgerCell;
  closing: StockLedgerCell;
  writeOffHold: StockLedgerCell;
  writtenOff: StockLedgerCell;
};

export type UncostedItem = {
  inventoryItemId: string;
  code: string;
  name: string;
  unitSymbol: string;
  inventoryLocationId: string;
  locationCode: string;
  locationName: string;
  branchId: string;
  branchName: string;
  quantityOnHand: number;
  noCostNow: boolean;
  unvaluedLines: number;
  zeroCostLines: number;
};

export type StockLedgerRow = {
  inventoryLocationId: string;
  locationCode: string;
  locationName: string;
  branchId: string;
  branchName: string;
  inventoryItemId: string;
  code: string;
  name: string;
  unitSymbol: string;
  categoryId: string | null;
  categoryName: string | null;
  columns: StockLedgerColumns;
  costMissing: boolean;
};

export type StockLedgerLocation = {
  inventoryLocationId: string;
  code: string;
  name: string;
  branchId: string;
  branchName: string;
  itemCount: number;
  columns: StockLedgerColumns;
  costMissing: boolean;
};

export type StockLedgerReport = {
  fromDay: string;
  toDay: string;
  timeZone: string;
  scope: string;
  branchId: string | null;
  inventoryLocationId: string | null;
  totals: StockLedgerColumns;
  costMissing: boolean;
  uncostedLines: number;
  locations: StockLedgerLocation[];
  rows: StockLedgerRow[];
  cogsLink: { sales: number; salesReturns: number; refundWaste: number; voidWaste: number; cogsSold: number };
  uncosted: UncostedItem[];
};

export type StockLedgerLine = {
  stockTransactionId: string;
  kind: string;
  column: string;
  createdAtUtc: string;
  reason: string | null;
  quantityDelta: number;
  valueDelta: number | null;
  unitCost: number | null;
  runningQuantity: number;
  runningValue: number;
  uncosted: boolean;
  branchId: string;
  documentType: "Count" | "Waste" | "Valuation" | "Transfer" | "GoodsReceipt" | "CreditNote" | "SalesOrder" | null;
  documentId: string | null;
  documentNumber: string | null;
  salesOrderId: string | null;
  purchaseOrderId: string | null;
};

export type StockLedgerLines = {
  inventoryItemId: string;
  code: string;
  name: string;
  unitSymbol: string;
  inventoryLocationId: string;
  locationCode: string;
  locationName: string;
  branchId: string;
  branchName: string;
  fromDay: string;
  toDay: string;
  opening: StockLedgerCell;
  closing: StockLedgerCell;
  isTruncated: boolean;
  lines: StockLedgerLine[];
};

export type StockValuationRow = {
  inventoryLocationId: string;
  locationCode: string;
  locationName: string;
  branchId: string;
  branchName: string;
  inventoryItemId: string;
  code: string;
  name: string;
  unitSymbol: string;
  categoryId: string | null;
  categoryName: string | null;
  quantity: number;
  value: number;
  averageUnitCost: number | null;
  costMissing: boolean;
  uncostedLines: number;
};

export type StockValuationReport = {
  asOfDay: string;
  asOfUtc: string;
  timeZone: string;
  scope: string;
  branchId: string | null;
  inventoryLocationId: string | null;
  totalValue: number;
  costMissing: boolean;
  uncostedLines: number;
  locations: { inventoryLocationId: string; code: string; name: string; branchId: string; branchName: string; itemCount: number; value: number; costMissing: boolean }[];
  rows: StockValuationRow[];
  uncosted: UncostedItem[];
};

export const stockLedgerApi = {
  ledger: async (companyId: string, scope: StockScopeParams, from: string, to: string) =>
    (await httpClient.get<StockLedgerReport>(`${companyAnalytics(companyId)}/stock-ledger`, { params: { ...scopeParams(scope), from, to } })).data,
  lines: async (companyId: string, branchId: string, locationId: string, itemId: string, from: string, to: string) =>
    (await httpClient.get<StockLedgerLines>(`${companyAnalytics(companyId)}/stock-ledger/lines`,
      { params: { branch: branchId, location: locationId, item: itemId, from, to } })).data,
  valuation: async (companyId: string, scope: StockScopeParams, date: string) =>
    (await httpClient.get<StockValuationReport>(`${companyAnalytics(companyId)}/stock-valuation`, { params: { ...scopeParams(scope), date } })).data,
};

export const useStockLedger = (companyId: string | null | undefined, scope: StockScopeParams, from?: string, to?: string, enabled = true) =>
  useQuery({
    queryKey: ["inventory-analytics", companyId || "", "stock-ledger", scopeKey(scope), from || "", to || ""],
    queryFn: () => stockLedgerApi.ledger(companyId as string, scope, from as string, to as string),
    enabled: Boolean(companyId && from && to && enabled),
    retry: false,
  });

export const useStockLedgerLines = (companyId: string | null | undefined, branchId?: string | null, locationId?: string | null, itemId?: string | null,
  from?: string, to?: string) =>
  useQuery({
    queryKey: ["inventory-analytics", companyId || "", "stock-ledger-lines", branchId || "", locationId || "", itemId || "", from || "", to || ""],
    queryFn: () => stockLedgerApi.lines(companyId as string, branchId as string, locationId as string, itemId as string, from as string, to as string),
    enabled: Boolean(companyId && branchId && locationId && itemId && from && to),
    retry: false,
  });

export const useStockValuation = (companyId: string | null | undefined, scope: StockScopeParams, date?: string, enabled = true) =>
  useQuery({
    queryKey: ["inventory-analytics", companyId || "", "stock-valuation", scopeKey(scope), date || ""],
    queryFn: () => stockLedgerApi.valuation(companyId as string, scope, date as string),
    enabled: Boolean(companyId && date && enabled),
    retry: false,
  });
