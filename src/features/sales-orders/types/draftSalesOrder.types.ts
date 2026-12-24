import type { SalesOrderPaymentHistoryItem } from "../../payments/types/payment.types";

export type SalesOrderFulfillmentType = "DineIn" | "Takeaway" | "Delivery";

// "PerUnit" | "ByWeight" (Variable-Weight Products Phase B).
export type SellingMode = "PerUnit" | "ByWeight";

// A per-modifier-selection quantity, independent of the line's own product quantity/weight
// (Variable-Weight Products Phase C1). ONLY valid for a ByWeight line; a PerUnit line keeps using
// modifierOptionIds. A request line uses exactly one of modifierOptionIds/modifierSelections,
// never both -- the backend rejects a request that sends both as non-empty.
export type ModifierSelectionInput = {
  modifierOptionId: string;
  quantity: number;
};

// Scale Label Barcodes Phase 1: where a ByWeight line's weight came from. Only "ScaleLabel" is
// verified by the server (it re-decodes the raw label on every create/update); "Manual" and
// "ScaleBridge" are declarations. null/absent = unknown (lines created before this existed).
export type WeightSource = "Manual" | "ScaleLabel" | "ScaleBridge";

export type DraftSalesOrderLineInput = {
  productVariantId: string;
  quantity: number;
  modifierOptionIds?: string[];
  modifierSelections?: ModifierSelectionInput[];
  // ByWeight lines only. An update replaces EVERY line, so both are re-sent for every line on
  // every update; a ScaleLabel line must carry the RAW scanned label in scaleLabelBarcode.
  weightSource?: WeightSource;
  scaleLabelBarcode?: string;
  // KDS Phase 1: the line's kitchen note (max 200); re-sent on every update like the rest.
  kitchenNote?: string | null;
};

export type DraftSalesOrderDiscountInput = {
  type: "FixedAmount" | "Percentage";
  value: number;
  reason: string;
};

export type CreateDraftSalesOrderRequest = {
  fulfillmentType: SalesOrderFulfillmentType;
  restaurantTableId: string | null;
  customerId: string | null;
  lines: DraftSalesOrderLineInput[];
  discount: DraftSalesOrderDiscountInput | null;
  // KDS Phase 1: the order-level kitchen note (max 300). An update replaces the whole draft, so
  // omitting it clears it -- build updates with buildDraftUpdateRequest (utils/draftRequest).
  kitchenNote?: string | null;
};

export type UpdateDraftSalesOrderRequest = CreateDraftSalesOrderRequest & {
  expectedDraftVersion: number;
};

export type DraftSalesOrderUnitOfMeasure = {
  id: string;
  code: string;
  name: string;
  symbol: string;
};

export type DraftSalesOrderLineModifier = {
  modifierGroupId: string;
  modifierGroupName: string;
  modifierOptionId: string;
  modifierOptionName: string;
  amountAdjustment: number;
  // Independent selection count (Variable-Weight Products Phase C1). Always 1 for a PerUnit line.
  quantity: number;
  // amountAdjustment * quantity -- the modifier's own contribution to the line, independent of
  // the product's own quantity/weight.
  extendedAmount: number;
};

export type DraftSalesOrderLine = {
  salesOrderLineId: string;
  lineNumber: number;
  productVariantId: string;
  productName: string;
  variantName: string;
  sku: string | null;
  salesUnitOfMeasure: DraftSalesOrderUnitOfMeasure;
  quantity: number;
  baseUnitPrice: number;
  modifierUnitAdjustmentTotal: number;
  unitPrice: number;
  lineSubtotalAmount: number;
  discountAmount: number;
  discountedAmount: number;
  modifiers: DraftSalesOrderLineModifier[];
  // "PerUnit" | "ByWeight" (Variable-Weight Products Phase B). For ByWeight, `quantity` is the
  // measured weight in `salesUnitOfMeasure` and `unitPrice` is the price per that sales unit.
  sellingMode: SellingMode;
  // Scale Label Barcodes Phase 1 (see WeightSource). null = unknown; always null for PerUnit.
  weightSource?: WeightSource | null;
  scaleLabelBarcode?: string | null;
  weightSourceVerified?: boolean;
  kitchenNote?: string | null;
  // Open check: the round the line went to the kitchen in (null = not sent yet, still editable) and how much of it was voided
  // after it was sent (quantity is what is left).
  roundNumber?: number | null;
  voidedQuantity?: number;
};

export type DraftSalesOrderDiscount = {
  salesOrderDiscountId: string;
  kind: string;
  type: string;
  requestedValue: number;
  appliedAmount: number;
  reason: string;
  appliedByUserId: string;
  appliedAtUtc: string;
};

export type DraftSalesOrderTaxSummary = {
  taxCategoryId: string;
  taxCategoryCode: string;
  taxCategoryName: string;
  treatment: string;
  ratePercent: number;
  configuredAmount: number;
  netAmount: number;
  taxAmount: number;
  grossAmount: number;
};

export type DraftSalesOrderKitchenTicket = {
  kitchenTicketId: string;
  kitchenStationId: string;
  kitchenStationCode: string;
  kitchenStationName: string;
  status: "New" | "Accepted" | "Preparing" | "Ready" | "Served" | "Cancelled" | string;
};

// Real Dine-In table info from SalesOrderDetailsResult.restaurantTable —
// replaces the old shortened-GUID table display wherever available.
export type DraftSalesOrderRestaurantTable = {
  restaurantTableId: string;
  code: string;
  name: string | null;
  restaurantFloorId: string;
  restaurantFloorName: string;
};

// Real customer association (POS Customer Data task) -- Customers are company-wide, never
// branch-scoped; this is just the small subset of Customer fields the order needs to display.
export type DraftSalesOrderCustomer = {
  customerId: string;
  customerNumberFormatted: string;
  name: string;
  phone: string | null;
};

export type DraftSalesOrder = {
  salesOrderId: string;
  orderNumber?: number;
  orderNumberFormatted?: string;
  // The short number the counter calls out (per branch, per business day), given when the order is confirmed.
  dailyOrderNumber?: number | null;
  // Open check: rounds sent so far, and whether lines still wait to be sent.
  lastRoundNumber?: number;
  hasPendingLines?: boolean;
  companyId: string;
  branchId: string;
  priceListId: string;
  priceListName: string;
  currencyCode: string;
  fulfillmentType: SalesOrderFulfillmentType;
  restaurantTableId: string | null;
  restaurantTable?: DraftSalesOrderRestaurantTable | null;
  customerId?: string | null;
  customer?: DraftSalesOrderCustomer | null;
  status: "Draft" | "Confirmed" | "Cancelled" | "Closed";
  cancellationKind?: "Standard" | "PreparedVoid" | string | null;
  draftVersion: number;
  confirmedAtUtc?: string | null;
  confirmedByUserId?: string | null;
  cancelledAtUtc?: string | null;
  cancelledByUserId?: string | null;
  cancellationReason?: string | null;
  closedAtUtc?: string | null;
  closedByUserId?: string | null;
  subtotalAmount: number;
  isTaxEnabled: boolean;
  priceListTaxMode: string | null;
  discountAmount: number;
  netAmount: number;
  taxAmount: number;
  grossAmount: number;
  currencyMinorUnitDigits: number;
  payableAmount: number;
  grossPaidAmount?: number;
  refundedAmount?: number;
  netPaidAmount?: number;
  remainingAmount?: number;
  isFullyPaid?: boolean;
  createdByUserId: string;
  createdAtUtc: string;
  wasAlreadyCreated?: boolean;
  discount: DraftSalesOrderDiscount | null;
  taxSummaries: DraftSalesOrderTaxSummary[];
  lines: DraftSalesOrderLine[];
  kitchenNote?: string | null;
  payments?: SalesOrderPaymentHistoryItem[];
  kitchenTickets?: DraftSalesOrderKitchenTicket[];
  // The issued tax invoice (null until issued) and its credit/debit notes (order details only).
  invoice?: SalesOrderInvoiceSummary | null;
  notes?: SalesOrderInvoiceSummary[] | null;
  // Phase 2c: what credit notes returned (and debit notes added), and the items returned.
  creditedAmount?: number;
  debitedAmount?: number;
  returnedLines?: SalesOrderReturnedLine[];
};

export type SalesOrderInvoiceSummary = {
  invoiceId: string;
  invoiceNumber: string;
  invoiceType: "SimplifiedTaxInvoice" | "StandardTaxInvoice" | "CreditNote" | "DebitNote" | string;
  legalSubtype: string;
  issuedAtUtc: string;
};

export type ConfirmSalesOrderKitchenTicketItemModifier = {
  modifierGroupName: string;
  modifierOptionName: string;
};

export type ConfirmSalesOrderKitchenTicketItem = {
  kitchenTicketItemId: string;
  salesOrderLineId: string;
  lineNumber: number;
  productName: string;
  variantName: string;
  quantity: number;
  uomCode: string;
  modifiers: ConfirmSalesOrderKitchenTicketItemModifier[];
};

export type ConfirmSalesOrderKitchenTicket = {
  kitchenTicketId: string;
  kitchenStationId: string;
  kitchenStationCode: string;
  kitchenStationName: string;
  status: string;
  items: ConfirmSalesOrderKitchenTicketItem[];
};

export type ConfirmSalesOrderResponse = {
  salesOrderId: string;
  status: "Confirmed";
  confirmedAtUtc: string;
  confirmedByUserId: string;
  wasAlreadyConfirmed: boolean;
  kitchenTickets: ConfirmSalesOrderKitchenTicket[];
  // Present only when Confirm re-priced the order because the company's billing regime (VAT on/off) changed after it was priced.
  taxRegimeRepricing?: ConfirmSalesOrderTaxRegimeRepricing | null;
  // The short daily order number given by this confirm (null for an order confirmed before it existed).
  dailyOrderNumber?: number | null;
};

export type ConfirmSalesOrderTaxRegimeRepricing = {
  previousIsTaxEnabled: boolean;
  isTaxEnabled: boolean;
  previousTaxAmount: number;
  taxAmount: number;
  previousPayableAmount: number;
  payableAmount: number;
};

export type CloseSalesOrderResponse = {
  salesOrderId: string;
  status: "Closed";
  closedAtUtc: string;
  closedByUserId: string;
  payableAmount: number;
  grossPaidAmount: number;
  refundedAmount: number;
  netPaidAmount: number;
  paidAmount: number;
  remainingAmount: number;
  wasAlreadyClosed: boolean;
};

export type CancelSalesOrderRequest = {
  reason: string;
  // Open check: also free the table (prompt after every item was voided).
  releaseTable?: boolean;
};

export type CancelSalesOrderResponse = {
  salesOrderId: string;
  status: "Cancelled";
  cancelledAtUtc: string;
  cancelledByUserId: string;
  cancellationReason: string;
  wasAlreadyCancelled: boolean;
  inventoryReversed: boolean;
  inventoryStockTransactionId: string | null;
};

export type VoidPreparedSalesOrderRequest = {
  reason: string;
};

export type VoidPreparedSalesOrderKitchenTicket = {
  kitchenTicketId: string;
  status: string;
  startedAtUtc: string | null;
  startedByUserId: string | null;
  readyAtUtc: string | null;
  readyByUserId: string | null;
  cancelledAtUtc: string | null;
  cancelledByUserId: string | null;
};

export type VoidPreparedSalesOrderResponse = {
  salesOrderId: string;
  status: "Cancelled";
  cancellationKind: "PreparedVoid";
  cancelledAtUtc: string;
  cancelledByUserId: string;
  cancellationReason: string;
  wasAlreadyVoided: boolean;
  kitchenTickets: VoidPreparedSalesOrderKitchenTicket[];
};

export type RetrievableSalesOrderStatus = "Draft" | "Confirmed";

export type RetrievableSalesOrdersFilters = {
  pageNumber?: number;
  pageSize?: number;
  status?: RetrievableSalesOrderStatus | "";
  fulfillmentType?: SalesOrderFulfillmentType | "";
  restaurantTableId?: string;
  search?: string;
};

export type RetrievableSalesOrder = {
  salesOrderId: string;
  orderNumber: number;
  orderNumberFormatted: string;
  status: RetrievableSalesOrderStatus;
  fulfillmentType: SalesOrderFulfillmentType | null;
  restaurantTableId: string | null;
  restaurantTableCode: string | null;
  draftVersion: number;
  currencyCode: string;
  payableAmount: number;
  netPaidAmount: number;
  remainingAmount: number;
  isFullyPaid: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
};

export type RetrievableSalesOrdersResponse = {
  pageNumber: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  items: RetrievableSalesOrder[];
};

// Discount Approval Integration. Backend enum names: "Percentage" | "FixedAmount". Only the fields
// below are ever sent -- never lines/customer/table/applied amount/allocations.
export type RequestSalesOrderDiscountRequest = {
  discountType: "Percentage" | "FixedAmount";
  value: number;
  reason: string;
};

export type AppliedSalesOrderDiscountResponse = {
  salesOrderDiscountId: string;
  discountType: string;
  requestedValue: number;
  appliedAmount: number;
  reason: string;
  netAmount: number;
  taxAmount: number;
  grossAmount: number;
  payableAmount: number;
  draftVersion: number;
};

// Display-only estimates: computed by the backend at request time, never used for execution.
export type PendingDiscountApprovalResponse = {
  approvalRequestId: string;
  status: string;
  expiresAtUtc: string;
  discountType: string;
  requestedValue: number;
  estimatedAppliedAmount: number;
  estimatedEffectivePercent: number;
};

// Discriminated by outcome -- exactly one of applied/approval is populated.
export type RequestSalesOrderDiscountResponse = {
  outcome: "Applied" | "ApprovalRequired";
  applied: AppliedSalesOrderDiscountResponse | null;
  approval: PendingDiscountApprovalResponse | null;
};

// POST /sales-orders/{targetSalesOrderId}/merge -- proposed contract (table transfer/merge API
// spec), not implemented by the backend yet.
export type MergeSalesOrdersRequest = {
  sourceSalesOrderId: string;
  expectedTargetVersion?: number;
  expectedSourceVersion?: number;
};

export type MergeSalesOrdersResponse = {
  salesOrder: DraftSalesOrder;
  mergedSalesOrderId: string;
  releasedRestaurantTableId: string | null;
};

export type SalesOrderReturnedLine = {
  originalInvoiceLineId: string;
  productName: string;
  variantName: string;
  quantity: number;
  grossAmount: number;
};
