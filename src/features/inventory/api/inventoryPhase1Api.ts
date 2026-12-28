import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { httpClient } from "../../../shared/api/httpClient";

// Inventory Phase 1: costing. Opening valuation documents, the item card, purchase price history, standard cost,
// recipe cost (theoretical food cost) and actual food cost with consumption by product.

export type ValuationStatus = "Draft" | "Posted";
export type CostSource = "None" | "LastPurchase" | "StandardCost" | "Manual";

export type ValuationLine = {
  inventoryItemId: string;
  code: string;
  name: string;
  unitSymbol: string;
  quantity: number;
  currentValue: number;
  currentAverageUnitCost: number;
  isCosted: boolean;
  unitCost: number | null;
  source: CostSource;
  newValue: number | null;
  lastPurchaseUnitCost: number | null;
  lastPurchaseAtUtc: string | null;
  standardCost: number | null;
};

export type ValuationDocument = {
  id: string;
  number: number;
  status: ValuationStatus;
  branchId: string;
  inventoryLocationId: string;
  note: string | null;
  createdAtUtc: string;
  postedAtUtc: string | null;
  stockTransactionId: string | null;
  lineCount: number;
  missingCostCount: number;
  totalNewValue: number | null;
  lines: ValuationLine[];
};

export type ValuationSummary = {
  id: string;
  number: number;
  status: ValuationStatus;
  inventoryLocationId: string;
  note: string | null;
  lineCount: number;
  createdAtUtc: string;
  postedAtUtc: string | null;
};

export type ValuationLineInput = { inventoryItemId: string; unitCost: number | null; source?: CostSource | null };

export type ItemHeader = {
  inventoryItemId: string;
  code: string;
  name: string;
  unitSymbol: string;
  classification: string;
  status: string;
  standardCost: number | null;
  yieldPercent: number;
  allowsFractionalQuantity: boolean;
};

export type ItemCardLine = {
  stockTransactionId: string;
  type: string;
  createdAtUtc: string;
  reason: string | null;
  sourceSalesOrderId: string | null;
  sourcePurchaseGoodsReceiptId: string | null;
  sourceInvoiceId: string | null;
  quantityDelta: number;
  unitCost: number | null;
  valueDelta: number | null;
  runningQuantity: number;
  runningValue: number;
  hasCost: boolean;
};

export type ItemCard = {
  item: ItemHeader;
  inventoryLocationId: string;
  onHandQuantity: number;
  stockValue: number;
  averageUnitCost: number;
  isCosted: boolean;
  fromUtc: string;
  toUtc: string;
  openingQuantity: number;
  openingValue: number;
  closingQuantity: number;
  closingValue: number;
  isTruncated: boolean;
  lines: ItemCardLine[];
};

export type PurchasePrice = {
  goodsReceiptId: string;
  goodsReceiptNumber: number;
  receivedAtUtc: string;
  branchId: string;
  purchaseOrderNumber: number;
  supplierName: string;
  quantity: number;
  unitCost: number;
  changePercent: number | null;
};

export type PurchasePriceHistory = {
  inventoryItemId: string;
  lastUnitCost: number | null;
  minUnitCost: number | null;
  maxUnitCost: number | null;
  averageUnitCost: number | null;
  standardCost: number | null;
  lastVersusStandardPercent: number | null;
  receipts: PurchasePrice[];
};

export type RecipeComponent = {
  inventoryItemId: string;
  code: string;
  name: string;
  unitSymbol: string;
  quantity: number;
  unitCost: number | null;
  costSource: "Average" | "StandardCost" | "Missing";
  cost: number | null;
  netQuantity: number;
  yieldPercent: number;
};

export type RecipeCost = {
  productVariantId: string;
  productName: string;
  variantName: string;
  sellingMode: string;
  price: number | null;
  netPrice: number | null;
  recipeCost: number | null;
  costMissing: boolean;
  foodCostPercent: number | null;
  components: RecipeComponent[];
};

export type ModifierCost = {
  modifierOptionId: string;
  groupName: string;
  optionName: string;
  costDelta: number | null;
  costMissing: boolean;
  components: RecipeComponent[];
};

export type RecipeCosts = { inventoryLocationId: string; variants: RecipeCost[]; modifiers: ModifierCost[] };

export type ConsumedItem = { inventoryItemId: string; code: string; name: string; unitSymbol: string; quantity: number; value: number; uncostedQuantity: number };

export type ProductConsumption = {
  productVariantId: string;
  productName: string;
  variantName: string;
  quantitySold: number;
  quantityRefunded: number;
  salesNet: number;
  refundsNet: number;
  netSales: number;
  consumptionCost: number;
  refundedCost: number;
  netCost: number;
  foodCostPercent: number | null;
  wasteValue: number;
  costMissing: boolean;
  items: ConsumedItem[];
};

export type FoodCostDay = {
  day: string;
  salesNet: number;
  refundsNet: number;
  netSales: number;
  consumptionCost: number;
  refundedCost: number;
  netCost: number;
  foodCostPercent: number | null;
  refundWasteValue: number;
  otherWasteValue: number;
  // Items voided off open checks and thrown away (by void day); part of wasteValue.
  voidWasteValue?: number;
  wasteValue: number;
  totalWithWastePercent: number | null;
  costMissing: boolean;
  // Lines without a cost or at cost 0 (stock without a cost); flagged, never guessed.
  uncostedLines?: number;
};

export type FoodCost = {
  fromDay: string;
  toDay: string;
  timeZone: string;
  salesNet: number;
  refundsNet: number;
  netSales: number;
  consumptionCost: number;
  refundedCost: number;
  netCost: number;
  foodCostPercent: number | null;
  wasteValue: number;
  totalWithWastePercent: number | null;
  costMissing: boolean;
  uncostedLines?: number;
  days: FoodCostDay[];
  products: ProductConsumption[];
};

const branchBase = (companyId: string, branchId: string) => `/api/companies/${companyId}/branches/${branchId}/inventory`;
const companyBase = (companyId: string) => `/api/companies/${companyId}/inventory`;

export const inventoryPhase1Api = {
  valuations: async (companyId: string, branchId: string) => (await httpClient.get<ValuationSummary[]>(`${branchBase(companyId, branchId)}/valuations`)).data,
  valuation: async (companyId: string, branchId: string, id: string) =>
    (await httpClient.get<ValuationDocument>(`${branchBase(companyId, branchId)}/valuations/${id}`)).data,
  createValuation: async (companyId: string, branchId: string, body: { inventoryLocationId: string; note?: string | null; fillWithUncostedItems?: boolean }) =>
    (await httpClient.post<ValuationDocument>(`${branchBase(companyId, branchId)}/valuations`, body)).data,
  saveValuation: async (
    companyId: string,
    branchId: string,
    id: string,
    body: { note?: string | null; lines?: ValuationLineInput[]; removeInventoryItemIds?: string[] },
  ) => (await httpClient.put<ValuationDocument>(`${branchBase(companyId, branchId)}/valuations/${id}`, body)).data,
  suggestValuation: async (companyId: string, branchId: string, id: string) =>
    (await httpClient.post<ValuationDocument>(`${branchBase(companyId, branchId)}/valuations/${id}/suggest`)).data,
  postValuation: async (companyId: string, branchId: string, id: string) =>
    (await httpClient.post<ValuationDocument>(`${branchBase(companyId, branchId)}/valuations/${id}/post`)).data,
  itemCard: async (companyId: string, branchId: string, itemId: string, params: { locationId?: string; fromUtc?: string; toUtc?: string }) =>
    (await httpClient.get<ItemCard>(`${branchBase(companyId, branchId)}/items/${itemId}/card`, { params })).data,
  purchasePrices: async (companyId: string, itemId: string) =>
    (await httpClient.get<PurchasePriceHistory>(`${companyBase(companyId)}/items/${itemId}/purchase-prices`)).data,
  setStandardCost: async (companyId: string, itemId: string, standardCost: number | null) =>
    (await httpClient.put<ItemHeader>(`${companyBase(companyId)}/items/${itemId}/standard-cost`, { standardCost })).data,
  setYield: async (companyId: string, itemId: string, yieldPercent: number) =>
    (await httpClient.put<ItemHeader>(`${companyBase(companyId)}/items/${itemId}/yield`, { yieldPercent })).data,
  recipeCosts: async (companyId: string, branchId: string, locationId?: string) =>
    (await httpClient.get<RecipeCosts>(`${branchBase(companyId, branchId)}/reports/recipe-costs`, { params: locationId ? { locationId } : {} })).data,
  foodCost: async (companyId: string, branchId: string, from: string, to: string) =>
    (await httpClient.get<FoodCost>(`${branchBase(companyId, branchId)}/reports/food-cost`, { params: { from, to } })).data,
};

const key = (companyId: string | null | undefined, ...rest: unknown[]) => ["inventory", companyId || "", "phase1", ...rest];

export function useValuations(companyId?: string | null, branchId?: string | null, enabled = true) {
  return useQuery({
    queryKey: key(companyId, branchId, "valuations"),
    queryFn: () => inventoryPhase1Api.valuations(companyId as string, branchId as string),
    enabled: Boolean(companyId && branchId) && enabled,
  });
}

export function useValuation(companyId?: string | null, branchId?: string | null, id?: string | null) {
  return useQuery({
    queryKey: key(companyId, branchId, "valuation", id),
    queryFn: () => inventoryPhase1Api.valuation(companyId as string, branchId as string, id as string),
    enabled: Boolean(companyId && branchId && id),
  });
}

// Every valuation change returns the whole document: put it in the cache, refresh the list and the stock.
export function useValuationMutation<TArgs>(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  run: (args: TArgs) => Promise<ValuationDocument>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (document) => {
      queryClient.setQueryData(key(companyId, branchId, "valuation", document.id), document);
      queryClient.invalidateQueries({ queryKey: key(companyId, branchId, "valuations") });
      if (document.status === "Posted") queryClient.invalidateQueries({ queryKey: ["inventory"] });
    },
  });
}

export function useItemCard(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  itemId: string | null | undefined,
  params: { locationId?: string; fromUtc?: string; toUtc?: string },
) {
  return useQuery({
    queryKey: key(companyId, branchId, "card", itemId, params),
    queryFn: () => inventoryPhase1Api.itemCard(companyId as string, branchId as string, itemId as string, params),
    enabled: Boolean(companyId && branchId && itemId),
  });
}

export function usePurchasePrices(companyId: string | null | undefined, itemId: string | null | undefined) {
  return useQuery({
    queryKey: key(companyId, "purchase-prices", itemId),
    queryFn: () => inventoryPhase1Api.purchasePrices(companyId as string, itemId as string),
    enabled: Boolean(companyId && itemId),
  });
}

export function useSetStandardCost(companyId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ itemId, standardCost }: { itemId: string; standardCost: number | null }) =>
      inventoryPhase1Api.setStandardCost(companyId as string, itemId, standardCost),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["inventory", companyId || ""] }),
  });
}

export function useSetYield(companyId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ itemId, yieldPercent }: { itemId: string; yieldPercent: number }) => inventoryPhase1Api.setYield(companyId as string, itemId, yieldPercent),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["inventory", companyId || ""] }),
  });
}

export function useRecipeCosts(companyId?: string | null, branchId?: string | null, enabled = true) {
  return useQuery({
    queryKey: key(companyId, branchId, "recipe-costs"),
    queryFn: () => inventoryPhase1Api.recipeCosts(companyId as string, branchId as string),
    enabled: Boolean(companyId && branchId) && enabled,
  });
}

export function useFoodCost(companyId: string | null | undefined, branchId: string | null | undefined, from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: key(companyId, branchId, "food-cost", from, to),
    queryFn: () => inventoryPhase1Api.foodCost(companyId as string, branchId as string, from, to),
    enabled: Boolean(companyId && branchId && from && to) && enabled,
  });
}
