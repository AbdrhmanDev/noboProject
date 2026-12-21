import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { httpClient } from "../../../shared/api/httpClient";
import type { InventoryItemClassification } from "./inventoryPhase0Api";

// Inventory Phase 2, step 1: stock counts, item categories and barcodes, count variance thresholds.

export type CountStatus = "Draft" | "InProgress" | "Review" | "Posted" | "Cancelled";
export type CountScope = "Full" | "Classification" | "Category" | "Items";
export const COUNT_STATUSES: CountStatus[] = ["Draft", "InProgress", "Review", "Posted", "Cancelled"];
export const COUNT_SCOPES: CountScope[] = ["Full", "Classification", "Category", "Items"];

export type CountLine = {
  inventoryItemId: string;
  code: string;
  name: string;
  barcode: string | null;
  classification: InventoryItemClassification | string;
  categoryName: string | null;
  unitSymbol: string;
  unitName: string;
  allowsFractionalQuantity: boolean;
  countedQuantity: number | null;
  countedAtUtc: string | null;
  countedByUserId: string | null;
  note: string | null;
  // null when hidden (blind count while counting) or when the viewer may not see costs.
  snapshotQuantity: number | null;
  expectedQuantity: number | null;
  varianceQuantity: number | null;
  variancePercent: number | null;
  unitCost: number | null;
  varianceValue: number | null;
  isOverThreshold: boolean;
  // Inventory Phase 3: counted in one of the item's units plus loose base units (3 cartons + 5 cans); countedQuantity is the base total.
  entryItemUnitId?: string | null;
  entryUnitName?: string | null;
  entryUnitFactor?: number | null;
  entryUnitQuantity?: number | null;
  entryLooseQuantity?: number | null;
};

/** A count entry: a base quantity, or packs of one of the item's units plus loose base units. */
export type CountEntry = { countedQuantity?: number | null; itemUnitId?: string | null; unitQuantity?: number | null; looseQuantity?: number | null };

export type CountApproval = { approvalRequestId: string; status: string; expiresAtUtc: string; requestedByUserId: string; approvedByUserId: string | null };

export type CountDocument = {
  id: string;
  number: number;
  status: CountStatus;
  branchId: string;
  inventoryLocationId: string;
  scope: CountScope;
  scopeClassification: InventoryItemClassification | null;
  scopeCategoryId: string | null;
  isBlind: boolean;
  note: string | null;
  createdByUserId: string;
  createdAtUtc: string;
  startedAtUtc: string | null;
  reviewRequestedAtUtc: string | null;
  postedAtUtc: string | null;
  cancelledAtUtc: string | null;
  stockTransactionId: string | null;
  postedUncountedLineCount: number | null;
  lineCount: number;
  countedCount: number;
  uncountedCount: number;
  showsSystemQuantities: boolean;
  showsValues: boolean;
  overThresholdCount: number;
  totalVarianceValue: number | null;
  totalGainValue: number | null;
  totalLossValue: number | null;
  variancePercentThreshold: number;
  varianceValueThreshold: number;
  approval: CountApproval | null;
  lines: CountLine[];
};

export type CountSummary = {
  id: string;
  number: number;
  status: CountStatus;
  inventoryLocationId: string;
  scope: CountScope;
  isBlind: boolean;
  note: string | null;
  lineCount: number;
  countedCount: number;
  createdAtUtc: string;
  startedAtUtc: string | null;
  postedAtUtc: string | null;
};

export type CountInput = {
  inventoryLocationId: string;
  scope: CountScope;
  classification?: InventoryItemClassification | null;
  categoryId?: string | null;
  inventoryItemIds?: string[] | null;
  isBlind: boolean;
  note?: string | null;
};

export type CountOptions = {
  locations: { inventoryLocationId: string; code: string; name: string; isDefault: boolean }[];
  items: { inventoryItemId: string; code: string; name: string; barcode: string | null; unitSymbol: string; categoryName: string | null; classification: string }[];
};

export type PostOutcome = { outcome: "Posted" | "ApprovalRequired"; document: CountDocument };
export type Category = { id: string; name: string; sortOrder: number; status: "Active" | "Suspended"; createdAtUtc: string };

const company = (companyId: string) => `/api/companies/${companyId}/inventory`;
const counts = (companyId: string, branchId: string) => `/api/companies/${companyId}/branches/${branchId}/inventory/counts`;

export const inventoryCountsApi = {
  list: async (companyId: string, branchId: string, status?: CountStatus | "") =>
    (await httpClient.get<CountSummary[]>(counts(companyId, branchId), { params: status ? { status } : {} })).data,
  get: async (companyId: string, branchId: string, id: string) => (await httpClient.get<CountDocument>(`${counts(companyId, branchId)}/${id}`)).data,
  create: async (companyId: string, branchId: string, body: CountInput) => (await httpClient.post<CountDocument>(counts(companyId, branchId), body)).data,
  update: async (companyId: string, branchId: string, id: string, body: CountInput) =>
    (await httpClient.put<CountDocument>(`${counts(companyId, branchId)}/${id}`, body)).data,
  start: async (companyId: string, branchId: string, id: string) => (await httpClient.post<CountDocument>(`${counts(companyId, branchId)}/${id}/start`)).data,
  addLine: async (companyId: string, branchId: string, id: string, inventoryItemId: string) =>
    (await httpClient.post<CountDocument>(`${counts(companyId, branchId)}/${id}/lines`, { inventoryItemId })).data,
  countLine: async (companyId: string, branchId: string, id: string, inventoryItemId: string, entry: CountEntry, note?: string | null) =>
    (await httpClient.put<CountLine>(`${counts(companyId, branchId)}/${id}/lines/${inventoryItemId}`, { ...entry, note })).data,
  countRestAsZero: async (companyId: string, branchId: string, id: string) =>
    (await httpClient.post<CountDocument>(`${counts(companyId, branchId)}/${id}/count-uncounted-as-zero`)).data,
  ready: async (companyId: string, branchId: string, id: string) => (await httpClient.post<CountDocument>(`${counts(companyId, branchId)}/${id}/ready`)).data,
  reopen: async (companyId: string, branchId: string, id: string) => (await httpClient.post<CountDocument>(`${counts(companyId, branchId)}/${id}/reopen`)).data,
  cancel: async (companyId: string, branchId: string, id: string) => (await httpClient.post<CountDocument>(`${counts(companyId, branchId)}/${id}/cancel`)).data,
  post: async (companyId: string, branchId: string, id: string, acceptUncounted: boolean) =>
    (await httpClient.post<PostOutcome>(`${counts(companyId, branchId)}/${id}/post`, { acceptUncounted })).data,
  approve: async (companyId: string, branchId: string, id: string) => (await httpClient.post<PostOutcome>(`${counts(companyId, branchId)}/${id}/approve`)).data,
  reject: async (companyId: string, branchId: string, id: string) => (await httpClient.post<CountDocument>(`${counts(companyId, branchId)}/${id}/reject`)).data,
  options: async (companyId: string, branchId: string) => (await httpClient.get<CountOptions>(`${counts(companyId, branchId)}/options`)).data,
  findItem: async (companyId: string, branchId: string, text: string) =>
    (await httpClient.get<string | null>(`${counts(companyId, branchId)}/find-item`, { params: { text } })).data,
  categories: async (companyId: string) => (await httpClient.get<Category[]>(`${company(companyId)}/categories`)).data,
  createCategory: async (companyId: string, name: string, sortOrder: number) =>
    (await httpClient.post<Category>(`${company(companyId)}/categories`, { name, sortOrder })).data,
  updateCategory: async (companyId: string, id: string, name: string, sortOrder: number, status: Category["status"]) =>
    (await httpClient.put<Category>(`${company(companyId)}/categories/${id}`, { name, sortOrder, status })).data,
  setItemTags: async (companyId: string, itemId: string, categoryId: string | null, barcode: string | null) =>
    (await httpClient.put<{ inventoryItemId: string; categoryId: string | null; barcode: string | null }>(`${company(companyId)}/items/${itemId}/tags`, { categoryId, barcode })).data,
  setCountThresholds: async (companyId: string, percentThreshold: number, valueThreshold: number) =>
    (await httpClient.put(`${company(companyId)}/settings/count-thresholds`, { percentThreshold, valueThreshold })).data,
};

const key = (companyId: string | null | undefined, branchId: string | null | undefined, ...rest: string[]) => ["inventory", companyId || "", branchId || "", ...rest];

export function useCounts(companyId: string | null | undefined, branchId: string | null | undefined, status: CountStatus | "" = "") {
  return useQuery({
    queryKey: key(companyId, branchId, "counts", status),
    queryFn: () => inventoryCountsApi.list(companyId as string, branchId as string, status),
    enabled: Boolean(companyId && branchId),
  });
}

export function useCountOptions(companyId: string | null | undefined, branchId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: key(companyId, branchId, "count-options"),
    queryFn: () => inventoryCountsApi.options(companyId as string, branchId as string),
    enabled: Boolean(companyId && branchId) && enabled,
    staleTime: 60_000,
  });
}

export function useCount(companyId: string | null | undefined, branchId: string | null | undefined, id: string | null | undefined) {
  return useQuery({
    queryKey: key(companyId, branchId, "count", id || ""),
    queryFn: () => inventoryCountsApi.get(companyId as string, branchId as string, id as string),
    enabled: Boolean(companyId && branchId && id),
  });
}

/** Any count action that returns the whole document: the cached document is replaced, the list refreshed. */
export function useCountMutation<TArgs>(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  run: (args: TArgs) => Promise<CountDocument | PostOutcome>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (result) => {
      const document = "document" in result ? result.document : result;
      queryClient.setQueryData(key(companyId, branchId, "count", document.id), document);
      queryClient.invalidateQueries({ queryKey: key(companyId, branchId, "counts") });
      if (document.status === "Posted") queryClient.invalidateQueries({ queryKey: ["inventory"] });
    },
  });
}

/** One counted line: the cached document gets the new line in place (no refetch while counting fast). */
export function useCountLine(companyId: string | null | undefined, branchId: string | null | undefined, id: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ inventoryItemId, note, ...entry }: { inventoryItemId: string; note?: string | null } & CountEntry) =>
      inventoryCountsApi.countLine(companyId as string, branchId as string, id as string, inventoryItemId, entry, note),
    onSuccess: (line) =>
      queryClient.setQueryData<CountDocument>(key(companyId, branchId, "count", id || ""), (document) => {
        if (!document) return document;
        const lines = document.lines.map((current) => (current.inventoryItemId === line.inventoryItemId ? line : current));
        const counted = lines.filter((current) => current.countedQuantity !== null).length;
        return { ...document, lines, countedCount: counted, uncountedCount: lines.length - counted };
      }),
  });
}

export function useCategories(companyId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: ["inventory", companyId || "", "categories"],
    queryFn: () => inventoryCountsApi.categories(companyId as string),
    enabled: Boolean(companyId) && enabled,
  });
}

export function useCategoryMutation<TArgs>(companyId: string | null | undefined, run: (args: TArgs) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventory", companyId || "", "categories"] });
      queryClient.invalidateQueries({ queryKey: ["inventory", companyId || ""] });
    },
  });
}
