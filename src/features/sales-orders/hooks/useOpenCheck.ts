import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getPosVoidReasons,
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

export function useVoidApprovers(companyId: string | null | undefined, branchId: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ["sales-orders", "void-approvers", companyId, branchId],
    queryFn: () => getVoidApprovers(companyId as string, branchId as string),
    enabled: Boolean(companyId) && Boolean(branchId) && enabled,
    staleTime: 60_000,
  });
}
