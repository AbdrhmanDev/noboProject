import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  cancelAfterKitchen,
  previewCancelAfterKitchen,
  type CancelAfterKitchenLine,
  type CancelAfterKitchenRequest,
  createVoidReason,

  getPosVoidReasons,
  getVoidReasonSettings,
  updateVoidReason,
  type SaveVoidReasonRequest,
  getVoidApprovers,
  printGuestCheck,
  sendSalesOrderRound,
  voidSalesOrderLine,
  type VoidSalesOrderLineRequest,
} from "../api/openCheckApi";
import { draftSalesOrderQueryKeys } from "./useDraftSalesOrder";

type Scope = { companyId: string | null | undefined; branchId: string | null | undefined; salesOrderId: string | null | undefined };

function useRefreshOrder({ companyId, branchId, salesOrderId }: Scope) {
  const queryClient = useQueryClient();
  return async () => {
    if (!companyId || !branchId || !salesOrderId) return;
    await queryClient.invalidateQueries({ queryKey: draftSalesOrderQueryKeys.details(companyId, branchId, salesOrderId) });
  };
}

export function useSendSalesOrderRound(scope: Scope) {
  const refresh = useRefreshOrder(scope);
  return useMutation({
    mutationFn: () => sendSalesOrderRound(scope.companyId as string, scope.branchId as string, scope.salesOrderId as string),
    onSuccess: refresh,
  });
}

export function useVoidSalesOrderLine(scope: Scope) {
  const refresh = useRefreshOrder(scope);
  return useMutation({
    mutationFn: ({ salesOrderLineId, payload }: { salesOrderLineId: string; payload: VoidSalesOrderLineRequest }) =>
      voidSalesOrderLine(scope.companyId as string, scope.branchId as string, scope.salesOrderId as string, salesOrderLineId, payload),
    onSuccess: refresh,
  });
}

export function usePrintGuestCheck(scope: Scope) {
  const refresh = useRefreshOrder(scope);
  return useMutation({
    mutationFn: (options: { sendPendingLines?: boolean } = {}) =>
      printGuestCheck(scope.companyId as string, scope.branchId as string, scope.salesOrderId as string, options),
    onSuccess: (_result, options) => (options?.sendPendingLines ? refresh() : undefined),
  });
}

export function usePosVoidReasons(companyId: string | null | undefined, branchId: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ["sales-orders", "void-reasons", companyId, branchId],
    queryFn: () => getPosVoidReasons(companyId as string, branchId as string),
    enabled: Boolean(companyId) && Boolean(branchId) && enabled,
    staleTime: 60_000,
  });
}

export function useVoidReasonSettings(companyId: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ["sales-orders", "void-reason-settings", companyId],
    queryFn: () => getVoidReasonSettings(companyId as string),
    enabled: Boolean(companyId) && enabled,
  });
}

// Create (no id) or update a void reason; refreshes the settings list and the POS list.
export function useSaveVoidReason(companyId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ voidReasonId, payload }: { voidReasonId?: string | null; payload: SaveVoidReasonRequest }) =>
      voidReasonId
        ? updateVoidReason(companyId as string, voidReasonId, payload)
        : createVoidReason(companyId as string, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sales-orders", "void-reason-settings", companyId] });
      queryClient.invalidateQueries({ queryKey: ["sales-orders", "void-reasons", companyId] });
    },
  });
}

export function useVoidApprovers(companyId: string | null | undefined, branchId: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ["sales-orders", "void-approvers", companyId, branchId],
    queryFn: () => getVoidApprovers(companyId as string, branchId as string),
    enabled: Boolean(companyId) && Boolean(branchId) && enabled,
    staleTime: 60_000,
  });
}

// Bug 5: the summary before the manager confirms (what goes back and how), asked again whenever the selection changes. Saves nothing.
export function useCancelAfterKitchenPreview(
  scope: Scope,
  expectedDraftVersion: number | null | undefined,
  lines: CancelAfterKitchenLine[] | null,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ["sales-orders", "cancel-after-kitchen-preview", scope.companyId, scope.branchId, scope.salesOrderId, expectedDraftVersion, lines],
    queryFn: () =>
      previewCancelAfterKitchen(scope.companyId as string, scope.branchId as string, scope.salesOrderId as string, {
        expectedDraftVersion: expectedDraftVersion as number,
        lines,
      }),
    enabled: Boolean(scope.companyId && scope.branchId && scope.salesOrderId) && expectedDraftVersion != null && enabled,
    retry: false,
    staleTime: 0,
  });
}

export function useCancelAfterKitchen(scope: Scope) {
  const refresh = useRefreshOrder(scope);
  return useMutation({
    mutationFn: (payload: CancelAfterKitchenRequest) =>
      cancelAfterKitchen(scope.companyId as string, scope.branchId as string, scope.salesOrderId as string, payload),
    onSuccess: refresh,
  });
}
