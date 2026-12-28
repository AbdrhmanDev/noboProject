import { useQuery } from "@tanstack/react-query";
import { httpClient } from "../../../shared/api/httpClient";

// Item 8: loss prevention -- waste and variance by shift and by employee (GET .../branches/{branchId}/loss-prevention/report?from&to) and
// the events behind each number (GET .../loss-prevention/events?from&to&shift&outside&employee&kind). Owner or Reports.LossPrevention,
// flag reports.lossPrevention.
export { FEATURE_LOSS_PREVENTION } from "../../feature-flags/constants/featureCodes";
export const LOSS_PREVENTION_PERMISSION = "Reports.LossPrevention";

export type LossShiftMatch = "Own" | "ByTime" | "Overlapping" | "None";
export type LossEventKind = "Refund" | "Void" | "Cancellation" | "Discount" | "Waste" | "Count";

export type LossTotals = {
  sales: number;
  paymentCount: number;
  refundCount: number;
  refundValue: number;
  voidCount: number;
  voidValue: number;
  cancellationCount: number;
  discountCount: number;
  discountValue: number;
  refundVoidPercent: number | null;
  discountPercent: number | null;
  wasteCount: number;
  wasteValue: number;
  countCount: number;
  countVarianceValue: number;
  cashVarianceAmount: number | null;
  overlappingCount: number;
};

export type LossShiftRow = {
  shiftId: string | null;
  terminalName: string | null;
  openedByUserId: string | null;
  openedByName: string | null;
  openedAtUtc: string | null;
  closedAtUtc: string | null;
  status: string | null;
  totals: LossTotals;
};

export type LossEmployeeRow = { userId: string; name: string | null; shiftCount: number; totals: LossTotals };

export type LossReport = { fromDay: string; toDay: string; shifts: LossShiftRow[]; employees: LossEmployeeRow[]; total: LossTotals };

export type LossEvent = {
  key: string;
  kind: LossEventKind;
  atUtc: string;
  employeeUserId: string;
  employeeName: string | null;
  approvedByName: string | null;
  shiftId: string | null;
  shiftMatch: LossShiftMatch;
  value: number;
  salesOrderId: string | null;
  reference: string | null;
  reason: string | null;
  isCash: boolean;
};

/** Which events to list: one shift (null + outside = those outside any shift), one employee, a kind. */
export type LossEventFilter = { shift?: string | null; outside?: boolean; employee?: string | null; kind?: string | null };

const base = (companyId: string, branchId: string) => `/api/companies/${companyId}/branches/${branchId}/loss-prevention`;

export const lossPreventionApi = {
  report: async (companyId: string, branchId: string, from: string, to: string) =>
    (await httpClient.get<LossReport>(`${base(companyId, branchId)}/report`, { params: { from, to } })).data,
  events: async (companyId: string, branchId: string, from: string, to: string, filter: LossEventFilter) =>
    (await httpClient.get<LossEvent[]>(`${base(companyId, branchId)}/events`, {
      params: {
        from,
        to,
        ...(filter.shift ? { shift: filter.shift } : {}),
        ...(filter.outside ? { outside: true } : {}),
        ...(filter.employee ? { employee: filter.employee } : {}),
        ...(filter.kind ? { kind: filter.kind } : {}),
      },
    })).data,
};

export const useLossReport = (companyId?: string | null, branchId?: string | null, from?: string, to?: string, enabled = true) =>
  useQuery({
    queryKey: ["loss-prevention", companyId || "", branchId || "", "report", from || "", to || ""],
    queryFn: () => lossPreventionApi.report(companyId as string, branchId as string, from as string, to as string),
    enabled: Boolean(companyId && branchId && from && to && enabled),
  });

export const useLossEvents = (companyId?: string | null, branchId?: string | null, from?: string, to?: string, filter?: LossEventFilter | null) =>
  useQuery({
    queryKey: ["loss-prevention", companyId || "", branchId || "", "events", from || "", to || "", filter ?? null],
    queryFn: () => lossPreventionApi.events(companyId as string, branchId as string, from as string, to as string, filter as LossEventFilter),
    enabled: Boolean(companyId && branchId && from && to && filter),
  });
