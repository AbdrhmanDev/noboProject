import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  cancelSalesOrder,
  closeSalesOrder,
  confirmSalesOrder,
  createDraftSalesOrder,
  getRetrievableSalesOrders,
  getSalesOrderDetails,
  mergeSalesOrders,
  requestSalesOrderDiscount,
  updateDraftSalesOrder,
  voidPreparedSalesOrder,
} from "../api/draftSalesOrdersApi";
import { printJobQueryKeys } from "../../devices/hooks/usePrintJobs";
import type {
  CancelSalesOrderRequest,
  CreateDraftSalesOrderRequest,
  MergeSalesOrdersRequest,
  RequestSalesOrderDiscountRequest,
  RetrievableSalesOrdersFilters,
  UpdateDraftSalesOrderRequest,
  VoidPreparedSalesOrderRequest,
} from "../types/draftSalesOrder.types";

export const draftSalesOrderQueryKeys = {
  all: ["sales-orders"] as const,
  details: (companyId: string, branchId: string, salesOrderId: string) =>
    ["sales-orders", companyId, branchId, salesOrderId] as const,
  retrievable: (
    companyId: string,
    branchId: string,
    filters: RetrievableSalesOrdersFilters = {},
  ) => ["sales-orders", companyId, branchId, "retrievable", filters] as const,
};

export function useRetrievableSalesOrders(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  filters: Omit<RetrievableSalesOrdersFilters, "pageNumber"> = {},
  enabled = true,
) {
  return useInfiniteQuery({
    queryKey: draftSalesOrderQueryKeys.retrievable(companyId || "", branchId || "", filters),
    queryFn: ({ pageParam }: { pageParam: number }) =>
      getRetrievableSalesOrders(companyId as string, branchId as string, {
        ...filters,
        pageNumber: pageParam,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.pageNumber < lastPage.totalPages ? lastPage.pageNumber + 1 : undefined,
    enabled: Boolean(companyId) && Boolean(branchId) && enabled,
  });
}

export function useDraftSalesOrderDetails(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  salesOrderId: string | null | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: draftSalesOrderQueryKeys.details(
      companyId || "",
      branchId || "",
      salesOrderId || "",
    ),
    queryFn: () =>
      getSalesOrderDetails(
        companyId as string,
        branchId as string,
        salesOrderId as string,
      ),
    enabled:
      Boolean(companyId) && Boolean(branchId) && Boolean(salesOrderId) && enabled,
  });
}

export function useCreateDraftSalesOrder(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateDraftSalesOrderRequest) =>
      createDraftSalesOrder(companyId as string, branchId as string, payload),
    onSuccess: (draft) => {
      queryClient.setQueryData(
        draftSalesOrderQueryKeys.details(
          draft.companyId,
          draft.branchId,
          draft.salesOrderId,
        ),
        draft,
      );
    },
  });
}

export function useUpdateDraftSalesOrder(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  salesOrderId: string | null | undefined,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateDraftSalesOrderRequest) =>
      updateDraftSalesOrder(
        companyId as string,
        branchId as string,
        salesOrderId as string,
        payload,
      ),
    onSuccess: async (draft) => {
      const key = draftSalesOrderQueryKeys.details(draft.companyId, draft.branchId, draft.salesOrderId);
      // Open check: the update response of a confirmed check has no rounds, payments or kitchen tickets -- reload the full
      // details instead of replacing them with it (a draft keeps the fast path).
      if (draft.status && draft.status !== "Draft") {
        await queryClient.invalidateQueries({ queryKey: key });
        return;
      }
      queryClient.setQueryData(key, draft);
    },
  });
}

export function useConfirmSalesOrder(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  salesOrderId: string | null | undefined,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      confirmSalesOrder(
        companyId as string,
        branchId as string,
        salesOrderId as string,
      ),
    onSuccess: async () => {
      if (!companyId || !branchId || !salesOrderId) return;

      await queryClient.invalidateQueries({
        queryKey: draftSalesOrderQueryKeys.details(
          companyId,
          branchId,
          salesOrderId,
        ),
      });

      // P9.2: confirming a DineIn/Takeaway/Delivery order is what makes the backend create the
      // Kitchen PrintJob(s) (already done server-side -- this never creates a print request itself,
      // only refreshes the read side). Scoped to this company+branch so every print-jobs list query
      // for it (any filter combination, including the Kitchen board's own KitchenTicket-filtered
      // read) picks up the new job(s) without waiting for its own poll interval.
      queryClient.invalidateQueries({
        queryKey: [...printJobQueryKeys.all, companyId, branchId],
      });
    },
  });
}

export function useCloseSalesOrder(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  salesOrderId: string | null | undefined,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      closeSalesOrder(
        companyId as string,
        branchId as string,
        salesOrderId as string,
      ),
    onSuccess: async () => {
      if (!companyId || !branchId || !salesOrderId) return;

      await queryClient.invalidateQueries({
        queryKey: draftSalesOrderQueryKeys.details(
          companyId,
          branchId,
          salesOrderId,
        ),
      });
    },
  });
}

export function useCancelSalesOrder(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  salesOrderId: string | null | undefined,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CancelSalesOrderRequest) =>
      cancelSalesOrder(
        companyId as string,
        branchId as string,
        salesOrderId as string,
        payload,
      ),
    onSuccess: async () => {
      if (!companyId || !branchId || !salesOrderId) return;

      await queryClient.invalidateQueries({
        queryKey: draftSalesOrderQueryKeys.details(
          companyId,
          branchId,
          salesOrderId,
        ),
      });
    },
  });
}

/** @deprecated Replaced by useCancelAfterKitchen (useOpenCheck); no longer used by the POS. */
export function useVoidPreparedSalesOrder(

  companyId: string | null | undefined,
  branchId: string | null | undefined,
  salesOrderId: string | null | undefined,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: VoidPreparedSalesOrderRequest) =>
      voidPreparedSalesOrder(
        companyId as string,
        branchId as string,
        salesOrderId as string,
        payload,
      ),
    onSuccess: async () => {
      if (!companyId || !branchId || !salesOrderId) return;

      await queryClient.invalidateQueries({
        queryKey: draftSalesOrderQueryKeys.details(
          companyId,
          branchId,
          salesOrderId,
        ),
      });
    },
  });
}

// Discount-only request (direct apply OR pending approval, decided by the backend). Never touches
// lines/customer/table. On success the draft is REFETCHED from the server (never patched locally),
// so totals always come from the backend's own discount math and a stale local draft can't later
// overwrite an applied/approved discount.
export function useRequestSalesOrderDiscount(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  salesOrderId: string | null | undefined,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: RequestSalesOrderDiscountRequest) =>
      requestSalesOrderDiscount(
        companyId as string,
        branchId as string,
        salesOrderId as string,
        payload,
      ),
    onSettled: () => {
      if (!companyId || !branchId || !salesOrderId) return;
      queryClient.invalidateQueries({
        queryKey: draftSalesOrderQueryKeys.details(companyId, branchId, salesOrderId),
      });
    },
  });
}

// POS "merge tables": merges another table's order into the current one (server side, one
// transaction). Endpoint not on the backend yet -- callers gate it behind the pos.tableMerge feature flag.
export function useMergeSalesOrders(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  targetSalesOrderId: string | null | undefined,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: MergeSalesOrdersRequest) =>
      mergeSalesOrders(companyId as string, branchId as string, targetSalesOrderId as string, payload),
    onSuccess: async (_result, payload) => {
      if (!companyId || !branchId || !targetSalesOrderId) return;

      await queryClient.invalidateQueries({
        queryKey: draftSalesOrderQueryKeys.details(companyId, branchId, targetSalesOrderId),
      });
      queryClient.invalidateQueries({
        queryKey: draftSalesOrderQueryKeys.details(companyId, branchId, payload.sourceSalesOrderId),
      });
      queryClient.invalidateQueries({
        queryKey: ["sales-orders", companyId, branchId, "retrievable"],
      });
    },
  });
}
