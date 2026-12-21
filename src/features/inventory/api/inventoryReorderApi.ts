import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { httpClient } from "../../../shared/api/httpClient";

// Inventory Phase 2, step 4: reorder rules (min / par per item and location), the below-min alert, suggested purchases (the branch's
// receiving location only) and the draft purchase orders made from them.

export type ReorderRuleRow = {
  inventoryItemId: string;
  code: string;
  name: string;
  unitSymbol: string;
  allowsFractionalQuantity: boolean;
  quantityOnHand: number;
  minQuantity: number | null;
  parQuantity: number | null;
};

export type BelowMinRow = {
  inventoryLocationId: string;
  locationName: string;
  isDefaultLocation: boolean;
  inventoryItemId: string;
  code: string;
  name: string;
  unitSymbol: string;
  quantityOnHand: number;
  minQuantity: number;
  parQuantity: number;
};

export type SuggestionLine = {
  inventoryItemId: string;
  code: string;
  name: string;
  unitSymbol: string;
  quantityOnHand: number;
  minQuantity: number;
  parQuantity: number;
  openPurchaseQuantity: number;
  draftPurchaseQuantity: number;
  orderMultiple: number | null;
  suggestedQuantity: number;
  unitCost: number;
  costSource: "LastPurchase" | "StandardCost" | "Missing";
  value: number;
};

export type SuggestionGroup = { supplierId: string | null; supplierName: string | null; supplierSuspended: boolean; total: number; lines: SuggestionLine[] };

export type Suggestions = {
  receivingLocationId: string | null;
  receivingLocationName: string | null;
  groups: SuggestionGroup[];
  belowMinElsewhere: BelowMinRow[];
};

export type CreatedOrder = { supplierId: string; purchaseOrderId: string; number: number };
export type OrderInput = { supplierId: string; lines: { inventoryItemId: string; orderedQuantity: number; unitCost: number }[] };

const company = (companyId: string) => `/api/companies/${companyId}/inventory`;
const branch = (companyId: string, branchId: string) => `/api/companies/${companyId}/branches/${branchId}/inventory/reorder`;

export const inventoryReorderApi = {
  rules: async (companyId: string, branchId: string, location: string) =>
    (await httpClient.get<ReorderRuleRow[]>(`${branch(companyId, branchId)}/rules`, { params: { location } })).data,
  saveRules: async (companyId: string, branchId: string, inventoryLocationId: string, rules: { inventoryItemId: string; minQuantity: number | null; parQuantity: number | null }[]) =>
    (await httpClient.put<ReorderRuleRow[]>(`${branch(companyId, branchId)}/rules`, { inventoryLocationId, rules })).data,
  suggestions: async (companyId: string, branchId: string) => (await httpClient.get<Suggestions>(`${branch(companyId, branchId)}/suggestions`)).data,
  attention: async (companyId: string, branchId: string) => (await httpClient.get<{ belowMinCount: number }>(`${branch(companyId, branchId)}/attention`)).data,
  createOrders: async (companyId: string, branchId: string, orders: OrderInput[]) =>
    (await httpClient.post<CreatedOrder[]>(`${branch(companyId, branchId)}/create-orders`, { orders })).data,
  setPurchasing: async (companyId: string, itemId: string, preferredSupplierId: string | null, orderMultiple: number | null) =>
    (await httpClient.put(`${company(companyId)}/items/${itemId}/purchasing`, { preferredSupplierId, orderMultiple })).data,
};

const key = (companyId: string | null | undefined, branchId: string | null | undefined, ...rest: string[]) => ["inventory", companyId || "", branchId || "", ...rest];

export function useReorderRules(companyId: string | null | undefined, branchId: string | null | undefined, location: string | null | undefined) {
  return useQuery({
    queryKey: key(companyId, branchId, "reorder-rules", location || ""),
    queryFn: () => inventoryReorderApi.rules(companyId as string, branchId as string, location as string),
    enabled: Boolean(companyId && branchId && location),
  });
}

export function useReorderSuggestions(companyId: string | null | undefined, branchId: string | null | undefined) {
  return useQuery({
    queryKey: key(companyId, branchId, "reorder-suggestions"),
    queryFn: () => inventoryReorderApi.suggestions(companyId as string, branchId as string),
    enabled: Boolean(companyId && branchId),
  });
}

/** Items below their minimum anywhere in the branch (the dashboard's Needs attention). */
export function useReorderAttention(companyId: string | null | undefined, branchId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: key(companyId, branchId, "reorder-attention"),
    queryFn: () => inventoryReorderApi.attention(companyId as string, branchId as string),
    enabled: Boolean(companyId && branchId) && enabled,
    staleTime: 60_000,
  });
}

/** Anything that changes rules or orders: every reorder view refreshes. */
export function useReorderMutation<TArgs, TResult>(companyId: string | null | undefined, branchId: string | null | undefined, run: (args: TArgs) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => {
      ["reorder-rules", "reorder-suggestions", "reorder-attention"].forEach((name) => queryClient.invalidateQueries({ queryKey: key(companyId, branchId, name) }));
      queryClient.invalidateQueries({ queryKey: ["inventory", companyId || ""] });
    },
  });
}
