import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { httpClient } from "../../../shared/api/httpClient";
import type { CountOptions } from "./inventoryCountsApi";

// Inventory Phase 2, step 3: transfers between locations of a branch (one step) or to another branch (sent, then received once).

export type TransferStatus = "Draft" | "InTransit" | "Received" | "Cancelled";
export type TransferDirection = "Outgoing" | "Incoming" | "Internal";
export type ShortageReason = "Damaged" | "Lost" | "Miscount" | "Other";
export const TRANSFER_STATUSES: TransferStatus[] = ["Draft", "InTransit", "Received", "Cancelled"];
export const SHORTAGE_REASONS: ShortageReason[] = ["Damaged", "Lost", "Miscount", "Other"];

export type TransferLine = {
  lineNumber: number;
  inventoryItemId: string;
  code: string;
  name: string;
  unitSymbol: string;
  allowsFractionalQuantity: boolean;
  quantity: number;
  availableAtSource: number | null;
  receivedQuantity: number | null;
  shortageQuantity: number | null;
  shortageReason: ShortageReason | null;
  note: string | null;
  // null without Inventory.View / AdjustStock.
  unitCost: number | null;
  sentValue: number | null;
  receivedValue: number | null;
  transitLossValue: number | null;
};

export type TransferDocument = {
  id: string;
  number: number;
  kind: "SameBranch" | "InterBranch";
  status: TransferStatus;
  direction: TransferDirection;
  sourceBranchId: string;
  sourceBranchName: string;
  sourceLocationId: string;
  sourceLocationName: string;
  destinationBranchId: string;
  destinationBranchName: string;
  destinationLocationId: string;
  destinationLocationName: string;
  note: string | null;
  createdByUserId: string;
  createdAtUtc: string;
  sentAtUtc: string | null;
  receivedAtUtc: string | null;
  cancelledAtUtc: string | null;
  outTransactionId: string | null;
  inTransactionId: string | null;
  showsValues: boolean;
  sentValue: number | null;
  receivedValue: number | null;
  transitLossValue: number | null;
  isOverdue: boolean;
  transitAlertHours: number;
  canEdit: boolean;
  canReceive: boolean;
  lines: TransferLine[];
};

export type TransferSummary = {
  id: string;
  number: number;
  kind: "SameBranch" | "InterBranch";
  status: TransferStatus;
  sourceBranchId: string;
  sourceLocationId: string;
  destinationBranchId: string;
  destinationLocationId: string;
  note: string | null;
  lineCount: number;
  sentValue: number | null;
  transitLossValue: number | null;
  createdAtUtc: string;
  sentAtUtc: string | null;
  receivedAtUtc: string | null;
};

export type TransferBranch = { branchId: string; name: string; locations: { inventoryLocationId: string; code: string; name: string; isDefault: boolean }[] };
export type TransferOptions = { sourceLocations: CountOptions["locations"]; branches: TransferBranch[]; items: CountOptions["items"] };

export type TransferInput = {
  sourceLocationId: string;
  destinationBranchId: string;
  destinationLocationId: string;
  note?: string | null;
  lines: { inventoryItemId: string; quantity: number }[];
};

export type ReceiveInput = {
  destinationLocationId?: string | null;
  lines: { inventoryItemId: string; receivedQuantity: number; shortageReason?: ShortageReason | null; note?: string | null }[];
};

const base = (companyId: string, branchId: string) => `/api/companies/${companyId}/branches/${branchId}/inventory/transfers`;

export const inventoryTransfersApi = {
  list: async (companyId: string, branchId: string, direction?: string, status?: TransferStatus | "") =>
    (await httpClient.get<TransferSummary[]>(base(companyId, branchId), { params: { ...(direction ? { direction } : {}), ...(status ? { status } : {}) } })).data,
  options: async (companyId: string, branchId: string) => (await httpClient.get<TransferOptions>(`${base(companyId, branchId)}/options`)).data,
  attention: async (companyId: string, branchId: string) =>
    (await httpClient.get<{ overdueCount: number; transitAlertHours: number }>(`${base(companyId, branchId)}/attention`)).data,
  get: async (companyId: string, branchId: string, id: string) => (await httpClient.get<TransferDocument>(`${base(companyId, branchId)}/${id}`)).data,
  create: async (companyId: string, branchId: string, body: TransferInput) => (await httpClient.post<TransferDocument>(base(companyId, branchId), body)).data,
  update: async (companyId: string, branchId: string, id: string, body: TransferInput) =>
    (await httpClient.put<TransferDocument>(`${base(companyId, branchId)}/${id}`, body)).data,
  cancel: async (companyId: string, branchId: string, id: string) => (await httpClient.post<TransferDocument>(`${base(companyId, branchId)}/${id}/cancel`)).data,
  send: async (companyId: string, branchId: string, id: string) => (await httpClient.post<TransferDocument>(`${base(companyId, branchId)}/${id}/send`)).data,
  receive: async (companyId: string, branchId: string, id: string, body: ReceiveInput) =>
    (await httpClient.post<TransferDocument>(`${base(companyId, branchId)}/${id}/receive`, body)).data,
  setTransitAlertHours: async (companyId: string, hours: number) =>
    (await httpClient.put(`/api/companies/${companyId}/inventory/settings/transit-alert-hours`, { hours })).data,
};

const key = (companyId: string | null | undefined, branchId: string | null | undefined, ...rest: string[]) => ["inventory", companyId || "", branchId || "", ...rest];

export function useTransfers(companyId: string | null | undefined, branchId: string | null | undefined, direction = "", status: TransferStatus | "" = "") {
  return useQuery({
    queryKey: key(companyId, branchId, "transfers", direction, status),
    queryFn: () => inventoryTransfersApi.list(companyId as string, branchId as string, direction, status),
    enabled: Boolean(companyId && branchId),
  });
}

export function useTransferOptions(companyId: string | null | undefined, branchId: string | null | undefined) {
  return useQuery({
    queryKey: key(companyId, branchId, "transfer-options"),
    queryFn: () => inventoryTransfersApi.options(companyId as string, branchId as string),
    enabled: Boolean(companyId && branchId),
    staleTime: 60_000,
  });
}

export function useTransfer(companyId: string | null | undefined, branchId: string | null | undefined, id: string | null | undefined) {
  return useQuery({
    queryKey: key(companyId, branchId, "transfer", id || ""),
    queryFn: () => inventoryTransfersApi.get(companyId as string, branchId as string, id as string),
    enabled: Boolean(companyId && branchId && id),
  });
}

/** Transfers in transit longer than the company's alert hours, touching this branch (the dashboard's Needs attention). */
export function useTransferAttention(companyId: string | null | undefined, branchId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: key(companyId, branchId, "transfer-attention"),
    queryFn: () => inventoryTransfersApi.attention(companyId as string, branchId as string),
    enabled: Boolean(companyId && branchId) && enabled,
    staleTime: 60_000,
  });
}

/** Any transfer action that returns the whole document: the cached document is replaced, the lists refreshed. */
export function useTransferMutation<TArgs>(companyId: string | null | undefined, branchId: string | null | undefined, run: (args: TArgs) => Promise<TransferDocument>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (document) => {
      queryClient.setQueryData(key(companyId, branchId, "transfer", document.id), document);
      queryClient.invalidateQueries({ queryKey: key(companyId, branchId, "transfers") });
      if (document.status !== "Draft") queryClient.invalidateQueries({ queryKey: ["inventory"] });
    },
  });
}
