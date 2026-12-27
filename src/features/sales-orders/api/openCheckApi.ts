import { httpClient } from "../../../shared/api/httpClient";

// Open check (dine-in, rounds): send the new items to the kitchen, void a sent item with a manager's PIN, print the pre-bill.

function salesOrdersBaseUrl(companyId: string, branchId: string) {
  return `/api/companies/${companyId}/branches/${branchId}/sales-orders`;
}

function newKey(prefix: string) {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return `${prefix}-${crypto.randomUUID()}`;
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export type SendRoundResponse = {
  salesOrderId: string;
  status: string;
  lastRoundNumber: number;
  hasPendingLines: boolean;
  dailyOrderNumber?: number | null;
};

export type VoidReason = {
  id: string;
  name: string;
  isActive: boolean;
  sortOrder: number;
  returnsToInventory: boolean;
  noteRequired: boolean;
};

export type VoidApprover = { membershipId: string; displayName: string };

export type VoidSalesOrderLineRequest = {
  expectedDraftVersion: number;
  quantity: number;
  voidReasonId: string;
  note: string | null;
  managerMembershipId: string;
  managerPin: string;
  posTerminalId: string | null;
};

export type VoidSalesOrderLineResponse = {
  salesOrderLineVoidId: string;
  salesOrderId: string;
  salesOrderLineId: string;
  voidedQuantity: number;
  remainingQuantity: number;
  stockAction: string;
  payableAmount: number;
  draftVersion: number;
  allLinesVoided: boolean;
  // The void went through, but the slip did not reach these kitchen printers: show the warning.
  kitchenSlipWarning: string | null;
  kitchenSlipNotPrintedStations: string[];
};

export type PrintGuestCheckResponse = {
  printJobId: string;
  salesOrderId: string;
  deviceId: string;
  status: string;
  createdAtUtc: string;
  wasAlreadyProcessed: boolean;
};

export async function sendSalesOrderRound(companyId: string, branchId: string, salesOrderId: string) {
  const response = await httpClient.post<SendRoundResponse>(`${salesOrdersBaseUrl(companyId, branchId)}/${salesOrderId}/send`);
  return response.data;
}

export async function getPosVoidReasons(companyId: string, branchId: string) {
  const response = await httpClient.get<VoidReason[]>(`${salesOrdersBaseUrl(companyId, branchId)}/void-reasons`);
  return response.data;
}

// Settings (Restaurant.Manage): the company's whole list, inactive included. Reasons are never deleted, only deactivated.
export type SaveVoidReasonRequest = {
  name: string;
  sortOrder: number;
  returnsToInventory: boolean;
  noteRequired: boolean;
  isActive: boolean;
};

function voidReasonSettingsUrl(companyId: string) {
  return `/api/companies/${companyId}/settings/void-reasons`;
}

export async function getVoidReasonSettings(companyId: string) {
  const response = await httpClient.get<VoidReason[]>(voidReasonSettingsUrl(companyId));
  return response.data;
}

export async function createVoidReason(companyId: string, payload: SaveVoidReasonRequest) {
  const response = await httpClient.post<VoidReason>(voidReasonSettingsUrl(companyId), payload);
  return response.data;
}

export async function updateVoidReason(companyId: string, voidReasonId: string, payload: SaveVoidReasonRequest) {
  const response = await httpClient.put<VoidReason>(`${voidReasonSettingsUrl(companyId)}/${voidReasonId}`, payload);
  return response.data;
}

export async function getVoidApprovers(companyId: string, branchId: string) {
  const response = await httpClient.get<VoidApprover[]>(`${salesOrdersBaseUrl(companyId, branchId)}/void-approvers`);
  return response.data;
}

export async function voidSalesOrderLine(
  companyId: string,
  branchId: string,
  salesOrderId: string,
  salesOrderLineId: string,
  payload: VoidSalesOrderLineRequest,
) {
  const response = await httpClient.post<VoidSalesOrderLineResponse>(
    `${salesOrdersBaseUrl(companyId, branchId)}/${salesOrderId}/lines/${salesOrderLineId}/void`,
    payload,
  );
  return response.data;
}

// Each press is a new print (a new key). sendPendingLines: only after the cashier confirmed sending the new items first.
export async function printGuestCheck(
  companyId: string,
  branchId: string,
  salesOrderId: string,
  options: { deviceId?: string | null; sendPendingLines?: boolean } = {},
) {
  const response = await httpClient.post<PrintGuestCheckResponse>(
    `${salesOrdersBaseUrl(companyId, branchId)}/${salesOrderId}/print-bill`,
    { deviceId: options.deviceId ?? null, sendPendingLines: Boolean(options.sendPendingLines) },
    { headers: { "Idempotency-Key": newKey("bill") } },
  );
  return response.data;
}

// Bug 5: "إلغاء بعد ما المطبخ بدأ" -- the selected items (lines null = everything still on the order), a void reason, a manager's PIN.
// A paid order gets its extra back by the same methods (cash from this device's open shift); an invoiced one gets a credit note too.
export type CancelAfterKitchenLine = { salesOrderLineId: string; quantity: number };

export type CancelAfterKitchenPreviewRequest = { expectedDraftVersion: number; lines: CancelAfterKitchenLine[] | null };

export type CancelAfterKitchenRefund = { salesOrderPaymentId: string; methodName: string; methodKind: string; amount: number };

export type CancelAfterKitchenPreview = {
  invoiced: boolean;
  refundAmount: number;
  refunds: CancelAfterKitchenRefund[];
  requiresOpenShift: boolean;
  managerNeedsRefundRight: boolean;
  orderCancelled: boolean;
  orderClosed: boolean;
  payableAmount: number;
};

export type CancelAfterKitchenRequest = CancelAfterKitchenPreviewRequest & {
  voidReasonId: string;
  note: string | null;
  managerMembershipId: string;
  managerPin: string;
  posTerminalId: string | null;
  posShiftId: string | null;
};

export type CancelAfterKitchenResponse = {
  salesOrderId: string;
  status: string;
  orderCancelled: boolean;
  payableAmount: number;
  draftVersion: number;
  lines: { salesOrderLineVoidId: string; salesOrderLineId: string; voidedQuantity: number; remainingQuantity: number; stockAction: string }[];
  tableRelease: string | null;
  kitchenSlipWarning: string | null;
  kitchenSlipNotPrintedStations: string[];
  refundedAmount: number;
  refunds: (CancelAfterKitchenRefund & { salesOrderPaymentRefundId: string })[];
  creditNoteId: string | null;
  creditNoteNumber: string | null;
  orderClosed: boolean;
};

export async function previewCancelAfterKitchen(companyId: string, branchId: string, salesOrderId: string, payload: CancelAfterKitchenPreviewRequest) {
  const response = await httpClient.post<CancelAfterKitchenPreview>(`${salesOrdersBaseUrl(companyId, branchId)}/${salesOrderId}/cancel-after-kitchen/preview`, payload);
  return response.data;
}

export async function cancelAfterKitchen(companyId: string, branchId: string, salesOrderId: string, payload: CancelAfterKitchenRequest) {
  const response = await httpClient.post<CancelAfterKitchenResponse>(`${salesOrdersBaseUrl(companyId, branchId)}/${salesOrderId}/cancel-after-kitchen`, payload);
  return response.data;
}
