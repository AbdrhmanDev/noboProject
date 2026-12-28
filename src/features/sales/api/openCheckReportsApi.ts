import { useQuery } from "@tanstack/react-query";
import { httpClient } from "../../../shared/api/httpClient";

// Open check reports (GET /sales/voids and /sales/tables): same access as the other sales reports (SalesOrders.View, branch access;
// an Own-scoped reader sees only their own voids / checks). Company-calendar days fromDate..toDate (both included), at most 92 days
// (400 SalesReport.OpenCheckPeriodTooLong otherwise).
export const OPEN_CHECK_REPORT_MAX_DAYS = 92;
export const OPEN_CHECK_PERIOD_TOO_LONG = "SalesReport.OpenCheckPeriodTooLong";

export type VoidReportGroup = { key: string; name: string; count: number; quantity: number; amount: number; wasteValue: number };

export type VoidReportRow = {
  voidId: string;
  voidedAtUtc: string;
  salesOrderId: string;
  orderNumber: number;
  dailyOrderNumber: number | null;
  tableCode: string | null;
  roundNumber: number;
  productVariantId: string;
  productName: string;
  variantName: string;
  // "Chicken Burger - Large", or just the product name when the product has one variant.
  itemName?: string;
  quantity: number;
  // What the void took off the check (before tax and discount).
  amount: number;
  voidReasonId: string;
  reasonName: string;
  stockAction: "Restock" | "Waste" | "None" | string;
  note: string | null;
  requestedByUserId: string;
  requestedByName: string;
  approvedByUserId: string;
  approvedByName: string;
  restockedValue: number;
  wasteValue: number;
  /** Invoiced order: the waste moved on its credit note and is counted in the waste report, not in this report's totals. */
  wasteInWasteReport?: boolean;
};

export type VoidReport = {

  fromUtc: string;
  toUtc: string;
  timeZone: string;
  count: number;
  quantity: number;
  amount: number;
  restockedValue: number;
  wasteValue: number;
  byReason: VoidReportGroup[];
  byRequester: VoidReportGroup[];
  byApprover: VoidReportGroup[];
  byProduct: VoidReportGroup[];
  rows: VoidReportRow[];
};

export type TableReportRow = {
  restaurantTableId: string | null;
  tableCode: string | null;
  tableName: string | null;
  checkCount: number;
  totalValue: number;
  averageValue: number;
  // From the first send to the close (the payment).
  averageCheckMinutes: number | null;
  // From seating to freeing the table, per seating (only seatings already freed).
  averageSeatedMinutes: number | null;
};

export type TableReport = {
  fromUtc: string;
  toUtc: string;
  timeZone: string;
  checkCount: number;
  totalValue: number;
  averageValue: number;
  averageCheckMinutes: number | null;
  averageSeatedMinutes: number | null;
  tables: TableReportRow[];
};

export type ReportPeriod = { fromDate: string; toDate: string };

const base = (companyId: string, branchId: string) => `/api/companies/${companyId}/branches/${branchId}/sales`;

export async function getVoidReport(companyId: string, branchId: string, period: ReportPeriod) {
  const response = await httpClient.get<VoidReport>(`${base(companyId, branchId)}/voids`, { params: period });
  return response.data;
}

export async function getTableReport(companyId: string, branchId: string, period: ReportPeriod) {
  const response = await httpClient.get<TableReport>(`${base(companyId, branchId)}/tables`, { params: period });
  return response.data;
}

const noRetryOnTooLong = (count: number, error: unknown) => (error as { code?: string } | null)?.code !== OPEN_CHECK_PERIOD_TOO_LONG && count < 1;

export function useVoidReport(companyId: string | null | undefined, branchId: string | null | undefined, period: ReportPeriod, enabled = true) {
  return useQuery({
    queryKey: ["sales", "voids", companyId || "", branchId || "", period.fromDate, period.toDate],
    queryFn: () => getVoidReport(companyId as string, branchId as string, period),
    enabled: Boolean(companyId) && Boolean(branchId) && enabled,
    staleTime: 60_000,
    // Opening the report always reads it again: a void made a moment ago on the POS shows at once.
    refetchOnMount: "always",
    retry: noRetryOnTooLong,
  });
}

export function useTableReport(companyId: string | null | undefined, branchId: string | null | undefined, period: ReportPeriod, enabled = true) {
  return useQuery({
    queryKey: ["sales", "tables", companyId || "", branchId || "", period.fromDate, period.toDate],
    queryFn: () => getTableReport(companyId as string, branchId as string, period),
    enabled: Boolean(companyId) && Boolean(branchId) && enabled,
    staleTime: 60_000,
    retry: noRetryOnTooLong,
  });
}
