import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { httpClient } from "../../../shared/api/httpClient";

// Inventory Phase 0: company settings (negative stock), item classification and what refunds did to stock.

export type NegativeStockPolicy = "Allow" | "Block";
export type InventoryItemClassification = "Raw" | "Prep" | "Finished" | "GoodsForResale";
export const CLASSIFICATIONS: InventoryItemClassification[] = ["Raw", "Prep", "Finished", "GoodsForResale"];

export type InventorySettings = {
  negativeStockPolicy: NegativeStockPolicy;
  isDefault: boolean;
  countVariancePercentThreshold?: number;
  countVarianceValueThreshold?: number;
  transitAlertHours?: number;
  defaultVarianceTolerancePercent?: number;
  targetFoodCostPercent?: number;
  priceAlertPercent?: number;
};
export type ResaleSuggestion = { inventoryItemId: string; code: string; name: string; productName: string };
export type RefundDisposition = {
  dispositionId: string;
  createdAtUtc: string;
  creditNoteId: string;
  creditNoteNumber: string | null;
  salesOrderId: string;
  orderNumber: string | null;
  inventoryItemId: string;
  itemCode: string;
  itemName: string;
  unitSymbol: string;
  quantity: number;
  disposition: "Restock" | "Waste";
  defaultDisposition: "Restock" | "Waste";
  overridden: boolean;
  overriddenAtUtc: string | null;
};
export type Paged<T> = { pageNumber: number; pageSize: number; totalCount: number; totalPages: number; items: T[] };

const company = (companyId: string) => `/api/companies/${companyId}/inventory`;

export const inventoryPhase0Api = {
  settings: async (companyId: string) => (await httpClient.get<InventorySettings>(`${company(companyId)}/settings`)).data,
  updateSettings: async (companyId: string, negativeStockPolicy: NegativeStockPolicy) =>
    (await httpClient.put<InventorySettings>(`${company(companyId)}/settings`, { negativeStockPolicy })).data,
  setClassification: async (companyId: string, inventoryItemIds: string[], classification: InventoryItemClassification) =>
    (await httpClient.post<number>(`${company(companyId)}/items/classification`, { inventoryItemIds, classification })).data,
  resaleSuggestions: async (companyId: string) => (await httpClient.get<ResaleSuggestion[]>(`${company(companyId)}/items/resale-suggestions`)).data,
  refunds: async (companyId: string, branchId: string, page: number) =>
    (await httpClient.get<Paged<RefundDisposition>>(`/api/companies/${companyId}/branches/${branchId}/inventory/refund-dispositions`, { params: { page, pageSize: 20 } })).data,
  overrideRefund: async (companyId: string, branchId: string, dispositionId: string, disposition: "Restock" | "Waste") =>
    (await httpClient.post<string>(`/api/companies/${companyId}/branches/${branchId}/inventory/refund-dispositions/${dispositionId}/override`, { disposition })).data,
};

export function useInventorySettings(companyId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: ["inventory", companyId || "", "settings"],
    queryFn: () => inventoryPhase0Api.settings(companyId as string),
    enabled: Boolean(companyId) && enabled,
  });
}

export function useUpdateInventorySettings(companyId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (policy: NegativeStockPolicy) => inventoryPhase0Api.updateSettings(companyId as string, policy),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["inventory", companyId || "", "settings"] }),
  });
}

export function useResaleSuggestions(companyId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: ["inventory", companyId || "", "items", "resale-suggestions"],
    queryFn: () => inventoryPhase0Api.resaleSuggestions(companyId as string),
    enabled: Boolean(companyId) && enabled,
  });
}

export function useSetClassification(companyId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ ids, classification }: { ids: string[]; classification: InventoryItemClassification }) =>
      inventoryPhase0Api.setClassification(companyId as string, ids, classification),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["inventory", companyId || "", "items"] }),
  });
}

export function useRefundDispositions(companyId: string | null | undefined, branchId: string | null | undefined, page: number, enabled = true) {
  return useQuery({
    queryKey: ["inventory", companyId || "", branchId || "", "refund-dispositions", page],
    queryFn: () => inventoryPhase0Api.refunds(companyId as string, branchId as string, page),
    enabled: Boolean(companyId) && Boolean(branchId) && enabled,
  });
}

export function useOverrideRefund(companyId: string | null | undefined, branchId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ dispositionId, disposition }: { dispositionId: string; disposition: "Restock" | "Waste" }) =>
      inventoryPhase0Api.overrideRefund(companyId as string, branchId as string, dispositionId, disposition),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["inventory", companyId || ""] }),
  });
}
