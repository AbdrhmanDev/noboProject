import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { httpClient } from "../../../shared/api/httpClient";

// Item 7: pending write-off (the "تالف / بانتظار الإتلاف" location per branch) and the write-off minutes (محضر إتلاف), behind the
// inventory.writeOff flag.

export const FEATURE_INVENTORY_WRITE_OFF = "inventory.writeOff";
export type WriteOffStatus = "Draft" | "Approved" | "Cancelled";
export const WRITE_OFF_STATUSES: WriteOffStatus[] = ["Draft", "Approved", "Cancelled"];
export type WriteOffSourceKind = "WasteComponent" | "RefundWaste" | "VoidWaste";
export type WriteOffLineStatus = "Active" | "Removed" | "Released";

export type OpenWriteOffDocument = { id: string; number: number };
export type OpenWriteOffWork = {
  branchId: string;
  branchName: string;
  pendingWasteDocumentCount: number;
  pendingWasteDocuments: OpenWriteOffDocument[];
  draftMinutes: OpenWriteOffDocument[];
};
export type PendingWriteOffSetting = { enabled: boolean; sinceUtc: string | null; holdingLocationIds: string[]; openWork?: OpenWriteOffWork[] };

export type WriteOffSummary = {
  id: string;
  number: number;
  status: WriteOffStatus;
  fromDay: string;
  toDay: string;
  lineCount: number;
  totalValue: number;
  createdAtUtc: string;
  approvedAtUtc: string | null;
};

export type WriteOffLine = {
  id: string;
  lineNumber: number;
  sourceKind: WriteOffSourceKind;
  sourceId: string;
  signatureOnly: boolean;
  inventoryItemId: string;
  itemCode: string;
  itemName: string;
  unitSymbol: string;
  originLocationId: string | null;
  locationName: string | null;
  reference: string;
  recordedAtUtc: string;
  recordedQuantity: number;
  quantity: number;
  unitCost: number | null;
  recordedValue: number;
  value: number;
  reason: string;
  status: WriteOffLineStatus;
  // Feature 6: the menu item the component belongs to (null for an item wasted as it is).
  parentKey?: string | null;
  parentName?: string | null;
  parentQuantity?: number | null;
};

export type WriteOffTotal = { key: string; name: string | null; lineCount: number; value: number };
export type WriteOffCommitteeMember = { position: number; name: string; title: string | null };

export type WriteOffMinutes = {
  id: string;
  number: number;
  status: WriteOffStatus;
  fromDay: string;
  toDay: string;
  note: string | null;
  createdByUserId: string;
  createdAtUtc: string;
  approvedByUserId: string | null;
  approvedAtUtc: string | null;
  cancelledByUserId: string | null;
  cancelledAtUtc: string | null;
  totalValue: number;
  heldValue: number;
  signatureOnlyValue: number;
  lines: WriteOffLine[];
  byLocation: WriteOffTotal[];
  byReason: WriteOffTotal[];
  committee: WriteOffCommitteeMember[];
  canEdit: boolean;
  canApprove: boolean;
};

export type WriteOffPrint = {
  legalName: string;
  tradeName: string | null;
  vatNumber: string | null;
  commercialRegistrationNumber: string | null;
  branchName: string;
  createdByName: string | null;
  approvedByName: string | null;
  cancelledByName: string | null;
  printedAtUtc: string;
  minutes: WriteOffMinutes;
};

export type WriteOffPending = { fromDay: string; toDay: string; wasteLineCount: number; wasteValue: number; signatureLineCount: number; signatureValue: number };
export type WriteOffCommitteeInput = { name: string; title?: string | null };

export const writeOffNumber = (number: number) => `WO-${String(number).padStart(6, "0")}`;

const base = (companyId: string, branchId: string) => `/api/companies/${companyId}/branches/${branchId}/inventory/write-offs`;
const settingUrl = (companyId: string) => `/api/companies/${companyId}/inventory/settings/pending-write-off`;

export const inventoryWriteOffApi = {
  setting: async (companyId: string) => (await httpClient.get<PendingWriteOffSetting>(settingUrl(companyId))).data,
  setSetting: async (companyId: string, enabled: boolean) => (await httpClient.put<PendingWriteOffSetting>(settingUrl(companyId), { enabled })).data,
  list: async (companyId: string, branchId: string, status?: WriteOffStatus | "") =>
    (await httpClient.get<WriteOffSummary[]>(base(companyId, branchId), { params: status ? { status } : {} })).data,
  pending: async (companyId: string, branchId: string, fromDay?: string, toDay?: string) =>
    (await httpClient.get<WriteOffPending>(`${base(companyId, branchId)}/pending`, { params: { ...(fromDay ? { fromDay } : {}), ...(toDay ? { toDay } : {}) } })).data,
  attention: async (companyId: string, branchId: string) => (await httpClient.get<WriteOffAttention>(`${base(companyId, branchId)}/attention`)).data,
  get: async (companyId: string, branchId: string, id: string) => (await httpClient.get<WriteOffMinutes>(`${base(companyId, branchId)}/${id}`)).data,
  print: async (companyId: string, branchId: string, id: string) => (await httpClient.get<WriteOffPrint>(`${base(companyId, branchId)}/${id}/print`)).data,
  create: async (companyId: string, branchId: string, body: { fromDay?: string; toDay?: string; note?: string | null }) =>
    (await httpClient.post<WriteOffMinutes>(base(companyId, branchId), body)).data,
  change: async (companyId: string, branchId: string, id: string, body: { note: string | null; committee: WriteOffCommitteeInput[] }) =>
    (await httpClient.put<WriteOffMinutes>(`${base(companyId, branchId)}/${id}`, body)).data,
  reduce: async (companyId: string, branchId: string, id: string, lineId: string, quantity: number) =>
    (await httpClient.post<WriteOffMinutes>(`${base(companyId, branchId)}/${id}/lines/${lineId}/reduce`, { quantity })).data,
  remove: async (companyId: string, branchId: string, id: string, lineId: string) =>
    (await httpClient.post<WriteOffMinutes>(`${base(companyId, branchId)}/${id}/lines/${lineId}/remove`)).data,
  approve: async (companyId: string, branchId: string, id: string) => (await httpClient.post<WriteOffMinutes>(`${base(companyId, branchId)}/${id}/approve`)).data,
  cancel: async (companyId: string, branchId: string, id: string) => (await httpClient.post<WriteOffMinutes>(`${base(companyId, branchId)}/${id}/cancel`)).data,
};

const key = (companyId: string | null | undefined, branchId: string | null | undefined, ...rest: string[]) => ["inventory", companyId || "", branchId || "", ...rest];

export function usePendingWriteOffSetting(companyId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: ["inventory", companyId || "", "pending-write-off"],
    queryFn: () => inventoryWriteOffApi.setting(companyId as string),
    enabled: Boolean(companyId) && enabled,
  });
}

export function useSetPendingWriteOff(companyId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (enabled: boolean) => inventoryWriteOffApi.setSetting(companyId as string, enabled),
    onSuccess: (result) => queryClient.setQueryData(["inventory", companyId || "", "pending-write-off"], result),
  });
}

export function useWriteOffList(companyId: string | null | undefined, branchId: string | null | undefined, status: WriteOffStatus | "" = "") {
  return useQuery({
    queryKey: key(companyId, branchId, "write-offs", status),
    queryFn: () => inventoryWriteOffApi.list(companyId as string, branchId as string, status),
    enabled: Boolean(companyId && branchId),
  });
}

/** Slice 5: the dashboard's "Needs attention" -- waste held in "تالف" and draft minutes of the branch. */
export type WriteOffAttention = { pendingCount: number; pendingValue: number; oldestPendingAtUtc: string | null; draftCount: number };

export function useWriteOffAttention(companyId: string | null | undefined, branchId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: key(companyId, branchId, "write-off-attention"),
    queryFn: () => inventoryWriteOffApi.attention(companyId as string, branchId as string),
    enabled: enabled && Boolean(companyId && branchId),
    staleTime: 60_000,
  });
}

export function useWriteOffPending(companyId: string | null | undefined, branchId: string | null | undefined, fromDay = "", toDay = "") {
  return useQuery({
    queryKey: key(companyId, branchId, "write-off-pending", fromDay, toDay),
    queryFn: () => inventoryWriteOffApi.pending(companyId as string, branchId as string, fromDay, toDay),
    enabled: Boolean(companyId && branchId),
  });
}

export function useWriteOff(companyId: string | null | undefined, branchId: string | null | undefined, id: string | null | undefined) {
  return useQuery({
    queryKey: key(companyId, branchId, "write-off", id || ""),
    queryFn: () => inventoryWriteOffApi.get(companyId as string, branchId as string, id as string),
    enabled: Boolean(companyId && branchId && id),
  });
}

export function useWriteOffPrint(companyId: string | null | undefined, branchId: string | null | undefined, id: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: key(companyId, branchId, "write-off-print", id || ""),
    queryFn: () => inventoryWriteOffApi.print(companyId as string, branchId as string, id as string),
    enabled: Boolean(companyId && branchId && id) && enabled,
  });
}

/** Any minutes action: the cached minutes is replaced; lists, stock and reports refresh (stock may have moved). */
export function useWriteOffMutation<TArgs>(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  run: (args: TArgs) => Promise<WriteOffMinutes>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (minutes) => {
      queryClient.setQueryData(key(companyId, branchId, "write-off", minutes.id), minutes);
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
    },
  });
}
