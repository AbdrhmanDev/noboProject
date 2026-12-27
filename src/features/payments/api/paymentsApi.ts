import { httpClient } from "../../../shared/api/httpClient";
import type {
  DocumentCompliance,
  InvoiceClearance,
  ActivePaymentMethod,
  ChangePaymentMethodStatusRequest,
  CreatePaymentMethodRequest,
  CreditNoteResponse,
  CustomerReceiptResponse,
  PaymentMethodAdmin,
  PaymentMethodAdminFilters,
  PaymentMethodResponse,
  PrintCustomerReceiptRequest,
  PrintCustomerReceiptResponse,
  ReceiveSalesOrderPaymentRequest,
  RefundOrApprovalResponse,
  RefundSalesOrderPaymentRequest,
  SalesOrderPaymentHistory,
  SalesOrderPaymentResponse,
  UpdatePaymentMethodRequest,
} from "../types/payment.types";

function salesOrderPaymentsUrl(
  companyId: string,
  branchId: string,
  salesOrderId: string,
) {
  return `/api/companies/${companyId}/branches/${branchId}/sales-orders/${salesOrderId}/payments`;
}

function salesOrdersUrl(companyId: string, branchId: string) {
  return `/api/companies/${companyId}/branches/${branchId}/sales-orders`;
}

function paymentsUrl(companyId: string) {
  return `/api/companies/${companyId}/payments`;
}

function compactParams(filters: object) {
  return Object.fromEntries(
    Object.entries(filters).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  );
}

function createPaymentIdempotencyKey(prefix: string) {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID()}`;
  }

  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export async function getActivePaymentMethods(companyId: string) {
  const response = await httpClient.get<ActivePaymentMethod[]>(
    `${paymentsUrl(companyId)}/methods`,
  );

  return response.data;
}

export async function getPaymentMethods(
  companyId: string,
  filters: PaymentMethodAdminFilters = {},
) {
  const response = await httpClient.get<PaymentMethodAdmin[]>(
    `${paymentsUrl(companyId)}/admin/methods`,
    {
      params: compactParams(filters),
    },
  );

  return response.data;
}

export async function getPaymentMethodDetails(
  companyId: string,
  paymentMethodId: string,
) {
  const response = await httpClient.get<PaymentMethodAdmin>(
    `${paymentsUrl(companyId)}/admin/methods/${paymentMethodId}`,
  );

  return response.data;
}

export async function createPaymentMethod(
  companyId: string,
  payload: CreatePaymentMethodRequest,
) {
  const response = await httpClient.post<PaymentMethodResponse>(
    `${paymentsUrl(companyId)}/methods`,
    payload,
  );

  return response.data;
}

export async function updatePaymentMethod(
  companyId: string,
  paymentMethodId: string,
  payload: UpdatePaymentMethodRequest,
) {
  const response = await httpClient.put<PaymentMethodAdmin>(
    `${paymentsUrl(companyId)}/admin/methods/${paymentMethodId}`,
    payload,
  );

  return response.data;
}

export async function changePaymentMethodStatus(
  companyId: string,
  paymentMethodId: string,
  payload: ChangePaymentMethodStatusRequest,
) {
  const response = await httpClient.put<PaymentMethodAdmin>(
    `${paymentsUrl(companyId)}/admin/methods/${paymentMethodId}/status`,
    payload,
  );

  return response.data;
}

export async function getSalesOrderPayments(
  companyId: string,
  branchId: string,
  salesOrderId: string,
) {
  const response = await httpClient.get<SalesOrderPaymentHistory>(
    salesOrderPaymentsUrl(companyId, branchId, salesOrderId),
  );

  return response.data;
}

export async function receiveSalesOrderPayment(
  companyId: string,
  branchId: string,
  salesOrderId: string,
  payload: ReceiveSalesOrderPaymentRequest,
) {
  const response = await httpClient.post<SalesOrderPaymentResponse>(
    salesOrderPaymentsUrl(companyId, branchId, salesOrderId),
    payload,
    {
      headers: {
        "Idempotency-Key": createPaymentIdempotencyKey("payment"),
      },
    },
  );

  return response.data;
}

// Phase 2a: re-prepare a ZATCA (KSA Phase 2) document whose preparation failed. Idempotent; never prints.
export async function rePrepareInvoiceCompliance(companyId: string, branchId: string, invoiceId: string) {
  const response = await httpClient.post<DocumentCompliance>(
    `${salesOrdersUrl(companyId, branchId)}/invoices/${invoiceId}/compliance/prepare`,
  );

  return response.data;
}

// Phase 2b: ask ZATCA to clear a tax invoice now. The server waits up to its own 90 s client timeout, so this call allows 120 s.
export async function requestInvoiceClearance(companyId: string, branchId: string, invoiceId: string) {
  const response = await httpClient.post<InvoiceClearance>(
    `${salesOrdersUrl(companyId, branchId)}/invoices/${invoiceId}/clearance`,
    undefined,
    { timeout: 120_000 },
  );

  return response.data;
}

// GET .../sales-orders/{salesOrderId}/receipt -- the receipt already issued (idempotently, exactly
// once) by ReceiveSalesOrderPaymentHandler on full settlement. 404-shaped errors (via the shared
// error normalizer) mean the order is not yet fully paid; the caller decides what that means.
export async function getCustomerReceiptForSalesOrder(
  companyId: string,
  branchId: string,
  salesOrderId: string,
) {
  const response = await httpClient.get<CustomerReceiptResponse>(
    `${salesOrdersUrl(companyId, branchId)}/${salesOrderId}/receipt`,
  );

  return response.data;
}

// POST .../sales-orders/receipts/{customerReceiptId}/print -- manual print/reprint. A fresh
// Idempotency-Key is generated on every call (same convention as receiveSalesOrderPayment/
// refundSalesOrderPayment above), so every explicit click is a genuinely new, intentional reprint
// request -- never silently deduplicated the way a real network retry of the SAME request would be.
export async function printCustomerReceipt(
  companyId: string,
  branchId: string,
  customerReceiptId: string,
  payload: PrintCustomerReceiptRequest,
) {
  const response = await httpClient.post<PrintCustomerReceiptResponse>(
    `${salesOrdersUrl(companyId, branchId)}/receipts/${customerReceiptId}/print`,
    payload,
    {
      headers: {
        "Idempotency-Key": createPaymentIdempotencyKey("receipt-print"),
      },
    },
  );

  return response.data;
}

// Phase 2c -- refund by lines: the credit note covers exactly the chosen lines (none = everything that remains) and the refund equals it.
export type LineRefundLineInput = { originalInvoiceLineId: string; quantity: number };

export type RefundableLine = {
  originalInvoiceLineId: string;
  lineNumber: number;
  productName: string;
  variantName: string;
  quantity: number;
  creditedQuantity: number;
  reservedQuantity: number;
  remainingQuantity: number;
  lineGrossAmount: number;
  // The order line it invoices: the POS lists only what is left to cancel after the kitchen started by it.
  salesOrderLineId?: string | null;
};

export type RefundablePayment = {
  salesOrderPaymentId: string;
  methodName: string;
  methodKind: string;
  amount: number;
  refundedAmount: number;
  refundableAmount: number;
};

export type RefundableLinesResult = {
  salesOrderId: string;
  hasInvoice: boolean;
  invoiceId: string | null;
  invoiceNumber: string | null;
  currencyCode: string | null;
  currencyMinorUnitDigits: number;
  netPaidAmount: number;
  lines: RefundableLine[];
  payments: RefundablePayment[];
};

export type LineRefundAllocation = { salesOrderPaymentId: string; methodName: string; methodKind: string; amount: number };

export type LineRefundPreview = {
  lines: { originalInvoiceLineId: string; productName: string; variantName: string; quantity: number; netAmount: number; taxAmount: number; grossAmount: number }[];
  netAmount: number;
  taxAmount: number;
  grossAmount: number;
  roundingDifference: number;
  refundAmount: number;
  currencyCode: string;
  allocations: LineRefundAllocation[];
  requiresOpenShift: boolean;
};

export type LineRefundOutcome = {
  outcome: "Refunded" | "ApprovalRequired";
  creditNoteId: string | null;
  creditNoteNumber: string | null;
  refundAmount: number;
  roundingDifference: number;
  allocations: LineRefundAllocation[];
  approval: { approvalRequestId: string; status: string; expiresAtUtc: string; amount: number; currencyCode: string } | null;
  // Kitchen printers the cancel slip did not reach (items still being prepared were taken off the kitchen).
  kitchenSlipsNotPrinted?: string[] | null;
};

export async function getRefundableLines(companyId: string, branchId: string, salesOrderId: string) {
  const response = await httpClient.get<RefundableLinesResult>(`${salesOrdersUrl(companyId, branchId)}/${salesOrderId}/refundable-lines`);
  return response.data;
}

export async function previewLineRefund(
  companyId: string, branchId: string, salesOrderId: string, lines: LineRefundLineInput[], preferredPaymentId: string | null,
) {
  const response = await httpClient.post<LineRefundPreview>(`${salesOrdersUrl(companyId, branchId)}/${salesOrderId}/line-refunds/preview`, { lines, preferredPaymentId });
  return response.data;
}

export async function refundOrderLines(
  companyId: string, branchId: string, salesOrderId: string, idempotencyKey: string,
  // Owner decision 2026-12-27: a void reason from the list (note when it needs one) decides the stock; no free-text reason.
  payload: {
    lines: LineRefundLineInput[]; preferredPaymentId: string | null; posShiftId: string | null; voidReasonId: string; note: string | null; posTerminalId: string | null;
  },
) {
  const response = await httpClient.post<LineRefundOutcome>(`${salesOrdersUrl(companyId, branchId)}/${salesOrderId}/line-refunds`, payload, {
    headers: { "Idempotency-Key": idempotencyKey },
  });
  return response.data;
}

// The full credit note of an invoiced order (no lines = everything still creditable). One fixed reason and one key per order, so every
// payment of a split-paid order refunds against the SAME note (a repeat returns it instead of issuing another).
export async function issueFullCreditNote(companyId: string, branchId: string, salesOrderId: string) {
  const response = await httpClient.post<CreditNoteResponse>(
    `${salesOrdersUrl(companyId, branchId)}/${salesOrderId}/credit-notes`,
    { reason: "استرجاع كامل للطلب", lines: [] },
    { headers: { "Idempotency-Key": `full-refund-${salesOrderId}` } },
  );

  return response.data;
}

export async function refundSalesOrderPayment(
  companyId: string,
  branchId: string,
  salesOrderId: string,
  salesOrderPaymentId: string,
  payload: RefundSalesOrderPaymentRequest,
) {
  const response = await httpClient.post<RefundOrApprovalResponse>(
    `${salesOrderPaymentsUrl(
      companyId,
      branchId,
      salesOrderId,
    )}/${salesOrderPaymentId}/refunds`,
    payload,
    {
      headers: {
        "Idempotency-Key": createPaymentIdempotencyKey("refund"),
      },
    },
  );

  return response.data;
}
