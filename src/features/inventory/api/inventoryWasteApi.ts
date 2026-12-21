import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { httpClient } from "../../../shared/api/httpClient";
import type { CountOptions } from "./inventoryCountsApi";

// Inventory Phase 2, step 2: waste documents (an item thrown away, or a menu product's recipe components).

export type WasteStatus = "Draft" | "Posted" | "Cancelled";
export type WasteKind = "Item" | "Product";
export type WasteReason = "Expired" | "Spoiled" | "KitchenError" | "Dropped" | "StaffMeal" | "Sampling" | "Other";
export const WASTE_STATUSES: WasteStatus[] = ["Draft", "Posted", "Cancelled"];
export const WASTE_REASONS: WasteReason[] = ["Expired", "Spoiled", "KitchenError", "Dropped", "StaffMeal", "Sampling", "Other"];

export type WasteComponent = {
  inventoryItemId: string;
  code: string;
  name: string;
  unitSymbol: string;
  quantity: number;
  unitCost: number | null;
  value: number | null;
  costMissing: boolean;
};

export type WasteLine = {
  lineNumber: number;
  kind: WasteKind;
  inventoryItemId: string | null;
  productVariantId: string | null;
  code: string;
  name: string;
  unitSymbol: string;
  quantity: number;
  reason: WasteReason;
  note: string | null;
  // Draft: estimated at the current average; posted: what it took. null when the viewer may not see costs.
  value: number | null;
  problem: "NoRecipe" | "ItemNotAvailable" | "QuantityPrecisionInvalid" | "ConsumptionConfigurationInvalid" | null;
  components: WasteComponent[];
};

export type WasteApproval = { approvalRequestId: string; status: string; expiresAtUtc: string; requestedByUserId: string; approvedByUserId: string | null };

export type WasteDocument = {
  id: string;
  number: number;
  status: WasteStatus;
  branchId: string;
  inventoryLocationId: string;
  note: string | null;
  createdByUserId: string;
  createdAtUtc: string;
  postedByUserId: string | null;
  postedAtUtc: string | null;
  cancelledAtUtc: string | null;
  stockTransactionId: string | null;
  showsValues: boolean;
  totalValue: number | null;
  costMissing: boolean;
  approval: WasteApproval | null;
  lines: WasteLine[];
};

export type WasteSummary = {
  id: string;
  number: number;
  status: WasteStatus;
  inventoryLocationId: string;
  note: string | null;
  lineCount: number;
  postedTotalValue: number | null;
  createdByUserId: string;
  createdAtUtc: string;
  postedAtUtc: string | null;
};

export type WasteVariant = {
  productVariantId: string;
  productName: string;
  variantName: string;
  sellingMode: "PerUnit" | "ByWeight";
  salesUnitSymbol: string;
  isActive: boolean;
  componentCount: number;
};

export type WasteOptions = CountOptions & { variants: WasteVariant[] };

export type WasteLineInput = {
  kind: WasteKind;
  inventoryItemId?: string | null;
  productVariantId?: string | null;
  quantity: number;
  reason: WasteReason;
  note?: string | null;
};

export type WasteInput = { inventoryLocationId: string; note?: string | null; lines: WasteLineInput[] };
export type WastePostOutcome = { outcome: "Posted" | "ApprovalRequired"; document: WasteDocument };

const base = (companyId: string, branchId: string) => `/api/companies/${companyId}/branches/${branchId}/inventory/waste`;

export const inventoryWasteApi = {
  list: async (companyId: string, branchId: string, status?: WasteStatus | "") =>
    (await httpClient.get<WasteSummary[]>(base(companyId, branchId), { params: status ? { status } : {} })).data,
  options: async (companyId: string, branchId: string) => (await httpClient.get<WasteOptions>(`${base(companyId, branchId)}/options`)).data,
  get: async (companyId: string, branchId: string, id: string) => (await httpClient.get<WasteDocument>(`${base(companyId, branchId)}/${id}`)).data,
  create: async (companyId: string, branchId: string, body: WasteInput) => (await httpClient.post<WasteDocument>(base(companyId, branchId), body)).data,
  update: async (companyId: string, branchId: string, id: string, body: WasteInput) =>
    (await httpClient.put<WasteDocument>(`${base(companyId, branchId)}/${id}`, body)).data,
  cancel: async (companyId: string, branchId: string, id: string) => (await httpClient.post<WasteDocument>(`${base(companyId, branchId)}/${id}/cancel`)).data,
  post: async (companyId: string, branchId: string, id: string) => (await httpClient.post<WastePostOutcome>(`${base(companyId, branchId)}/${id}/post`)).data,
  approve: async (companyId: string, branchId: string, id: string) => (await httpClient.post<WastePostOutcome>(`${base(companyId, branchId)}/${id}/approve`)).data,
  reject: async (companyId: string, branchId: string, id: string) => (await httpClient.post<WasteDocument>(`${base(companyId, branchId)}/${id}/reject`)).data,
};

const key = (companyId: string | null | undefined, branchId: string | null | undefined, ...rest: string[]) => ["inventory", companyId || "", branchId || "", ...rest];

export function useWasteList(companyId: string | null | undefined, branchId: string | null | undefined, status: WasteStatus | "" = "") {
  return useQuery({
    queryKey: key(companyId, branchId, "waste", status),
    queryFn: () => inventoryWasteApi.list(companyId as string, branchId as string, status),
    enabled: Boolean(companyId && branchId),
  });
}

export function useWasteOptions(companyId: string | null | undefined, branchId: string | null | undefined) {
  return useQuery({
    queryKey: key(companyId, branchId, "waste-options"),
    queryFn: () => inventoryWasteApi.options(companyId as string, branchId as string),
    enabled: Boolean(companyId && branchId),
    staleTime: 60_000,
  });
}

export function useWaste(companyId: string | null | undefined, branchId: string | null | undefined, id: string | null | undefined) {
  return useQuery({
    queryKey: key(companyId, branchId, "waste-document", id || ""),
    queryFn: () => inventoryWasteApi.get(companyId as string, branchId as string, id as string),
    enabled: Boolean(companyId && branchId && id),
  });
}

/** Any waste action that returns the whole document: the cached document is replaced, the list refreshed. */
export function useWasteMutation<TArgs>(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  run: (args: TArgs) => Promise<WasteDocument | WastePostOutcome>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (result) => {
      const document = "document" in result ? result.document : result;
      queryClient.setQueryData(key(companyId, branchId, "waste-document", document.id), document);
      queryClient.invalidateQueries({ queryKey: key(companyId, branchId, "waste") });
      if (document.status === "Posted") queryClient.invalidateQueries({ queryKey: ["inventory"] });
    },
  });
}
