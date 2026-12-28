export type PaymentMethodKind = "Cash" | "Card" | "BankTransfer" | "Other";

export type PaymentMethodAdminStatus = "Active" | "Suspended";

export type PaymentMethodAdminFilters = {
  status?: PaymentMethodAdminStatus | "";
  kind?: PaymentMethodKind | "";
  search?: string;
};

export type ActivePaymentMethod = {
  paymentMethodId: string;
  companyId: string;
  code: string;
  name: string;
  kind: PaymentMethodKind;
  sortOrder: number;
};

export type PaymentMethodAdmin = ActivePaymentMethod & {
  status: PaymentMethodAdminStatus;
  isActive: boolean;
  createdAtUtc: string;
};

export type CreatePaymentMethodRequest = {
  code: string;
  name: string;
  kind: PaymentMethodKind;
  sortOrder: number;
};

export type PaymentMethodResponse = ActivePaymentMethod & {
  isActive: boolean;
  createdAtUtc: string;
};

export type UpdatePaymentMethodRequest = {
  code: string;
  name: string;
  sortOrder: number;
};

export type ChangePaymentMethodStatusRequest = {
  status: PaymentMethodAdminStatus;
};

export type SalesOrderPaymentMethod = {
  id: string;
  code: string;
  name: string;
  kind: PaymentMethodKind;
};

export type ReceiveSalesOrderPaymentRequest = {
  paymentMethodId: string;
  amount: number;
  posShiftId: string | null;
};

export type SalesOrderPaymentResponse = {
  salesOrderPaymentId: string;
  salesOrderId: string;
  paymentMethod: SalesOrderPaymentMethod;
  currencyCode: string;
  currencyMinorUnitDigits: number;
  amount: number;
  posShiftId: string | null;
  receivedByUserId: string;
  receivedAtUtc: string;
  grossPaidAmount: number;
  refundedAmount: number;
  netPaidAmount: number;
  paidAmount: number;
  remainingAmount: number;
  isFullyPaid: boolean;
  wasAlreadyProcessed: boolean;
  // Phase 2a (KSA Phase 2): present when this payment completed a ZATCA sale. receiptPrintRequested false = nothing was printed.
  compliance?: DocumentCompliance | null;
};

export type DocumentCompliance = {
  invoiceId: string;
  status: string;
  receiptPrintRequested: boolean;
  errorCode: string | null;
  errorMessage: string | null;
  // Phase 2b: a tax invoice (Standard) waiting for ZATCA clearance -- the POS requests it right away ("sending to ZATCA...").
  clearanceRequired?: boolean;
};

// Phase 2b: POST .../invoices/{id}/clearance. inProgress: another sender holds it right now; ask again shortly.
export type InvoiceClearance = {
  invoiceId: string;
  status: string;
  cleared: boolean;
  inProgress: boolean;
  receiptPrintRequested: boolean;
  pendingClearanceSlipAllowed: boolean;
  errorCode: string | null;
  errorMessage: string | null;
};

export type RefundSalesOrderPaymentRequest = {
  amount: number;
  posShiftId: string | null;
  reason: string;
  // Required once the order has an issued invoice: the credit note this refund pays out against.
  creditNoteId?: string | null;
};

export type CreditNoteResponse = {
  creditNoteId: string;
  invoiceNumber: string;
  grossAmount: number;
  wasAlreadyIssued: boolean;
  // Phase 2a: the BR-CO-17 rounding residue of a credit that completes earlier partial credits (positive = credited a little more than was
  // charged; the refund stays capped at what remains paid). 0 almost always.
  roundingDifference?: number;
};

export type SalesOrderPaymentRefundResponse = {
  salesOrderPaymentRefundId: string;
  salesOrderPaymentId: string;
  salesOrderId: string;
  amount: number;
  posShiftId: string | null;
  reason: string;
  refundedByUserId: string;
  refundedAtUtc: string;
  paymentAmount: number;
  paymentRefundedAmount: number;
  paymentRefundableAmount: number;
  grossPaidAmount: number;
  refundedAmount: number;
  netPaidAmount: number;
  remainingAmount: number;
  wasAlreadyProcessed: boolean;
};

// Refund Approval Integration: the refund submission endpoint no longer always returns a refund
// directly -- when the caller lacks direct refund authority and the company's approval policy
// applies, it instead returns a Pending approval reference. Both branches must be handled
// explicitly; never assume "Refunded".
export type PendingRefundApprovalResult = {
  approvalRequestId: string;
  status: string;
  expiresAtUtc: string;
  amount: number;
  currencyCode: string;
  // Item 8c: a cash refund above the company's owner amount -- only the Owner can approve it.
  ownerApprovalRequired?: boolean;
};

export type RefundOrApprovalResponse =
  | { outcome: "Refunded"; refund: SalesOrderPaymentRefundResponse; approval: null }
  | { outcome: "ApprovalRequired"; refund: null; approval: PendingRefundApprovalResult };

export type SalesOrderPaymentRefundHistoryItem = {
  salesOrderPaymentRefundId: string;
  amount: number;
  reason: string;
  refundedByUserId: string;
  refundedAtUtc: string;
};

export type SalesOrderPaymentHistoryItem = {
  salesOrderPaymentId: string;
  paymentMethod: SalesOrderPaymentMethod;
  currencyCode: string;
  currencyMinorUnitDigits: number;
  amount: number;
  refundedAmount: number;
  refundableAmount: number;
  receivedByUserId: string;
  receivedAtUtc: string;
  refunds: SalesOrderPaymentRefundHistoryItem[];
};

export type SalesOrderPaymentHistory = {
  salesOrderId: string;
  currencyCode: string;
  currencyMinorUnitDigits: number;
  payableAmount: number;
  grossPaidAmount: number;
  refundedAmount: number;
  netPaidAmount: number;
  paidAmount: number;
  remainingAmount: number;
  isFullyPaid: boolean;
  payments: SalesOrderPaymentHistoryItem[];
};

// ---- P9.1: receipt printing ----
// Mirrors Nobo.Api.Sales.SalesOrders.SalesOrderEndpointContracts.CustomerReceiptResponse. Only the
// top-level fields the print UI actually needs are typed in full; Lines/Payments are the source
// data for the backend's own rendering pipeline (Invoice -> Effective Template -> RenderedDocument
// -> PrintJob -> Printer) and are never rendered independently here -- kept as unknown[] on
// purpose, not omitted, so the shape stays honest about what the response actually contains.
export type CustomerReceiptResponse = {
  customerReceiptId: string;
  receiptNumber: number;
  receiptNumberFormatted: string;
  companyId: string;
  branchId: string;
  salesOrderId: string;
  salesOrderNumber: number;
  salesOrderNumberFormatted: string;
  customerId: string | null;
  issuedByUserId: string;
  issuedAtUtc: string;
  posShiftId: string | null;
  posTerminalId: string | null;
  posTerminalCode: string | null;
  posTerminalName: string | null;
  currencyCode: string;
  currencyMinorUnitDigits: number;
  payableAmount: number;
  grossPaidAmount: number;
  refundedAmount: number;
  netPaidAmount: number;
  lines: unknown[];
  payments: unknown[];
};

// POST .../sales-orders/receipts/{customerReceiptId}/print -- DeviceId is always explicit; the
// manual-print endpoint has no "resolve it for me" mode (that only exists internally, for
// auto-print). The frontend must therefore already know which device to send, typically the
// branch's single active ReceiptPrinter (see features/devices' branch-routing status).
export type PrintCustomerReceiptRequest = {
  deviceId: string;
  // Phase 2b: the "order summary - NOT a tax invoice - pending ZATCA clearance" slip (no QR) of a tax invoice not cleared yet.
  pendingClearanceSlip?: boolean;
};

export type PrintCustomerReceiptResponse = {
  printJobId: string;
  customerReceiptId: string;
  documentId: string;
  documentType: string;
  status: string;
  createdAtUtc: string;
  wasAlreadyProcessed: boolean;
};
