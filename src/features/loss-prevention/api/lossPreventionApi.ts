import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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

// ---- Item 8b: alerts, thresholds, reviews ----

export type LossAlertKind = "RefundVoidPercent" | "RefundVoidCount" | "DiscountPercent" | "DiscountCount" | "OwnOrder";

export type LossPreventionSettings = {
  refundVoidPercent: number;
  minimumSalesAmount: number;
  refundVoidMaxPerShift: number;
  ownOrderMinutes: number;
  discountPercent: number;
  discountMaxPerShift: number;
  ownerCashRefundApprovalEnabled: boolean;
  ownerCashRefundAmount: number | null;
  isDefault: boolean;
  updatedByUserId: string | null;
  updatedByName: string | null;
  updatedAtUtc: string | null;
  canEdit: boolean;
};

export type LossPreventionSettingsInput = Omit<LossPreventionSettings, "isDefault" | "updatedByUserId" | "updatedByName" | "updatedAtUtc" | "canEdit">;

export type LossAlertReview = { reviewedByUserId: string; reviewedByName: string | null; reviewedAtUtc: string; note: string | null; stillCovers: boolean };

export type LossAlert = {
  key: string;
  kind: LossAlertKind;
  employeeUserId: string;
  employeeName: string | null;
  shiftId: string | null;
  terminalName: string | null;
  shiftOpenedAtUtc: string | null;
  day: string | null;
  count: number;
  value: number;
  sales: number;
  percent: number | null;
  threshold: number;
  lastAtUtc: string;
  salesOrderId: string | null;
  reference: string | null;
  eventKind: LossEventKind | null;
  minutesAfterPayment: number | null;
  review: LossAlertReview | null;
};

export type LossAlerts = { fromDay: string; toDay: string; settings: LossPreventionSettings; alerts: LossAlert[]; openCount: number; reviewedCount: number };

export const lossAlertsApi = {
  alerts: async (companyId: string, branchId: string, from: string, to: string, reviewed: boolean) =>
    (await httpClient.get<LossAlerts>(`${base(companyId, branchId)}/alerts`, { params: { from, to, ...(reviewed ? { reviewed: true } : {}) } })).data,
  attention: async (companyId: string, branchId: string) =>
    (await httpClient.get<{ openCount: number; fromDay: string; toDay: string }>(`${base(companyId, branchId)}/attention`)).data,
  review: async (companyId: string, branchId: string, body: { alertKey: string; note: string | null; from: string; to: string }) =>
    (await httpClient.post<LossAlert>(`${base(companyId, branchId)}/alerts/review`, body)).data,
  settings: async (companyId: string) => (await httpClient.get<LossPreventionSettings>(`/api/companies/${companyId}/loss-prevention/settings`)).data,
  saveSettings: async (companyId: string, body: LossPreventionSettingsInput) =>
    (await httpClient.put<LossPreventionSettings>(`/api/companies/${companyId}/loss-prevention/settings`, body)).data,
};

export const useLossAlerts = (companyId?: string | null, branchId?: string | null, from?: string, to?: string, reviewed = false, enabled = true) =>
  useQuery({
    queryKey: ["loss-prevention", companyId || "", branchId || "", "alerts", from || "", to || "", reviewed],
    queryFn: () => lossAlertsApi.alerts(companyId as string, branchId as string, from as string, to as string, reviewed),
    enabled: Boolean(companyId && branchId && from && to && enabled),
  });

/** Needs attention: the branch's alerts of the last 7 days nobody reviewed. */
export const useLossAttention = (companyId?: string | null, branchId?: string | null, enabled = true) =>
  useQuery({
    queryKey: ["loss-prevention", companyId || "", branchId || "", "attention"],
    queryFn: () => lossAlertsApi.attention(companyId as string, branchId as string),
    enabled: Boolean(companyId && branchId && enabled),
    staleTime: 60_000,
  });

export const useReviewLossAlert = (companyId?: string | null, branchId?: string | null) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { alertKey: string; note: string | null; from: string; to: string }) => lossAlertsApi.review(companyId as string, branchId as string, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["loss-prevention", companyId || ""] }),
  });
};

export const useLossSettings = (companyId?: string | null, enabled = true) =>
  useQuery({
    queryKey: ["loss-prevention", companyId || "", "settings"],
    queryFn: () => lossAlertsApi.settings(companyId as string),
    enabled: Boolean(companyId && enabled),
  });

export const useSaveLossSettings = (companyId?: string | null) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: LossPreventionSettingsInput) => lossAlertsApi.saveSettings(companyId as string, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["loss-prevention", companyId || ""] }),
  });
};
