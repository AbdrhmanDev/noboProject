import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { payLaterStep, tableCheckChoice, tableTapAction } from "../../features/pos/utils/tableOpening";
import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  History,
  Search,
  X,
} from "lucide-react";
import { getCategoryIcon } from "../../features/pos/utils/categoryIcons";
import { ROUTES } from "../../utils/routes";
import AppLayout from "../../components/AppLayout";
import { useI18n } from "../../i18n/I18nContext";
import { formatMoney } from "../../shared/utils/formatters";
import { ComplianceIssueBanner } from "../../features/pos/components/payment/ComplianceIssueBanner";
import { ClearanceBanner } from "../../features/pos/components/payment/ClearanceBanner";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { useCurrentUserProfile } from "../../features/auth/hooks/useCurrentUserProfile";
import { useBranch } from "../../features/branches/context/BranchContext";
import { useCompany } from "../../features/companies/context/CompanyContext";
import { useHasEntitlement, useHasPermission } from "../../features/companies/hooks/useCompanies";
import { ENTITLEMENT_RESTAURANT } from "../../features/companies/constants/entitlementCodes";
import { availableOrderTypes, DEFAULT_ORDER_TYPE } from "../../features/pos/utils/orderTypes";
import {
  useInventoryLocationStock,
  useOperationalInventoryLocations,
} from "../../features/inventory/hooks/useInventory";
import { PosOperationalGate } from "../../features/pos/components/PosOperationalGate";
import { useCompanyTaxSettings } from "../../features/tax/hooks/useTax";
import { usePos } from "../../features/pos/context/PosContext";
import { useOpenPosShift } from "../../features/pos/hooks/useOpenPosShift";
import { useClosePosShift } from "../../features/pos/hooks/useClosePosShift";
import { useManualCashMovement } from "../../features/pos/hooks/useManualCashMovement";
import { useSellableCatalog } from "../../features/pos/hooks/useSellableCatalog";
import { useResolveBarcode } from "../../features/pos/hooks/useResolveBarcode";
import { useKeyboardWedgeScanner } from "../../features/scanning/hooks/useKeyboardWedgeScanner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  draftSalesOrderQueryKeys,
  useConfirmSalesOrder,
  useCreateDraftSalesOrder,
  useCloseSalesOrder,
  useCancelSalesOrder,
  useDraftSalesOrderDetails,
  useMergeSalesOrders,
  useRequestSalesOrderDiscount,
  useUpdateDraftSalesOrder,
} from "../../features/sales-orders/hooks/useDraftSalesOrder";
import { LineRefundDialog } from "../../features/pos/components/refund/LineRefundDialog";
import {
  getRetrievableSalesOrders,
  getSalesOrderDetails,
} from "../../features/sales-orders/api/draftSalesOrdersApi";
import { useFeature } from "../../features/feature-flags/hooks/useFeatures";
import { FEATURE_POS_Z_REPORT, FEATURE_SCALE_BRIDGE, FEATURE_SCALE_SIMULATOR, FEATURE_TABLE_MERGE } from "../../features/feature-flags/constants/featureCodes";
import { useDraftLineEditor } from "../../features/pos/hooks/useDraftLineEditor";
import {
  useActivePaymentMethods,
  useReceiveSalesOrderPayment,
  useRefundSalesOrderPayment,
} from "../../features/payments/hooks/usePayments";
import { getRefundableLines, issueFullCreditNote } from "../../features/payments/api/paymentsApi";
import {
  useApproveSalesOrderPaymentRefund,
  useSalesOrderPaymentRefundApproval,
} from "../../features/approvals/hooks/useApprovals";
import {
  useInvalidateRestaurantSeating,
  useRestaurantSeating,
} from "../../features/restaurant/hooks/useRestaurantSeating";
import { CatalogPanel, UNCATEGORIZED_CATEGORY_ID } from "../../features/pos/components/catalog/CatalogPanel";
import { CatalogPager } from "../../features/pos/components/catalog/CatalogPager";
import { OrderSidebar } from "../../features/pos/components/order/OrderSidebar";
import { FloatingOrderButton } from "../../features/pos/components/order/FloatingOrderButton";
import { OrderBottomSheet } from "../../features/pos/components/order/OrderBottomSheet";
import { PosStatusBar } from "../../features/pos/components/order/PosStatusBar";
import { OrderDialogs } from "../../features/pos/components/order/OrderDialogs";
import { OrderRetrievalModal } from "../../features/pos/components/order/OrderRetrievalModal";
import { PaymentStep } from "../../features/pos/components/payment/PaymentStep";
import { CompleteStep } from "../../features/pos/components/payment/CompleteStep";
import { ShiftDialogs } from "../../features/pos/components/shift/ShiftDialogs";
import { ShiftReportDialog } from "../../features/pos/components/shift/ShiftReportDialog";
import { PosShiftReport } from "../../features/pos/components/shift/PosShiftReport";
import { PosMiscDialogs } from "../../features/pos/components/PosMiscDialogs";
import { NumericKeypadModal } from "../../features/pos/components/keypad/NumericKeypadModal";
import { ScaleSimulatorPanel } from "../../features/pos/components/scale/ScaleSimulatorPanel";
import { ScaleBridgePanel } from "../../features/pos/components/scale/ScaleBridgePanel";
import { useScaleReadingSimulator } from "../../features/pos/hooks/useScaleReadingSimulator";
import { useScaleBridgeReading } from "../../features/pos/hooks/useScaleBridgeReading";
import { ScaleLabelDuplicateDialog } from "../../features/pos/components/scale/ScaleLabelDuplicateDialog";
import { SCALE_LABEL_RESOLVED_FROM } from "../../features/pos/api/barcodeApi";
import { scaleLabelErrorMessage } from "../../features/pos/utils/scaleLabelMessages";
import { inventoryErrorMessage } from "../../features/inventory/utils/inventoryErrors";
import {
  getCartItemCount,
  getCashMovementLabel,
  getDefaultVariant,
  parseMoneyInput,
  parseNonNegativeMoneyInput,
  parseWeightInput,
  sortVariantsBySize,
} from "../../features/pos/utils/posFormatters";
import { getOrderPrimaryAction } from "../../features/pos/components/order/getOrderPrimaryAction";
import { SCOPE_PRIORITY, SHORTCUT_SCOPES } from "../../features/shortcuts/registry";
import { useShortcutScope } from "../../features/shortcuts/useShortcuts";
import { ShortcutHint } from "../../features/shortcuts/components/ShortcutHint";
import { ComplianceAlertBanner } from "../../features/compliance-monitoring/components/ComplianceAlertBanner";
import { PrintingStatusBanner } from "../../features/pos/components/PrintingStatusBanner";
import {
  buildDraftRequest,
  buildDraftUpdateRequest,
  draftDiscountInput,
  findMergeTarget,
  mapDraftLinesToRequest as mapLinesToDraftRequest,
  modifierKey as draftModifierKey,
  noteKey,
  withLineKitchenNote,
} from "../../features/sales-orders/utils/draftRequest";
import { getFocusableGridItems, ROVING_ITEM_SELECTOR } from "../../features/shortcuts/rovingFocus";
import {
  CATALOG_MANAGE_PERMISSION,
  CUSTOMERS_MANAGE_PERMISSION,
  CUSTOMERS_VIEW_PERMISSION,
  PAYMENTS_RECEIVE_PERMISSION,
  PAYMENTS_REFUND_PERMISSION,
  PAYMENTS_VIEW_PERMISSION,
  POS_ADJUST_CASH_DRAWER_PERMISSION,
  POS_CLOSE_SHIFT_PERMISSION,
  PRICING_MANAGE_PERMISSION,
  RESTAURANT_VIEW_PERMISSION,
  SALES_ORDERS_APPLY_DISCOUNT_PERMISSION,
  SALES_ORDERS_CANCEL_PERMISSION,
  SALES_ORDERS_CLOSE_PERMISSION,
  SALES_ORDERS_CONFIRM_PERMISSION,
  SALES_ORDERS_CREATE_PERMISSION,
  SALES_ORDERS_EDIT_DRAFT_PERMISSION,
  SALES_ORDERS_VIEW_PERMISSION,
} from "../../features/authorization/constants/applicationPermissions";
import { PosModal } from "../../features/pos/components/PosModal";
import { isOpenCheckOrder, sentLinesOf, toEditableOrder } from "../../features/pos/utils/openCheck";
import { VoidSentLineDialog } from "../../features/pos/components/openCheck/VoidSentLineDialog";
import { CancelAfterKitchenDialog } from "../../features/pos/components/openCheck/CancelAfterKitchenDialog";
import {
  useCancelAfterKitchen,
  useCancelAfterKitchenPreview,
  usePosVoidReasons,
  usePrintGuestCheck,
  useSendSalesOrderRound,
  useVoidApprovers,
  useVoidSalesOrderLine,
} from "../../features/sales-orders/hooks/useOpenCheck";

const OPEN_CHECK_ERROR_KEYS = {
  "ManagerPin.Invalid": "pos.openCheck.errors.pinInvalid",
  "ManagerPin.Locked": "pos.openCheck.errors.pinLocked",
  "ManagerPin.NotSet": "pos.openCheck.errors.pinNotSet",
  "ManagerPin.ApproverNotAvailable": "pos.openCheck.errors.approverNotAvailable",
  "ManagerPin.Required": "pos.openCheck.errors.pinRequired",
  "SalesOrder.VoidNoteRequired": "pos.openCheck.errors.noteRequired",
  "SalesOrder.VoidReasonInvalid": "pos.openCheck.errors.reasonInvalid",
  "SalesOrder.VoidQuantityTooHigh": "pos.openCheck.errors.quantityTooHigh",
  "SalesOrder.VoidBelowPaid": "pos.openCheck.errors.belowPaid",
  "SalesOrder.VoidAfterRefund": "pos.openCheck.errors.afterRefund",
  "SalesOrder.VoidNotAllowed": "pos.openCheck.errors.voidNotAllowed",
  "SalesOrder.DraftVersionConflict": "pos.openCheck.errors.changed",
  "Inventory.DefaultLocationRequired": "pos.openCheck.errors.noStockLocation",
  "SalesOrder.HasUnsentLines": "pos.openCheck.errors.unsent",
  "SalesOrder.GuestCheckNotAllowed": "pos.openCheck.errors.billNotAllowed",
  "PrintJob.EdgeAgentUpdateRequired": "pos.openCheck.errors.updateAgent",
  "SalesOrder.PreparationNotStarted": "pos.cak.errors.notStarted",
  "PaymentRefund.OwnerApprovalRequired": "pos.refundApproval.errors.ownerRequired",
  "SalesOrder.VoidLineNotAvailable": "pos.cak.errors.lineNotAvailable",
  "SalesOrder.VoidLineAlreadyRefunded": "pos.cak.errors.alreadyRefunded",
  "SalesOrder.VoidLineAwaitingRefundApproval": "pos.cak.errors.awaitingRefundApproval",
  "SalesOrder.VoidQuantityInvalid": "pos.cak.errors.quantityInvalid",
  "SalesOrder.CancelRefundIncomplete": "pos.cak.errors.refundIncomplete",
  "SalesOrder.CancelNeedsCreditNote": "pos.cak.errors.needsCreditNote",
  "SalesOrder.NotVoidable": "pos.cak.errors.notVoidable",
  "PosShift.RequiredForCashRefund": "pos.cak.shiftNeeded",
  "PosShift.NotOpen": "pos.cak.shiftNeeded",
  "PosShift.InsufficientExpectedCash": "pos.cak.errors.notEnoughCash",
};

function openCheckErrorText(error, t) {
  const key = OPEN_CHECK_ERROR_KEYS[error?.code];
  return key ? t(key) : error?.message || t("pos.openCheck.errors.generic");
}


const DEFAULT_FULFILLMENT_TYPE = DEFAULT_ORDER_TYPE;

// Backend error codes -> localized POS discount messages (never raw exception text when known).
const DISCOUNT_ERROR_KEYS = {
  "Authorization.PermissionDenied": "pos.discount.errors.permissionDenied",
  "Entitlement.NotEnabled": "pos.discount.errors.entitlementNotEnabled",
  "Branch.NotAccessible": "pos.discount.errors.branchNotAccessible",
  "SalesOrder.NotEditable": "pos.discount.errors.notEditable",
  "SalesOrder.NotAvailable": "pos.discount.errors.notAvailable",
  "SalesOrder.DiscountExceedsOrderAmount": "pos.discount.errors.exceedsOrder",
  "SalesOrder.DiscountNotApplicable": "pos.discount.errors.notApplicable",
  "SalesOrder.InvalidDiscountValue": "pos.discount.errors.invalidValue",
  "SalesOrder.InvalidDiscountType": "pos.discount.errors.invalidValue",
  "SalesOrder.DiscountPrecisionInvalid": "pos.discount.errors.invalidValue",
  "SalesOrder.DiscountReasonRequired": "pos.discount.errors.reasonRequired",
  "SalesOrder.DiscountReasonTooLong": "pos.discount.errors.reasonRequired",
};

export default function POSPage() {
  const navigate = useNavigate();
  // Runtime feature flags (Platform -> Features), formerly build-time VITE_* variables. The scale bridge is also limited to self-hosted
  // installs by the server (host requirement) and by scaleBridgeApi itself.
  const tableMergeEnabled = useFeature(FEATURE_TABLE_MERGE).enabled;
  const scaleBridgeEnabled = useFeature(FEATURE_SCALE_BRIDGE).enabled;
  const scaleSimulatorEnabled = useFeature(FEATURE_SCALE_SIMULATOR).enabled;
  // The new X/Z report + thermal print (pos.zReport); off = the shift report as before. The Z number is recorded at close either way.
  const zReportEnabled = useFeature(FEATURE_POS_Z_REPORT).enabled;
  const queryClient = useQueryClient();
  const { t } = useI18n();
  const { status, session, logout } = useAuth();
  const currentUserProfileQuery = useCurrentUserProfile();
  // Real authenticated cashier identity only (Cashier Real Identity task) -- displayName once
  // /api/auth/me resolves, the session's own real email as an immediate fallback. Never a
  // hardcoded name.
  const currentCashierName = currentUserProfileQuery.data?.displayName || session?.email || "";
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const { currentPosTerminalId } = usePos();
  const openShiftQuery = useOpenPosShift(
    currentCompanyId,
    currentBranchId,
    currentPosTerminalId,
    Boolean(currentPosTerminalId),
  );
  const catalogPermissionQuery = useHasPermission(
    currentCompanyId,
    SALES_ORDERS_CREATE_PERMISSION,
  );
  // Backend UpdateDraftSalesOrderHandler requires SalesOrders.EditDraft for every line-level
  // mutation (add/remove/quantity) on an already-existing draft. POS Authorization Hardening,
  // priority 2: line-item edit controls must honor this permission, not just order status.
  const editDraftPermissionQuery = useHasPermission(
    currentCompanyId,
    SALES_ORDERS_EDIT_DRAFT_PERMISSION,
  );
  // Backend GetSalesOrderDetails/GetRetrievableSalesOrders both require SalesOrders.View. POS
  // Authorization Hardening, priority 4: order retrieval must honor this permission explicitly.
  const salesOrdersViewPermissionQuery = useHasPermission(
    currentCompanyId,
    SALES_ORDERS_VIEW_PERMISSION,
  );
  const discountPermissionQuery = useHasPermission(
    currentCompanyId,
    SALES_ORDERS_APPLY_DISCOUNT_PERMISSION,
  );
  const confirmPermissionQuery = useHasPermission(
    currentCompanyId,
    SALES_ORDERS_CONFIRM_PERMISSION,
  );
  const closePermissionQuery = useHasPermission(
    currentCompanyId,
    SALES_ORDERS_CLOSE_PERMISSION,
  );
  const cancelPermissionQuery = useHasPermission(
    currentCompanyId,
    SALES_ORDERS_CANCEL_PERMISSION,
  );
  const restaurantPermissionQuery = useHasPermission(
    currentCompanyId,
    RESTAURANT_VIEW_PERMISSION,
  );
  const cashDrawerPermissionQuery = useHasPermission(
    currentCompanyId,
    POS_ADJUST_CASH_DRAWER_PERMISSION,
  );
  // Product stock on the flipped product card (read-only): on-hand quantities at the branch's
  // default inventory location (or its first active one). Each card fetches its own variant's
  // recipe only when flipped (PosProductCard's StockLine). Skipped without Inventory.View.
  const inventoryViewPermissionQuery = useHasPermission(currentCompanyId, "Inventory.View");
  const canViewInventory =
    !inventoryViewPermissionQuery.isLoading && inventoryViewPermissionQuery.hasPermission;
  const inventoryLocationsQuery = useOperationalInventoryLocations(
    currentCompanyId,
    currentBranchId,
    canViewInventory,
  );
  const stockLocation =
    inventoryLocationsQuery.data?.find((location) => location.isDefault) ??
    inventoryLocationsQuery.data?.[0] ??
    null;
  const locationStockQuery = useInventoryLocationStock(
    currentCompanyId,
    currentBranchId,
    stockLocation?.inventoryLocationId,
    canViewInventory,
  );
  const productInventory = useMemo(
    () => ({
      enabled: canViewInventory && Boolean(stockLocation),
      companyId: currentCompanyId,
      stockByItemId: new Map(
        (locationStockQuery.data?.items ?? []).map((item) => [item.inventoryItemId, item.quantityOnHand]),
      ),
      isLoading: inventoryLocationsQuery.isLoading || locationStockQuery.isLoading,
      isError: inventoryLocationsQuery.isError || locationStockQuery.isError,
    }),
    [
      canViewInventory,
      stockLocation,
      currentCompanyId,
      locationStockQuery.data,
      locationStockQuery.isLoading,
      locationStockQuery.isError,
      inventoryLocationsQuery.isLoading,
      inventoryLocationsQuery.isError,
    ],
  );
  const closeShiftPermissionQuery = useHasPermission(
    currentCompanyId,
    POS_CLOSE_SHIFT_PERMISSION,
  );
  const paymentsViewPermissionQuery = useHasPermission(
    currentCompanyId,
    PAYMENTS_VIEW_PERMISSION,
  );
  const paymentsReceivePermissionQuery = useHasPermission(
    currentCompanyId,
    PAYMENTS_RECEIVE_PERMISSION,
  );
  const paymentsRefundPermissionQuery = useHasPermission(
    currentCompanyId,
    PAYMENTS_REFUND_PERMISSION,
  );
  const catalogManagePermissionQuery = useHasPermission(
    currentCompanyId,
    CATALOG_MANAGE_PERMISSION,
  );
  const pricingManagePermissionQuery = useHasPermission(
    currentCompanyId,
    PRICING_MANAGE_PERMISSION,
  );
  const customersViewPermissionQuery = useHasPermission(
    currentCompanyId,
    CUSTOMERS_VIEW_PERMISSION,
  );
  const customersManagePermissionQuery = useHasPermission(
    currentCompanyId,
    CUSTOMERS_MANAGE_PERMISSION,
  );
  const canLoadCatalog =
    status === "authenticated" &&
    Boolean(currentCompanyId) &&
    Boolean(currentBranchId) &&
    Boolean(currentPosTerminalId) &&
    !catalogPermissionQuery.isLoading &&
    !catalogPermissionQuery.isError &&
    catalogPermissionQuery.hasPermission;
  const sellableCatalogQuery = useSellableCatalog(
    currentCompanyId,
    currentBranchId,
    canLoadCatalog,
  );
  const resolveBarcodeMutation = useResolveBarcode(currentCompanyId, currentBranchId);
  const taxSettingsQuery = useCompanyTaxSettings(currentCompanyId, canLoadCatalog);
  const taxSetupRequired = Boolean(
    taxSettingsQuery.data && !taxSettingsQuery.data.isConfigured,
  );
  const openShiftId = openShiftQuery.data?.posShiftId || null;
  const hasOpenShift = Boolean(openShiftId);
  const cashMovementMutation = useManualCashMovement(
    currentCompanyId,
    currentBranchId,
    currentPosTerminalId,
    openShiftId,
  );
  const closeShiftMutation = useClosePosShift(
    currentCompanyId,
    currentBranchId,
    currentPosTerminalId,
    openShiftId,
  );
  const draftScope = `${currentCompanyId || ""}:${currentBranchId || ""}:${currentPosTerminalId || ""}:${openShiftId || ""}`;
  const [draftSession, setDraftSession] = useState({
    scope: "",
    salesOrderId: null,
  });
  const draftSalesOrderId =
    draftSession.scope === draftScope ? draftSession.salesOrderId : null;
  const draftDetailsQuery = useDraftSalesOrderDetails(
    currentCompanyId,
    currentBranchId,
    draftSalesOrderId,
    Boolean(draftSalesOrderId),
  );
  const createDraftMutation = useCreateDraftSalesOrder(
    currentCompanyId,
    currentBranchId,
  );
  const updateDraftMutation = useUpdateDraftSalesOrder(
    currentCompanyId,
    currentBranchId,
    draftSalesOrderId,
  );
  // Discount-only endpoint used ONLY when the user lacks SalesOrders.ApplyDiscount (the backend
  // decides Applied vs ApprovalRequired). Authorized users keep the existing full-draft PUT path.
  const requestDiscountMutation = useRequestSalesOrderDiscount(
    currentCompanyId,
    currentBranchId,
    draftSalesOrderId,
  );
  const confirmSalesOrderMutation = useConfirmSalesOrder(
    currentCompanyId,
    currentBranchId,
    draftSalesOrderId,
  );
  const mergeSalesOrdersMutation = useMergeSalesOrders(
    currentCompanyId,
    currentBranchId,
    draftSalesOrderId,
  );
  const closeSalesOrderMutation = useCloseSalesOrder(
    currentCompanyId,
    currentBranchId,
    draftSalesOrderId,
  );
  const cancelSalesOrderMutation = useCancelSalesOrder(
    currentCompanyId,
    currentBranchId,
    draftSalesOrderId,
  );
  const cancelAfterKitchenMutation = useCancelAfterKitchen({
    companyId: currentCompanyId,
    branchId: currentBranchId,
    salesOrderId: draftSalesOrderId,
  });
  // Loaded as soon as the cashier is allowed to take payments (not only once a draft exists), so
  // the basket's payment-method choice is usable on an empty cart too.
  const paymentMethodsQuery = useActivePaymentMethods(
    currentCompanyId,
    !paymentsReceivePermissionQuery.isLoading && paymentsReceivePermissionQuery.hasPermission,
  );
  const receivePaymentMutation = useReceiveSalesOrderPayment(
    currentCompanyId,
    currentBranchId,
    draftSalesOrderId,
    currentPosTerminalId,
  );
  const refundPaymentMutation = useRefundSalesOrderPayment(
    currentCompanyId,
    currentBranchId,
    draftSalesOrderId,
    currentPosTerminalId,
  );
  const approveRefundMutation = useApproveSalesOrderPaymentRefund(
    currentCompanyId,
    currentBranchId,
    draftSalesOrderId,
    currentPosTerminalId,
  );
  const invalidateRestaurantSeating = useInvalidateRestaurantSeating();
  const [taxCategoryBanner, setTaxCategoryBanner] = useState(null);
  const [showAddPaymentMethod, setShowAddPaymentMethod] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(null);
  // Product grid pages (no scrolling). CatalogPanel measures how many cards fit on screen and
  // reports it as catalogPageSize. The page is stored with the category + search it belongs to
  // (catalogPageKey), so changing either one goes back to page 1 without an effect.
  const [catalogPageSize, setCatalogPageSize] = useState(0);
  const [catalogPageState, setCatalogPageState] = useState({ key: "", page: 0 });
  const [orderType, setOrderType] = useState(DEFAULT_FULFILLMENT_TYPE);
  // Dine-in needs RESTAURANT; until the entitlements load it is hidden too (the backend would refuse it anyway).
  const restaurantEntitlement = useHasEntitlement(currentCompanyId, ENTITLEMENT_RESTAURANT);
  const orderTypes = availableOrderTypes(restaurantEntitlement.hasEntitlement);
  const [selectedRestaurantTableId, setSelectedRestaurantTableId] = useState(null);
  const [discountInput, setDiscountInput] = useState("");
  // "Percentage" or "FixedAmount" (SAR). A fixed amount is sent as-is: the backend applies exactly that amount and derives the
  // effective percentage itself for the approval threshold, so no client-side rounding can turn 2.00 into 1.99.
  const [discountType, setDiscountType] = useState("Percentage");
  const [discountReason, setDiscountReason] = useState("");
  // Pending approval reference returned by the backend (display only -- never applied locally).
  const [discountApproval, setDiscountApproval] = useState(null);
  // Real customer association (POS Customer Data task) -- once a draft order exists, the
  // persisted SalesOrder.CustomerId is the single source of truth (see `effectiveCustomer`
  // below); this local state only ever matters BEFORE a draft exists (no order to attach a
  // customer to yet), holding the choice until the first item creates the draft.
  const [pendingCustomer, setPendingCustomer] = useState(null);
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = useState("");
  // Free-text note for the kitchen, typed from the basket. Cleared with every new/reset order.
  const [kitchenNote, setKitchenNote] = useState("");
  const [paymentAmountInput, setPaymentAmountInput] = useState("");
  const [refundDraft, setRefundDraft] = useState(null);
  // Set when a refund submission comes back with Outcome: "ApprovalRequired" -- holds just enough
  // to open the manager-approval dialog and load full details via GET .../approvals/{id}/refund.
  const [pendingRefundApproval, setPendingRefundApproval] = useState(null);
  // Never persisted anywhere beyond this local input state -- cleared immediately after every
  // approve attempt, success or failure.
  const [managerPin, setManagerPin] = useState("");
  const [lifecycleDraft, setLifecycleDraft] = useState(null);
  const [cashMovementDraft, setCashMovementDraft] = useState({
    type: "CashIn",
    amount: "",
    reason: "",
  });
  const [modal, setModal] = useState(null);
  // Touch-first POS redesign: whether the cart Bottom Sheet is open. Purely a view toggle — never
  // affects the draft order itself. Discount/note/customer/cancel/payment all live inside the cart
  // (the fixed bottom action bar was removed).
  const [isCartOpen, setIsCartOpen] = useState(false);
  // Touch-first POS redesign: which product's card is currently the FRONT/active editing target.
  // Every other product with a quantity in the cart shows its back-face summary instead -- see
  // addSellableVariant (sets this on every add path) and PosProductCard's isFlipped.
  const [activeProductId, setActiveProductId] = useState(null);
  const refundApprovalDetailsQuery = useSalesOrderPaymentRefundApproval(
    currentCompanyId,
    pendingRefundApproval?.approvalRequestId,
    modal === "refundApprovalPending",
  );
  // Persistent 3-phase workspace — never a route change, POSPage/AppLayout
  // never unmount. "payment" replaces the old PaymentModal as a non-modal
  // step; "complete" is the calm success state entered once payment finishes.
  const [phase, setPhase] = useState("order");
  const [retrievingOrderId, setRetrievingOrderId] = useState(null);
  const [toast, setToast] = useState(null);
  // Phase 2a: the paid ZATCA sale whose document still needs "re-prepare" (nothing was printed for it).
  const [complianceIssue, setComplianceIssue] = useState(null);
  // Phase 2b: the paid tax invoice (Standard / B2B) waiting for ZATCA clearance -- "sending to ZATCA..." until cleared.
  const [clearanceIssue, setClearanceIssue] = useState(null);
  const [selectedVariantProduct, setSelectedVariantProduct] = useState(null);
  const [selectedModifierVariant, setSelectedModifierVariant] = useState(null);
  const [modifierSelections, setModifierSelections] = useState({});
  // Variable-Weight Products Phase E: a ByWeight variant pending weight entry (opens the
  // "weightEntry" modal instead of adding quantity 1), the weight once confirmed (carried through
  // to the modifier picker when the variant has modifier groups), and each selected modifier
  // option's own independent quantity for that weighed line (separate from modifierSelections'
  // group-id-keyed shape above, which only ever tracked presence, never a count).
  const [weightEntryVariant, setWeightEntryVariant] = useState(null);
  const [pendingWeight, setPendingWeight] = useState(null);
  // Scale Label Barcodes Phase 1: where pendingWeight came from, carried to the modifier picker
  // with it -- { weightSource: "Manual" | "ScaleBridge" } or { weightSource: "ScaleLabel",
  // scaleLabelBarcode }.
  const [pendingWeightSource, setPendingWeightSource] = useState(null);
  // The last value the Scale Bridge panel applied into the open weight dialog. Confirming exactly
  // that weight records ScaleBridge; typing or changing it (or using the simulator) records Manual.
  const bridgeAppliedWeightRef = useRef(null);
  // A scale label already on this order, scanned again: waits for the cashier's confirmation.
  const [duplicateScaleLabel, setDuplicateScaleLabel] = useState(null);
  const [modifierQuantities, setModifierQuantities] = useState({});
  // Variable-Weight Products Phase F.2: development-only scale-reading simulator state. Always
  // constructed (cheap plain React state, no side effects) -- only ever RENDERED when
  // the pos.scaleSimulator feature flag, in the weightEntry modal below.
  const scaleSimulator = useScaleReadingSimulator();
  // Variable-Weight Products Phase F.4: polls the real Edge Agent scale bridge ONLY while the
  // weightEntry modal is actually open -- useScaleBridgeReading itself also no-ops entirely
  // unless the pos.scaleBridge feature flag is on, so this line has zero effect in every
  // deployment that hasn't explicitly turned the bridge integration on.
  const scaleBridgeState = useScaleBridgeReading(modal === "weightEntry", scaleBridgeEnabled);
  const [countedCashInput, setCountedCashInput] = useState("");
  const [closingNoteInput, setClosingNoteInput] = useState("");
  const [lastClosedShift, setLastClosedShift] = useState(null);
  // The shift whose Z report is shown (and printed once) right after it was closed.
  const [zReportShiftId, setZReportShiftId] = useState(null);
  const [selectedLineId, setSelectedLineId] = useState(null);
  const [quantityKeypadTarget, setQuantityKeypadTarget] = useState(null);
  const searchInputRef = useRef(null);
  const productGridRef = useRef(null);
  const loadedOrder = draftDetailsQuery.data || null;
  // Open check (dine-in, rounds): a confirmed dine-in order stays open for NEW items until it is paid. The cart below edits only the
  // lines not sent yet (an update carries only those -- sent lines are never touched); the sent ones are shown apart, by round,
  // and shrink only by a void with a manager's PIN.
  const isOpenCheck = isOpenCheckOrder(loadedOrder);
  const draftOrder = useMemo(() => toEditableOrder(loadedOrder), [loadedOrder]);
  const sentLines = useMemo(() => sentLinesOf(loadedOrder), [loadedOrder]);
  const draftLines = draftOrder?.lines ?? [];
  const isConfirmedOrder = draftOrder?.status === "Confirmed";
  const isClosedOrder = draftOrder?.status === "Closed";
  const isCancelledOrder = draftOrder?.status === "Cancelled";
  // The order's context (type, table, customer) changes only on a draft; an open check keeps its table and customer.
  const canEditDraftContext = !draftOrder || draftOrder.status === "Draft";
  // Items: a draft, or an open check not fully paid yet (the server refuses once it is).
  const canEditDraft = canEditDraftContext || (isOpenCheck && !loadedOrder?.isFullyPaid);
  // Narrower than canEditDraft on purpose (POS Authorization Hardening, priority 2): this gates
  // ONLY the line-item edit controls (remove/quantity, OrderLines.jsx), matching exactly what
  // backend UpdateDraftSalesOrderHandler requires (SalesOrders.EditDraft). Order-type/table
  // selection and other canEditDraft-gated actions are deliberately left alone -- they are a
  // different action surface and must not be blocked by this permission per the task's scope.
  const canEditDraftLines = canEditDraft && editDraftPermissionQuery.hasPermission;
  const effectiveOrderType = draftOrder?.fulfillmentType || orderType;
  const effectiveRestaurantTableId =
    draftOrder?.restaurantTableId ||
    (orderType === "DineIn" ? selectedRestaurantTableId : null);
  // Once a draft exists, the server-persisted customer is authoritative (never local-only state
  // -- Phase 5/13 of the POS Customer Data task). Before that, whatever the cashier picked is
  // shown from `pendingCustomer` and gets included the moment the draft is actually created.
  const effectiveCustomer = draftOrder ? (draftOrder.customer ?? null) : pendingCustomer;
  const seatingQuery = useRestaurantSeating(
    currentCompanyId,
    currentBranchId,
    orderType === "DineIn" &&
      !restaurantPermissionQuery.isLoading &&
      restaurantPermissionQuery.hasPermission,
  );
  const isDraftMutationPending =
    createDraftMutation.isPending ||
    updateDraftMutation.isPending ||
    confirmSalesOrderMutation.isPending;
  const kitchenTickets = draftOrder?.kitchenTickets || [];
  // KDS Phase 1: a Served ticket is past Ready -- it counts as ready for closing the order.
  const readyKitchenTicketCount = kitchenTickets.filter(
    (ticket) => ticket.status === "Ready" || ticket.status === "Served",
  ).length;
  const kitchenReady =
    kitchenTickets.length === 0 || readyKitchenTicketCount === kitchenTickets.length;
  // Accepted (seen, not started) cancels like New, so it does not count as started.
  const preparationStarted = kitchenTickets.some((ticket) =>
    ["Preparing", "Ready", "Served"].includes(ticket.status),
  );
  const hasCancelledKitchenTicket = kitchenTickets.some(
    (ticket) => ticket.status === "Cancelled",
  );
  const selectedRestaurantTable = useMemo(
    () =>
      seatingQuery.data
        ?.flatMap((floor) =>
          floor.tables.map((table) => ({
            ...table,
            floorName: floor.name,
          })),
        )
        .find((table) => table.restaurantTableId === effectiveRestaurantTableId) ||
      null,
    [effectiveRestaurantTableId, seatingQuery.data],
  );
  const canConfirmOrder =
    Boolean(draftOrder) &&
    draftOrder?.status === "Draft" &&
    draftLines.length > 0 &&
    !isDraftMutationPending &&
    !confirmPermissionQuery.isLoading &&
    confirmPermissionQuery.hasPermission &&
    (orderType !== "DineIn" || Boolean(effectiveRestaurantTableId));
  const catalogItems = useMemo(
    () => sellableCatalogQuery.data?.items ?? [],
    [sellableCatalogQuery.data],
  );
  const catalogCurrencyCode = sellableCatalogQuery.data?.currencyCode || "SAR";
  const catalogCategories = useMemo(() => {
    const seen = new Map();

    catalogItems.forEach((item) => {
      const id = item.categoryId || UNCATEGORIZED_CATEGORY_ID;
      if (!seen.has(id)) {
        seen.set(id, item.categoryName || "غير مصنف");
      }
    });

    // No "All" category: the first category is selected until the cashier picks another.
    return Array.from(seen, ([id, label]) => ({ id, label, icon: getCategoryIcon(label) }));
  }, [catalogItems]);
  const activeCategory = catalogCategories.some((item) => item.id === category)
    ? category
    : catalogCategories[0]?.id ?? null;
  const catalogPageKey = `${activeCategory}\u0000${query}`;
  const catalogProducts = useMemo(() => {
    const grouped = new Map();

    catalogItems.forEach((item) => {
      const existing = grouped.get(item.productId);
      const variant = {
        ...item,
        id: item.productVariantId,
        name:
          item.variantName && item.variantName !== item.productName
            ? `${item.productName} - ${item.variantName}`
            : item.productName,
        price: Number(item.unitPrice),
        sku: item.sku,
        art: item.productName.trim().slice(0, 1) || "#",
        stock: Number.MAX_SAFE_INTEGER,
        currencyCode: catalogCurrencyCode,
      };

      if (existing) {
        existing.variants.push(variant);
        existing.startingPrice = Math.min(existing.startingPrice, variant.price);
        return;
      }

      grouped.set(item.productId, {
        productId: item.productId,
        productName: item.productName,
        productDescription: item.productDescription,
        imageUrl: item.productImageUrl || null,
        categoryId: item.categoryId || UNCATEGORIZED_CATEGORY_ID,
        categoryName: item.categoryName || "غير مصنف",
        startingPrice: variant.price,
        variants: [variant],
      });
    });

    return Array.from(grouped.values());
  }, [catalogCurrencyCode, catalogItems]);

  const filteredProducts = useMemo(
    () =>
      catalogProducts.filter(
        (product) =>
          // Searching (name, SKU, barcode scan) looks through every category, not just the open one.
          (query.trim() !== "" || product.categoryId === activeCategory) &&
          `${product.productName} ${product.productDescription || ""} ${product.variants
            .map((variant) => `${variant.variantName} ${variant.sku || ""}`)
            .join(" ")}`
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [catalogProducts, activeCategory, query],
  );
  const catalogPageCount = catalogPageSize ? Math.max(1, Math.ceil(filteredProducts.length / catalogPageSize)) : 1;
  const catalogPage = Math.min(
    catalogPageState.key === catalogPageKey ? catalogPageState.page : 0,
    catalogPageCount - 1,
  );
  const setCatalogPage = (page) => setCatalogPageState({ key: catalogPageKey, page });
  const subtotal = draftOrder?.subtotalAmount ?? 0;
  const discountValue = draftOrder?.discountAmount ?? 0;
  const vat = draftOrder?.taxAmount ?? 0;
  const total = draftOrder?.payableAmount ?? 0;
  const paymentMethods = paymentMethodsQuery.data ?? [];
  const selectedPaymentMethod =
    paymentMethods.find(
      (method) => method.paymentMethodId === selectedPaymentMethodId,
    ) ||
    paymentMethods[0] ||
    null;
  // draftOrder (GET .../sales-orders/{id}) is the single authoritative
  // source for every payment aggregate — it already carries remainingAmount/
  // netPaidAmount/refundedAmount/isFullyPaid/payments and is kept fresh on
  // every draft mutation via setQueryData. A separate GET .../payments call
  // used to be read here too, but it only fetched once (the moment a draft
  // first existed) and was never refetched as the basket changed, so it went
  // stale the instant a second item was added — that shadowed-by-`??`
  // staleness was the root cause of "Exact Amount" using an old total.
  const settlementCurrencyCode = draftOrder?.currencyCode || catalogCurrencyCode;
  const settlementMinorUnitDigits = draftOrder?.currencyMinorUnitDigits || 2;
  const remainingAmount = draftOrder?.remainingAmount ?? total;
  const netPaidAmount = draftOrder?.netPaidAmount ?? 0;
  const isFullyPaid = Boolean(draftOrder?.isFullyPaid);
  const paymentAmount = parseMoneyInput(
    paymentAmountInput,
    settlementMinorUnitDigits,
  );
  // Cash is the only method allowed to exceed the remaining balance on
  // screen — the excess is tendered/change, a display-only concept the
  // backend has no notion of. Card/manual methods keep the exact original
  // hard block: they may never be submitted above what's owed.
  const isCashSelected = selectedPaymentMethod?.kind === "Cash";
  const changeDueAmount =
    isCashSelected && paymentAmount.amount !== null && paymentAmount.amount > remainingAmount
      ? paymentAmount.amount - remainingAmount
      : 0;
  const amountToRecord =
    paymentAmount.amount !== null ? Math.min(paymentAmount.amount, remainingAmount) : null;
  // The Payment step can now be entered while the order is still Draft (see
  // goToPayment) — Confirm happens just-in-time inside receiveCurrentPayment
  // itself, so this can't require isConfirmedOrder outright or the Receive
  // action would be permanently disabled for that path. `canConfirmOrder`
  // already carries every readiness check Confirm itself needs (has lines,
  // not mid-edit, Confirm permission, DineIn table satisfied).
  const canReceivePayment =
    (isConfirmedOrder || (draftOrder?.status === "Draft" && canConfirmOrder)) &&
    !isFullyPaid &&
    remainingAmount > 0 &&
    Boolean(selectedPaymentMethod) &&
    paymentsReceivePermissionQuery.hasPermission &&
    !paymentMethodsQuery.isLoading &&
    !receivePaymentMutation.isPending &&
    !confirmSalesOrderMutation.isPending &&
    !paymentAmount.error &&
    paymentAmount.amount !== null &&
    (isCashSelected || paymentAmount.amount <= remainingAmount);
  const shouldShowPaymentPanel = isConfirmedOrder || isClosedOrder || isCancelledOrder;
  // Refund Approval Integration: gating on Payments.Refund alone would hard-disable Refund for a
  // Cashier who is meant to be able to REQUEST one (the backend decides direct-execute / approval-
  // required / denied). Payments.View is the baseline "may look at this order's payments at all"
  // capability; the backend response is what's authoritative from here, not this frontend check.
  // Refunds are allowed on Closed orders too (owner decision, all order types); the backend decides the rest.
  const canRefundPayments = (isConfirmedOrder || isClosedOrder) && paymentsViewPermissionQuery.hasPermission;
  const closeBlockers = [];

  if (!isConfirmedOrder) {
    closeBlockers.push("Order must be Confirmed.");
  }

  if (!isFullyPaid) {
    closeBlockers.push(
      `Payment remaining ${formatMoney(
        remainingAmount,
        settlementCurrencyCode,
        settlementMinorUnitDigits,
      )}`,
    );
  }

  if (!kitchenReady) {
    closeBlockers.push(
      `Kitchen ready ${readyKitchenTicketCount}/${kitchenTickets.length}`,
    );
  }

  if (!closePermissionQuery.hasPermission) {
    closeBlockers.push("SalesOrders.Close permission is required.");
  }

  const canCloseOrder =
    isConfirmedOrder &&
    isFullyPaid &&
    kitchenReady &&
    closePermissionQuery.hasPermission &&
    !closeSalesOrderMutation.isPending;
  const canRequestCancel =
    Boolean(draftOrder) &&
    !isClosedOrder &&
    !isCancelledOrder &&
    (draftOrder.status === "Draft" || (isConfirmedOrder && !preparationStarted)) &&
    netPaidAmount === 0 &&
    cancelPermissionQuery.hasPermission &&
    !cancelSalesOrderMutation.isPending;
  // Bug 5: "إلغاء بعد ما المطبخ بدأ" replaces the prepared void: paid or not (the money goes back in the same step), on a manager's PIN.
  // A CLOSED order with an invoice takes it too (opened from the Closed filter): credit note + refund, it stays closed.
  const isClosedInvoicedOrder = isClosedOrder && Boolean(loadedOrder?.invoice);
  // An invoiced order: what is left of each item to cancel (its invoice line less what was refunded or is held by a refund awaiting approval).
  // Nothing left = no "إلغاء بعد ما المطبخ بدأ"; some left = the dialog lists only that.
  const invoicedRemainingQuery = useQuery({
    queryKey: ["lineRefund", "refundable", currentCompanyId, currentBranchId, draftSalesOrderId],
    queryFn: () => getRefundableLines(currentCompanyId, currentBranchId, draftSalesOrderId),
    enabled: Boolean(currentCompanyId && currentBranchId && draftSalesOrderId && loadedOrder?.invoice && preparationStarted),
    retry: false,
  });
  const invoicedRemaining = useMemo(() => {
    const lines = invoicedRemainingQuery.data?.hasInvoice ? invoicedRemainingQuery.data.lines ?? [] : [];
    if (!loadedOrder?.invoice || !lines.some((line) => line.salesOrderLineId)) return null;
    return new Map(lines.filter((line) => line.salesOrderLineId).map((line) => [line.salesOrderLineId, Number(line.remainingQuantity) || 0]));
  }, [loadedOrder, invoicedRemainingQuery.data]);
  const nothingLeftToCancel = Boolean(invoicedRemaining) && ![...invoicedRemaining.values()].some((quantity) => quantity > 0);
  const canCancelClosedOrder = isClosedInvoicedOrder && preparationStarted && !nothingLeftToCancel;
  const canRequestCancelAfterKitchen =
    (isConfirmedOrder || isClosedInvoicedOrder) && preparationStarted && !nothingLeftToCancel && editDraftPermissionQuery.hasPermission && !cancelAfterKitchenMutation.isPending;
  const lifecycleBlocker = preparationStarted
    ? ""
    : netPaidAmount > 0
      ? "Refund the payment before cancelling this order."
      : hasCancelledKitchenTicket
        ? "Order kitchen state changed. Refresh before lifecycle action."
        : "";
  const shiftCurrencyCode = openShiftQuery.data?.currencyCode || catalogCurrencyCode;
  const shiftMinorUnitDigits =
    openShiftQuery.data?.currencyMinorUnitDigits ||
    draftOrder?.currencyMinorUnitDigits ||
    2;
  const expectedCashAmount = openShiftQuery.data?.expectedCashAmount ?? 0;
  const cashMovements = openShiftQuery.data?.cashMovements || [];
  const recentCashMovements = [...cashMovements]
    .sort((a, b) => new Date(b.createdAtUtc) - new Date(a.createdAtUtc))
    .slice(0, 6);
  const cashMovementAmount = parseMoneyInput(
    cashMovementDraft.amount,
    shiftMinorUnitDigits,
  );
  const countedCash = parseNonNegativeMoneyInput(
    countedCashInput,
    shiftMinorUnitDigits,
  );
  const variancePreview =
    countedCash.amount === null ? 0 : countedCash.amount - expectedCashAmount;
  const canCloseShift =
    hasOpenShift &&
    closeShiftPermissionQuery.hasPermission &&
    !closeShiftMutation.isPending &&
    !countedCash.error &&
    countedCash.amount !== null &&
    closingNoteInput.trim().length <= 500;
  const canSubmitCashMovement =
    hasOpenShift &&
    cashDrawerPermissionQuery.hasPermission &&
    !cashMovementMutation.isPending &&
    !cashMovementAmount.error &&
    cashMovementAmount.amount !== null &&
    cashMovementDraft.reason.trim().length > 0;
  // Billing regimes: Confirm re-prices a Draft priced under another VAT regime, so the cashier must see the new total before
  // taking any money. Not a success tone: it stays up until the cashier closes it.
  const notifyTaxRegimeRepricing = (repricing) =>
    notify(
      t("pos.taxRegimeRepriced", {
        previous: formatMoney(repricing.previousPayableAmount, settlementCurrencyCode, settlementMinorUnitDigits),
        current: formatMoney(repricing.payableAmount, settlementCurrencyCode, settlementMinorUnitDigits),
      }),
      "warning",
    );
  const notify = (message, tone = "error") => {
    setToast({ message, tone });
    // Only success confirmations auto-dismiss -- they are nice-to-know, not critical-to-read. Every
    // other tone (error, the default) stays up until the cashier explicitly closes it, so a real
    // problem can never vanish before it is read. The functional update guards against a slower
    // stale timeout clearing a *newer* toast that has since replaced this one.
    if (tone === "success") {
      window.setTimeout(
        () => setToast((current) => (current?.message === message ? null : current)),
        3500,
      );
    }
  };

  // ByWeight lines must always re-serialize their modifiers as `modifierSelections` (option +
  // independent quantity), never `modifierOptionIds` -- the latter would silently collapse a
  // genuine "2 sauces" selection back down to a flat, quantity-less presence the moment ANY other
  // line in the cart is edited (this endpoint fully replaces the whole line array on every
  // request, so every line gets re-sent on every edit, not just the one actually changed).
  //
  // Scale Label Barcodes Phase 1: for the same reason, every ByWeight line re-sends its own
  // weightSource (and a ScaleLabel line its raw scaleLabelBarcode) on every update -- the backend
  // re-verifies a label each time. A line with no recorded source (created before this existed)
  // sends none and so stays null/unknown; nothing is ever guessed for it.
  // The request builders live in features/sales-orders/utils/draftRequest (unit-tested): an update
  // replaces the whole draft, so every line field and the kitchen notes are always re-sent.
  const mapDraftLinesToRequest = (lines = draftLines) => mapLinesToDraftRequest(lines);
  const getDraftDiscountInput = () => draftDiscountInput(draftOrder);
  // KDS Phase 1: the order's kitchen note. Once a draft exists the saved note is the truth (it is
  // re-sent with every update); before that it is held here and sent with the create.
  const effectiveKitchenNote = draftOrder ? draftOrder.kitchenNote || "" : kitchenNote;
  const buildDraftPayload = (
    lines,
    discount = getDraftDiscountInput(),
    fulfillmentType = effectiveOrderType,
    restaurantTableId = effectiveRestaurantTableId,
    customerId = effectiveCustomer?.customerId ?? null,
    note = effectiveKitchenNote,
  ) =>
    buildDraftRequest({ lines, discount, fulfillmentType, restaurantTableId, customerId, kitchenNote: note });
  // The create-draft response only echoes back `customerId` (no name/phone -- see
  // CreateDraftSalesOrderResponse), so a customer chosen before the draft existed is patched
  // into the freshly-cached draft here rather than waiting for a follow-up GET to show it.
  const finalizeCreatedDraft = (created) => {
    setDraftSession({ scope: draftScope, salesOrderId: created.salesOrderId });
    if (pendingCustomer) {
      queryClient.setQueryData(
        draftSalesOrderQueryKeys.details(currentCompanyId, currentBranchId, created.salesOrderId),
        (old) => (old ? { ...old, customerId: pendingCustomer.customerId, customer: pendingCustomer } : old),
      );
      setPendingCustomer(null);
    }
  };
  // Selecting/clearing a customer always writes through to the real SalesOrder (Phase 5/6/7 of
  // the POS Customer Data task) -- never local-only state. Before a draft exists there is nothing
  // to persist to yet, so the choice is remembered in `pendingCustomer` and sent the moment the
  // first item creates the draft (see buildDraftPayload's customerId default).
  const assignCustomerToOrder = async (nextCustomer) => {
    if (!draftOrder) {
      setPendingCustomer(nextCustomer);
      return;
    }

    if (!canEditDraftContext) {
      notify("Only a draft order's customer can be changed.");
      return;
    }

    await updateDraftMutation.mutateAsync(
      buildDraftUpdateRequest(draftOrder, { customerId: nextCustomer?.customerId ?? null }),
    );

    queryClient.setQueryData(
      draftSalesOrderQueryKeys.details(currentCompanyId, currentBranchId, draftOrder.salesOrderId),
      (old) =>
        old ? { ...old, customerId: nextCustomer?.customerId ?? null, customer: nextCustomer ?? null } : old,
    );
  };
  const handleDraftError = (error, lines) => {
    if (error?.code === "SalesOrder.DraftVersionConflict") {
      draftDetailsQuery.refetch();
      notify("Sales order changed. Cart was refreshed.");
      return;
    }

    if (error?.code === "Tax.CompanySettingsNotConfigured") {
      taxSettingsQuery.refetch();
      notify("Tax settings must be configured before selling. Complete tax setup.");
      return;
    }

    if (error?.code === "Tax.ProductTaxCategoryNotConfigured") {
      const names = Array.from(
        new Set(
          (lines || [])
            .map(
              (line) =>
                catalogItems.find((item) => item.productVariantId === line.productVariantId)
                  ?.productName,
            )
            .filter(Boolean),
        ),
      );
      setTaxCategoryBanner(names.length ? names : ["This product"]);
      notify("This product needs a tax category before it can be sold.");
      return;
    }

    // Scale Label Barcodes Phase 1 -- e.g. SalesOrder.ScaleLabelNotEnabled (the company turned scale
    // labels off while this draft still holds label lines): the message tells the cashier to remove
    // those lines. Error toasts stay until dismissed (see notify).
    // Inventory Phase 0: a company that blocks negative stock -- a clear, translated message.
    const inventoryMessage = inventoryErrorMessage(error?.code, t);
    if (inventoryMessage) {
      notify(inventoryMessage);
      return;
    }

    const scaleLabelMessage = scaleLabelErrorMessage(error?.code, t);
    if (scaleLabelMessage) {
      notify(scaleLabelMessage);
      return;
    }

    notify(error?.message || "Unable to update draft order.");
  };
  const replaceDraftLines = async (lines, discount = getDraftDiscountInput()) => {
    if (!canEditDraft || !currentCompanyId || !currentBranchId || !lines.length) {
      return;
    }

    if (orderType === "DineIn" && !effectiveRestaurantTableId) {
      notify("Select a table before adding dine-in items.");
      return;
    }

    try {
      if (!draftOrder) {
        const created = await createDraftMutation.mutateAsync(
          buildDraftPayload(lines, discount),
        );
        finalizeCreatedDraft(created);
        return;
      }

      await updateDraftMutation.mutateAsync({
        ...buildDraftPayload(lines, discount),
        expectedDraftVersion: draftOrder.draftVersion,
      });
    } catch (error) {
      handleDraftError(error, lines);
    }
  };
  const commitDraftLines = async (requestLines, baseDraft) => {
    if (!currentCompanyId || !currentBranchId) return null;

    if (orderType === "DineIn" && !effectiveRestaurantTableId) {
      notify("Select a table before adding dine-in items.");
      return null;
    }

    // A discount can never apply to a $0 order — the backend correctly
    // rejects that (`SalesOrder.DiscountNotApplicable`). Committing to zero
    // lines is now a normal, allowed state (see useDraftLineEditor), so
    // drop any carried-forward discount for that specific case rather than
    // let a stale discount block the empty-basket commit itself.
    const payload = buildDraftPayload(
      requestLines,
      requestLines.length ? getDraftDiscountInput() : null,
    );

    if (!baseDraft) {
      const created = await createDraftMutation.mutateAsync(payload);
      finalizeCreatedDraft(created);
      return created;
    }

    return await updateDraftMutation.mutateAsync({
      ...payload,
      expectedDraftVersion: baseDraft.draftVersion,
    });
  };
  const refetchDraftForLineEditor = async () => {
    const result = await draftDetailsQuery.refetch();
    return toEditableOrder(result.data ?? null);
  };
  const lineEditor = useDraftLineEditor({
    draftOrder,
    canEditDraft,
    mapDraftLinesToRequest,
    commitDraftLines,
    refetchDraft: refetchDraftForLineEditor,
    onCommitError: handleDraftError,
  });
  const displayDraftLines = lineEditor.getDisplayLines();

  // ---------------------------------------------------------------- Open check: send, void, pre-bill
  const openCheckScope = { companyId: currentCompanyId, branchId: currentBranchId, salesOrderId: draftSalesOrderId };
  const sendRoundMutation = useSendSalesOrderRound(openCheckScope);
  const voidLineMutation = useVoidSalesOrderLine(openCheckScope);
  const printBillMutation = usePrintGuestCheck(openCheckScope);
  const [voidTarget, setVoidTarget] = useState(null);
  const [voidError, setVoidError] = useState("");
  // "pay" | "bill": the new items must be sent first -- the cashier confirms, then the request carries sendPendingLines.
  const [sendFirstFor, setSendFirstFor] = useState(null);
  // Open check (owner decision): every item voided -> ask "إلغاء الحساب وتحرير الترابيزة؟".
  const [allVoidedPrompt, setAllVoidedPrompt] = useState(false);
  const [sendPendingOnPay, setSendPendingOnPay] = useState(false);
  const voidReasonsQuery = usePosVoidReasons(currentCompanyId, currentBranchId, Boolean(voidTarget));
  const voidApproversQuery = useVoidApprovers(currentCompanyId, currentBranchId, Boolean(voidTarget));
  const openCheckPendingCount = isOpenCheck ? draftLines.length : 0;
  const canSendRound =
    isOpenCheck && openCheckPendingCount > 0 && editDraftPermissionQuery.hasPermission && !isDraftMutationPending && !sendRoundMutation.isPending;
  const canVoidSentLines = isOpenCheck && editDraftPermissionQuery.hasPermission && !voidLineMutation.isPending;
  const canPrintBill = isOpenCheck && salesOrdersViewPermissionQuery.hasPermission;

  const sendOpenCheckRound = async () => {
    if (!canSendRound) return;
    if (lineEditor.hasPendingEdits()) {
      notify(t("pos.openCheck.finishEditing"));
      return;
    }
    try {
      const sent = await sendRoundMutation.mutateAsync();
      invalidateRestaurantSeating(currentCompanyId, currentBranchId);
      notify(t("pos.openCheck.sentDone", { number: sent?.lastRoundNumber ?? "" }), "success");
    } catch (error) {
      notify(openCheckErrorText(error, t));
    }
  };

  const submitVoid = async (values) => {
    if (!voidTarget || !loadedOrder) return;
    setVoidError("");
    try {
      const result = await voidLineMutation.mutateAsync({
        salesOrderLineId: voidTarget.salesOrderLineId,
        payload: { ...values, expectedDraftVersion: loadedOrder.draftVersion, posTerminalId: currentPosTerminalId || null },
      });
      setVoidTarget(null);
      invalidateRestaurantSeating(currentCompanyId, currentBranchId);
      if (result.kitchenSlipWarning) {
        // Never silent (owner decision): the void went through, but the kitchen did not get the slip.
        notify(`${t("pos.openCheck.slipNotPrinted")}${result.kitchenSlipNotPrintedStations?.length ? ` (${result.kitchenSlipNotPrintedStations.join("، ")})` : ""}`);
      } else if (!result.allLinesVoided) {
        notify(t("pos.openCheck.voidDone"), "success");
      }
      if (result.allLinesVoided) {
        if (cancelPermissionQuery.hasPermission) setAllVoidedPrompt(true);
        else notify(t("pos.openCheck.allVoidedNoPermission"));
      }
    } catch (error) {
      if (error?.code === "SalesOrder.DraftVersionConflict") draftDetailsQuery.refetch();
      setVoidError(openCheckErrorText(error, t));
    }
  };

  // Bug 5: "إلغاء بعد ما المطبخ بدأ" -- every item still on the order (sent ones on an open check), all ticked by default.
  const [cancelAfterKitchenOpen, setCancelAfterKitchenOpen] = useState(false);
  const [cancelAfterKitchenError, setCancelAfterKitchenError] = useState("");
  const [cancelSelection, setCancelSelection] = useState(null);
  const cancelableLines = useMemo(
    () =>
      (loadedOrder?.lines ?? [])
        .filter((line) => Number(line.quantity) > 0 && (!isOpenCheck || line.roundNumber != null))
        // An invoiced order: only what was not refunded yet, at most what is left of it.
        .map((line) => (invoicedRemaining ? { ...line, quantity: Math.min(Number(line.quantity), invoicedRemaining.get(line.salesOrderLineId) ?? 0) } : line))
        .filter((line) => Number(line.quantity) > 0)
        .slice()
        .sort((a, b) => a.lineNumber - b.lineNumber),
    [loadedOrder, isOpenCheck, invoicedRemaining],
  );
  const cancelPreviewEnabled = cancelAfterKitchenOpen && !(Array.isArray(cancelSelection) && cancelSelection.length === 0);
  const cancelPreviewQuery = useCancelAfterKitchenPreview(openCheckScope, loadedOrder?.draftVersion, cancelSelection, cancelPreviewEnabled);
  const cancelReasonsQuery = usePosVoidReasons(currentCompanyId, currentBranchId, cancelAfterKitchenOpen);
  // Owner decision 2026-12-27: an item refund takes the same void reasons (the reason decides the stock).
  const refundReasonsQuery = usePosVoidReasons(currentCompanyId, currentBranchId, modal === "lineRefund");
  const cancelApproversQuery = useVoidApprovers(currentCompanyId, currentBranchId, cancelAfterKitchenOpen);

  const submitCancelAfterKitchen = async (values) => {
    if (!loadedOrder) return;
    setCancelAfterKitchenError("");
    try {
      const result = await cancelAfterKitchenMutation.mutateAsync({
        ...values,
        expectedDraftVersion: loadedOrder.draftVersion,
        posTerminalId: currentPosTerminalId || null,
        posShiftId: openShiftId,
      });
      setCancelAfterKitchenOpen(false);
      setCancelSelection(null);
      invalidateRestaurantSeating(currentCompanyId, currentBranchId);
      refreshPaymentState();
      const money = formatMoney(result.refundedAmount, settlementCurrencyCode, settlementMinorUnitDigits);
      const parts = [
        result.orderCancelled ? t("pos.cak.doneCancelled") : result.orderClosed ? t("pos.cak.doneClosed") : t("pos.cak.done"),
        result.refundedAmount > 0 ? t("pos.cak.doneRefund", { amount: money }) : "",
        result.creditNoteNumber ? t("pos.cak.doneCreditNote", { number: result.creditNoteNumber }) : "",
      ].filter(Boolean);
      notify(parts.join(" · "), "success");
      if (result.kitchenSlipWarning) {
        // Never silent (owner decision): the cancel went through, but the kitchen did not get the slip.
        notify(`${t("pos.openCheck.slipNotPrinted")}${result.kitchenSlipNotPrintedStations?.length ? ` (${result.kitchenSlipNotPrintedStations.join("، ")})` : ""}`);
      }
    } catch (error) {
      if (error?.code === "SalesOrder.DraftVersionConflict") draftDetailsQuery.refetch();
      setCancelAfterKitchenError(openCheckErrorText(error, t));
    }
  };

  const printOpenCheckBill = async (sendPendingLines = false) => {
    if (!canPrintBill) return;
    if (lineEditor.hasPendingEdits()) {
      notify(t("pos.openCheck.finishEditing"));
      return;
    }
    if (openCheckPendingCount > 0 && !sendPendingLines) {
      setSendFirstFor("bill");
      return;
    }
    try {
      await printBillMutation.mutateAsync({ sendPendingLines });
      if (sendPendingLines) invalidateRestaurantSeating(currentCompanyId, currentBranchId);
      notify(t("pos.openCheck.billPrinting"), "success");
    } catch (error) {
      notify(openCheckErrorText(error, t));
    }
  };

  // "Pay" on an open check with new items: ask first, then the payment sends them (one transaction on the server).
  const openPaymentStep = () => {
    if (isOpenCheck && openCheckPendingCount > 0) {
      if (lineEditor.hasPendingEdits()) {
        notify(t("pos.openCheck.finishEditing"));
        return;
      }
      setSendFirstFor("pay");
      return;
    }
    setSendPendingOnPay(false);
    setPhase("payment");
  };

  const cancelFullyVoidedCheck = async () => {
    try {
      await cancelSalesOrderMutation.mutateAsync({ reason: t("pos.openCheck.allVoidedCancelReason"), releaseTable: true });
      setAllVoidedPrompt(false);
      notify(t("pos.openCheck.allVoidedCancelled"), "success");
      await draftDetailsQuery.refetch();
      invalidateRestaurantSeating(currentCompanyId, currentBranchId);
    } catch (error) {
      setAllVoidedPrompt(false);
      notify(openCheckErrorText(error, t));
    }
  };

  const confirmSendFirst = () => {
    const action = sendFirstFor;
    setSendFirstFor(null);
    if (action === "pay") {
      setSendPendingOnPay(true);
      setPhase("payment");
    } else if (action === "bill") {
      printOpenCheckBill(true);
    }
  };
  // Selected-line is pure UI state for keyboard cart navigation — never the
  // backend order state. Rather than reconciling stale ids via an effect,
  // it's derived fresh every render: if the line it points at is gone
  // (removed, order changed, new order started), it simply reads as
  // unselected until the cashier picks a line again.
  const effectiveSelectedLineId = displayDraftLines.some(
    (line) => line.salesOrderLineId === selectedLineId,
  )
    ? selectedLineId
    : null;
  const updateDraftContext = async (nextOrderType, nextRestaurantTableId) => {
    if (!draftOrder || !draftLines.length || !canEditDraftContext) return;

    if (nextOrderType === "DineIn" && !nextRestaurantTableId) {
      notify("Select a table to switch this draft to dine-in.");
      return;
    }

    try {
      await updateDraftMutation.mutateAsync(
        buildDraftUpdateRequest(draftOrder, {
          fulfillmentType: nextOrderType,
          restaurantTableId: nextOrderType === "DineIn" ? nextRestaurantTableId : null,
        }),
      );
    } catch (error) {
      handleDraftError(error);
    }
  };
  // KDS Phase 1: the kitchen note is saved on the order. Before the first item it waits locally and
  // goes out with the create; on an existing draft it is saved right away (the update re-sends
  // everything else unchanged).
  const handleKitchenNoteChange = async (nextNote) => {
    if (!draftOrder) {
      setKitchenNote(nextNote);
      return;
    }

    if (!canEditDraft) {
      notify(t("pos.kitchenNote.locked"));
      return;
    }

    try {
      await updateDraftMutation.mutateAsync(buildDraftUpdateRequest(draftOrder, { kitchenNote: nextNote }));
    } catch (error) {
      handleDraftError(error);
    }
  };
  const handleOrderTypeChange = (nextOrderType) => {
    if (!canEditDraftContext || nextOrderType === orderType) return;
    if (!orderTypes.includes(nextOrderType)) return;   // e.g. the dine-in shortcut with RESTAURANT off

    setOrderType(nextOrderType);

    if (nextOrderType !== "DineIn") {
      setSelectedRestaurantTableId(null);
      updateDraftContext(nextOrderType, null);
      return;
    }

    updateDraftContext(nextOrderType, selectedRestaurantTableId);
  };
  // One tap on a table does what it needs (dev bug 2026-12-25: it did nothing on an occupied table, or with a sent check on screen).
  // mode "transfer" = moving the draft on screen to another FREE table (OrderHeader's transfer picker): never opens anything.
  const handleTableSelect = async (table, mode = "pick") => {
    const action = tableTapAction({ table, mode, canEditDraftContext });
    if (action === "ignore") return;

    if (action === "openCheck") {
      await openTableCheck(table);
      return;
    }

    if (action === "startNew") startNewOrder();
    setOrderType("DineIn");
    setSelectedRestaurantTableId(table.restaurantTableId);
    if (action === "assign") updateDraftContext("DineIn", table.restaurantTableId);
  };
  const [retrieveTableId, setRetrieveTableId] = useState(null);
  const openTableCheck = async (table) => {
    if (!salesOrdersViewPermissionQuery.hasPermission) {
      notify(t("pos.table.openNeedsView"));
      return;
    }
    try {
      const { items = [] } = await getRetrievableSalesOrders(currentCompanyId, currentBranchId, {
        restaurantTableId: table.restaurantTableId,
        fulfillmentType: "DineIn",
        pageSize: 20,
      });
      const choice = tableCheckChoice(items, table.restaurantTableId, draftSalesOrderId);
      if (choice.kind === "current") return;
      if (choice.kind === "open") {
        await retrieveOrder(choice.salesOrderId, { quiet: true });
        return;
      }
      if (choice.kind === "pick") {
        setRetrieveTableId(table.restaurantTableId);
        setModal("retrieve");
        return;
      }
      invalidateRestaurantSeating(currentCompanyId, currentBranchId);
      notify(t("pos.table.noOpenCheck", { table: table.code }));
    } catch (error) {
      notify(error?.message || t("pos.table.openFailed"));
    }
  };
  // Cart "merge tables": pulls the open DineIn order(s) of another (occupied) table INTO the current
  // order, via the backend merge endpoint -- one server-side transaction per source order, nothing
  // is stitched together client-side. Gated by the pos.tableMerge feature flag until that endpoint ships.
  const MERGE_ERROR_MESSAGE_KEYS = {
    "SalesOrder.InvalidStatusForMerge": "pos.merge.error.invalidStatus",
    "SalesOrder.MergeSourceHasPayments": "pos.merge.error.sourceHasPayments",
    "SalesOrder.MergeSourceHasDiscount": "pos.merge.error.sourceHasDiscount",
    "SalesOrder.MergeSameTable": "pos.merge.error.sameTable",
    "SalesOrder.VersionConflict": "pos.merge.error.conflict",
  };
  const canMergeTables =
    tableMergeEnabled &&
    Boolean(draftSalesOrderId) &&
    orderType === "DineIn" &&
    Boolean(effectiveRestaurantTableId) &&
    !isClosedOrder &&
    !isCancelledOrder &&
    !mergeSalesOrdersMutation.isPending;
  const mergeWithTable = async (sourceTable) => {
    if (!canMergeTables || !sourceTable || sourceTable.restaurantTableId === effectiveRestaurantTableId) return;

    if (lineEditor.hasPendingEdits()) {
      notify(t("pos.merge.pendingEdits"));
      return;
    }

    try {
      const { items = [] } = await getRetrievableSalesOrders(currentCompanyId, currentBranchId, {
        restaurantTableId: sourceTable.restaurantTableId,
        fulfillmentType: "DineIn",
        pageSize: 20,
      });
      const sourceOrders = items.filter(
        (order) => order.salesOrderId !== draftSalesOrderId && order.restaurantTableId === sourceTable.restaurantTableId,
      );
      if (!sourceOrders.length) {
        notify(t("pos.merge.noSourceOrder", { table: sourceTable.code }));
        return;
      }

      for (const sourceOrder of sourceOrders) {
        await mergeSalesOrdersMutation.mutateAsync({
          sourceSalesOrderId: sourceOrder.salesOrderId,
          expectedTargetVersion: draftOrder?.draftVersion,
          expectedSourceVersion: sourceOrder.draftVersion,
        });
      }

      await draftDetailsQuery.refetch();
      invalidateRestaurantSeating(currentCompanyId, currentBranchId);
      notify(t("pos.merge.success", { table: sourceTable.code }), "success");
    } catch (error) {
      draftDetailsQuery.refetch();
      invalidateRestaurantSeating(currentCompanyId, currentBranchId);
      if (error?.status === 404 || error?.status === 405) {
        notify(t("pos.merge.notAvailable"));
        return;
      }
      const key = MERGE_ERROR_MESSAGE_KEYS[error?.code];
      notify(key ? t(key) : error?.message || t("pos.merge.failed"));
    }
  };
  const confirmCurrentOrder = async ({ quiet = false } = {}) => {
    if (!draftSalesOrderId || !draftOrder || !draftLines.length) return;

    if (lineEditor.hasPendingEdits()) {
      notify("Finish updating the cart before confirming.");
      return;
    }

    if (!confirmPermissionQuery.hasPermission) {
      notify("SalesOrders.Confirm permission is required.");
      return;
    }

    if (orderType === "DineIn" && !effectiveRestaurantTableId) {
      notify("Select a table before confirming dine-in order.");
      return;
    }

    try {
      const confirmed = await confirmSalesOrderMutation.mutateAsync();
      setSelectedVariantProduct(null);
      setSelectedModifierVariant(null);
      setModifierSelections({});
      await draftDetailsQuery.refetch();
      invalidateRestaurantSeating(currentCompanyId, currentBranchId);
      if (confirmed?.taxRegimeRepricing) {
        notifyTaxRegimeRepricing(confirmed.taxRegimeRepricing);
      } else if (!quiet) {
        notify("Sales order confirmed.", "success");
      }
      return true;
    } catch (error) {
      if (
        error?.code === "SalesOrder.DraftVersionConflict" ||
        error?.code === "SalesOrder.NotReadyForConfirmation"
      ) {
        draftDetailsQuery.refetch();
        notify("Order changed. Review the latest server state before confirming.");
        return;
      }

      handleDraftError(error);
    }
  };
  // Draft + non-DineIn: the primary action moves straight to the Payment
  // step without confirming anything yet — a pure local phase change, no
  // request. Draft + DineIn keeps using confirmCurrentOrder directly instead
  // (see OrderPrimaryAction/getOrderPrimaryAction): that flow deliberately
  // confirms now and pays later ("Pay Later — continue service" is a real,
  // separate action), so it must not be folded into this deferred-confirm
  // path. Confirm itself happens just-in-time inside receiveCurrentPayment.
  const goToPayment = () => {
    if (!canConfirmOrder) return;

    if (lineEditor.hasPendingEdits()) {
      notify("Finish updating the cart before proceeding to payment.");
      return;
    }

    setPhase("payment");
  };
  const refreshPaymentState = () => {
    draftDetailsQuery.refetch();
    openShiftQuery.refetch();
  };
  const handlePaymentError = (error) => {
    const staleCodes = [
      "Payment.SalesOrderNotSettlementReady",
      "Payment.AlreadyFullyPaid",
      "Payment.AmountExceedsRemaining",
      "PaymentRefund.SalesOrderNotRefundable",
      "PaymentRefund.AlreadyFullyRefunded",
      "PaymentRefund.AmountExceedsRefundable",
      "SalesOrderPayment.NotAvailable",
      "PosShift.NotOpen",
      "PosShift.InsufficientExpectedCash",
      "SalesOrder.NotClosable",
      "SalesOrder.PaymentIncomplete",
      "SalesOrder.KitchenIncomplete",
      "SalesOrder.NotAvailable",
    ];

    if (staleCodes.includes(error?.code)) {
      refreshPaymentState();
    }

    // Phase 2a: a ZATCA branch that cannot sign yet refuses the payment before anything is recorded; the message lists what is missing.
    if (error?.code === "Compliance.BranchNotReady") {
      notify(`${t("pos.compliance.branchNotReady")} ${error.message || ""}`.trim());
      return;
    }

    // Billing regimes: the order's tax was fixed under a different regime than the company's current one -- it can never be invoiced.
    if (error?.code === "Invoice.TaxRegimeMismatch") {
      refreshPaymentState();
      notify(t("pos.taxRegimeMismatch"));
      return;
    }

    // The invoice of the now fully paid order was refused: nothing was recorded (dev bug 2026-12-25, ORD-107244 -- it used to be a bare 500).
    if (error?.code === "Invoice.CannotIssue") {
      refreshPaymentState();
      notify(t("pos.invoiceCannotIssue"));
      return;
    }

    notify(error?.message || "Payment request failed.");
  };
  const handleCloseError = (error) => {
    const staleCodes = [
      "SalesOrder.NotClosable",
      "SalesOrder.PaymentIncomplete",
      "SalesOrder.KitchenIncomplete",
      "SalesOrder.NotAvailable",
    ];

    if (staleCodes.includes(error?.code)) {
      refreshPaymentState();
      invalidateRestaurantSeating(currentCompanyId, currentBranchId);
    }

    notify(error?.message || "Unable to close sales order.");
  };
  const handleLifecycleError = (error) => {
    const staleCodes = [
      "SalesOrder.NotAvailable",
      "SalesOrder.NotCancellable",
      "SalesOrder.NotVoidable",
      "SalesOrder.RefundRequired",
      "SalesOrder.PreparationAlreadyStarted",
      "SalesOrder.PreparationNotStarted",
      "SalesOrder.CancellationStateInconsistent",
      "SalesOrder.VoidStateInconsistent",
      "SalesOrder.InvalidSettlementState",
    ];

    if (staleCodes.includes(error?.code)) {
      refreshPaymentState();
      invalidateRestaurantSeating(currentCompanyId, currentBranchId);
    }

    notify(error?.message || "Unable to update sales order lifecycle.");
  };
  const closeCurrentOrder = async () => {
    if (!draftSalesOrderId || !draftOrder) return;

    if (!closePermissionQuery.hasPermission) {
      notify("SalesOrders.Close permission is required.");
      return;
    }

    try {
      await closeSalesOrderMutation.mutateAsync();
      setModal(null);
      await draftDetailsQuery.refetch();
      await openShiftQuery.refetch();
      invalidateRestaurantSeating(currentCompanyId, currentBranchId);
      notify("Sales order closed.", "success");
    } catch (error) {
      handleCloseError(error);
    }
  };
  const openLifecycleModal = (action) => {
    if (action === "cancelAfterKitchen") {
      setCancelAfterKitchenError("");
      setCancelAfterKitchenOpen(true);
      return;
    }
    setLifecycleDraft({ action, reason: "" });
    setModal("cancelOrder");
  };
  const runLifecycleAction = async () => {
    if (!lifecycleDraft || !draftSalesOrderId) return;

    const reason = lifecycleDraft.reason.trim();
    if (!reason) {
      notify("Cancellation reason is required.");
      return;
    }

    try {
      await cancelSalesOrderMutation.mutateAsync({ reason });
      notify("Sales order cancelled.", "success");

      setLifecycleDraft(null);
      setModal(null);
      await draftDetailsQuery.refetch();
      invalidateRestaurantSeating(currentCompanyId, currentBranchId);
    } catch (error) {
      handleLifecycleError(error);
    }
  };
  const handleCashMovementError = (error) => {
    const staleCodes = [
      "PosShift.NotAvailable",
      "PosShift.NotOpen",
      "PosShift.InsufficientExpectedCash",
      "PosCashMovement.InvalidType",
      "PosCashMovement.InvalidAmount",
      "PosCashMovement.AmountPrecisionInvalid",
      "PosCashMovement.InvalidInput",
      "PosCashMovement.IdempotencyKeyConflict",
    ];

    if (staleCodes.includes(error?.code)) {
      openShiftQuery.refetch();
    }

    notify(error?.message || "Unable to create cash movement.");
  };
  const submitCashMovement = async () => {
    if (!openShiftId) {
      notify("Open POS shift is required.");
      return;
    }

    if (!cashDrawerPermissionQuery.hasPermission) {
      notify("Pos.AdjustCashDrawer permission is required.");
      return;
    }

    if (cashMovementAmount.error || cashMovementAmount.amount === null) {
      notify(cashMovementAmount.error || "Enter a valid cash movement amount.");
      return;
    }

    if (!cashMovementDraft.reason.trim()) {
      notify("Cash movement reason is required.");
      return;
    }

    try {
      await cashMovementMutation.mutateAsync({
        type: cashMovementDraft.type,
        amount: cashMovementAmount.amount,
        reason: cashMovementDraft.reason,
      });
      setCashMovementDraft({
        type: cashMovementDraft.type,
        amount: "",
        reason: "",
      });
      await openShiftQuery.refetch();
      notify(`${getCashMovementLabel(cashMovementDraft.type)} recorded.`, "success");
    } catch (error) {
      handleCashMovementError(error);
    }
  };
  const handleCloseShiftError = (error) => {
    const staleCodes = [
      "PosShift.NotAvailable",
      "PosShift.AlreadyClosed",
      "PosShift.InvalidCountedCash",
      "PosShift.CountedCashPrecisionInvalid",
      "PosShift.InvalidInput",
    ];

    if (staleCodes.includes(error?.code)) {
      openShiftQuery.refetch();
    }

    notify(error?.message || "Unable to close POS shift.");
  };
  const closeCurrentShift = async () => {
    if (!openShiftId) {
      notify("Open POS shift is required.");
      return;
    }

    if (!closeShiftPermissionQuery.hasPermission) {
      notify("Pos.CloseShift permission is required.");
      return;
    }

    if (countedCash.error || countedCash.amount === null) {
      notify(countedCash.error || "Enter counted cash.");
      return;
    }

    if (closingNoteInput.trim().length > 500) {
      notify("Closing note must be 500 characters or fewer.");
      return;
    }

    try {
      const result = await closeShiftMutation.mutateAsync({
        countedCashAmount: countedCash.amount,
        closingNote: closingNoteInput.trim() || null,
      });
      setLastClosedShift(result);
      setCountedCashInput("");
      setClosingNoteInput("");
      setCashMovementDraft({ type: "CashIn", amount: "", reason: "" });
      startNewOrder();
      await openShiftQuery.refetch();
      notify("POS shift closed.", "success");
      if (zReportEnabled) {
        setZReportShiftId(result.posShiftId);
        setModal("zReport");
      }
    } catch (error) {
      handleCloseShiftError(error);
    }
  };
  const receiveCurrentPayment = async () => {
    if (!selectedPaymentMethod || !draftSalesOrderId || !draftOrder) return;

    if (!paymentsReceivePermissionQuery.hasPermission) {
      notify("Payments.Receive permission is required.");
      return;
    }

    if (paymentAmount.error || paymentAmount.amount === null) {
      notify(paymentAmount.error || "Enter a valid payment amount.");
      return;
    }

    if (!isCashSelected && paymentAmount.amount > remainingAmount) {
      notify("Payment amount exceeds the remaining balance.");
      return;
    }

    // Entering the Payment step no longer confirms the order (see
    // goToPayment) — this is the just-in-time Confirm, fired only when the
    // cashier actually completes payment. Idempotent server-side
    // (ConfirmSalesOrderHandler no-ops on an already-Confirmed order), so a
    // retry of this whole action can't double-confirm; the payment call
    // right after keeps its own existing idempotency-key protection.
    // Pricing/tax/discount are unaffected by Confirm -- EXCEPT when the
    // company's billing regime (VAT on/off) changed since the Draft was
    // priced: Confirm then re-prices it, and the payment stops here so the
    // cashier sees the new total (old vs new) before taking any money.
    if (draftOrder.status === "Draft") {
      if (lineEditor.hasPendingEdits()) {
        notify("Finish updating the cart before completing payment.");
        return;
      }

      try {
        const confirmed = await confirmSalesOrderMutation.mutateAsync();
        await draftDetailsQuery.refetch();
        invalidateRestaurantSeating(currentCompanyId, currentBranchId);
        if (confirmed?.taxRegimeRepricing) {
          setPaymentAmountInput("");
          notifyTaxRegimeRepricing(confirmed.taxRegimeRepricing);
          return;
        }
      } catch (error) {
        if (
          error?.code === "SalesOrder.DraftVersionConflict" ||
          error?.code === "SalesOrder.NotReadyForConfirmation"
        ) {
          draftDetailsQuery.refetch();
          notify("Order changed. Review the latest server state before completing payment.");
          return;
        }

        handleDraftError(error);
        return;
      }
    }

    try {
      const result = await receivePaymentMutation.mutateAsync({
        paymentMethodId: selectedPaymentMethod.paymentMethodId,
        amount: amountToRecord,
        posShiftId: openShiftId,
        // Open check: only after the cashier confirmed sending the new items first (see openPaymentStep).
        ...(isOpenCheck && sendPendingOnPay && openCheckPendingCount > 0 ? { sendPendingLines: true } : {}),
      });
      setSendPendingOnPay(false);
      setPaymentAmountInput("");
      // Phase 2a: a ZATCA sale whose document could not be prepared is paid but NOT printed -- the cashier must re-prepare it.
      // Phase 2b: a tax invoice is printed only once ZATCA cleared it -- the clearance banner requests it right away.
      if (result.compliance?.clearanceRequired) {
        setClearanceIssue(result.compliance);
        notify(t("pos.clearance.sending"));
      } else if (result.compliance && !result.compliance.receiptPrintRequested) {
        setComplianceIssue(result.compliance);
        notify(t("pos.compliance.preparationFailed.title"));
      } else {
        notify("Payment received.", "success");
      }
      refreshPaymentState();
      // Mirrors the old PaymentModal's isFullyPaid branch, just promoted to
      // a real phase — driven by the mutation's own authoritative response
      // rather than a reactive effect on derived state.
      if (result.isFullyPaid) {
        setPhase("complete");
      }
    } catch (error) {
      handlePaymentError(error);
    }
  };
  // Phase 2c: an invoiced order is refunded BY LINES (credit note for exactly the chosen items, refund equal to it); the dialog falls back to
  // the payment-amount refund below only when the order has no invoice.
  const openRefundModal = (payment) => {
    setRefundDraft({
      payment,
      amount: String(payment.refundableAmount || ""),
      reason: "",
      confirmation: false,
    });
    setModal("lineRefund");
  };
  const handleLineRefundDone = (outcome) => {
    setRefundDraft(null);
    if (outcome.outcome === "ApprovalRequired" && outcome.approval) {
      setPendingRefundApproval({
        approvalRequestId: outcome.approval.approvalRequestId,
        status: outcome.approval.status,
        expiresAtUtc: outcome.approval.expiresAtUtc,
        amount: outcome.approval.amount,
        currencyCode: outcome.approval.currencyCode,
        ownerApprovalRequired: Boolean(outcome.approval.ownerApprovalRequired),
      });
      setModal("refundApprovalPending");
      notify(t(outcome.approval.ownerApprovalRequired ? "pos.refundApproval.ownerRequestCreated" : "pos.refundApproval.requestCreated",
        { id: outcome.approval.approvalRequestId.slice(-8) }));
      refreshPaymentState();
      return;
    }
    setModal(null);
    queryClient.invalidateQueries({ queryKey: ["lineRefund"] });
    if (outcome.kitchenSlipsNotPrinted?.length) notify(`${t("pos.openCheck.slipNotPrinted")} (${outcome.kitchenSlipsNotPrinted.join("، ")})`);
    if (outcome.roundingDifference) {
      notify(t("pos.refund.roundingDifference", { amount: formatMoney(Math.abs(outcome.roundingDifference), settlementCurrencyCode, settlementMinorUnitDigits) }), "warning");
    } else {
      notify(t("pos.lineRefund.done", { number: outcome.creditNoteNumber || "", amount: formatMoney(outcome.refundAmount, settlementCurrencyCode, settlementMinorUnitDigits) }), "success");
    }
    refreshPaymentState();
  };
  const refundCurrentPayment = async () => {
    if (!refundDraft?.payment || !draftSalesOrderId) return;

    // Payments.Refund is intentionally NOT checked here anymore (Refund Approval Integration):
    // a Cashier without it may still legitimately REQUEST a refund, and the backend -- never this
    // frontend check -- decides whether that means direct execution, approval-required, or denied.
    if (!refundDraft.confirmation) {
      notify("Confirm the refund before processing.");
      return;
    }

    const refundAmount = parseMoneyInput(
      refundDraft.amount,
      refundDraft.payment.currencyMinorUnitDigits,
    );

    if (refundAmount.error || refundAmount.amount === null) {
      notify(refundAmount.error || "Enter a valid refund amount.");
      return;
    }

    if (refundAmount.amount > refundDraft.payment.refundableAmount) {
      notify("Refund amount exceeds the refundable amount.");
      return;
    }

    if (!refundDraft.reason.trim()) {
      notify("Refund reason is required.");
      return;
    }

    try {
      const refundRequest = {
        salesOrderPaymentId: refundDraft.payment.salesOrderPaymentId,
        payload: {
          amount: refundAmount.amount,
          posShiftId: openShiftId,
          reason: refundDraft.reason,
        },
      };
      let result;
      let creditNoteRounding = 0;
      try {
        result = await refundPaymentMutation.mutateAsync(refundRequest);
      } catch (error) {
        // A paid order already has its tax invoice, and money can only go back against a credit note: issue the order's full credit
        // note (or get the one already issued) and refund against it -- one step for the cashier.
        if (error?.code !== "PaymentRefund.CreditNoteRequired") throw error;
        const creditNote = await issueFullCreditNote(currentCompanyId, currentBranchId, draftSalesOrderId);
        creditNoteRounding = Number(creditNote.roundingDifference || 0);
        result = await refundPaymentMutation.mutateAsync({
          ...refundRequest,
          payload: { ...refundRequest.payload, creditNoteId: creditNote.creditNoteId },
        });
      }

      setRefundDraft(null);

      if (result.outcome === "ApprovalRequired") {
        // Never pretend this succeeded and never mark anything refunded locally -- nothing has
        // happened to the payment yet. Open the manager-approval dialog with what we already know;
        // it loads the authoritative details itself via GET .../approvals/{id}/refund.
        setPendingRefundApproval({
          approvalRequestId: result.approval.approvalRequestId,
          status: result.approval.status,
          expiresAtUtc: result.approval.expiresAtUtc,
          amount: result.approval.amount,
          currencyCode: result.approval.currencyCode,
          ownerApprovalRequired: Boolean(result.approval.ownerApprovalRequired),
        });
        setModal("refundApprovalPending");
        notify(
          t(result.approval.ownerApprovalRequired ? "pos.refundApproval.ownerRequestCreated" : "pos.refundApproval.requestCreated", {
            id: result.approval.approvalRequestId.slice(-8),
          }),
        );
        refreshPaymentState();
        return;
      }

      setModal(null);
      // Phase 2a: never hide a rounding residue -- the credit note's VAT follows BR-CO-17 per document, so after earlier partial credits it can
      // differ from what was charged by a halala; the refund itself stays capped at what remains paid.
      if (creditNoteRounding !== 0) {
        notify(
          t("pos.refund.roundingDifference", {
            amount: formatMoney(Math.abs(creditNoteRounding), settlementCurrencyCode, settlementMinorUnitDigits),
          }),
          "warning",
        );
      } else {
        notify("Refund processed.", "success");
      }
      refreshPaymentState();
    } catch (error) {
      handlePaymentError(error);
    }
  };
  const approveRefundRequest = async () => {
    if (!pendingRefundApproval?.approvalRequestId) return;

    if (!managerPin.trim()) {
      notify(t("pos.refundApproval.errors.pinRequired"));
      return;
    }

    try {
      await approveRefundMutation.mutateAsync({
        approvalRequestId: pendingRefundApproval.approvalRequestId,
        pin: managerPin,
        posShiftId: openShiftId,
      });
      setManagerPin("");
      setPendingRefundApproval(null);
      setModal(null);
      notify(t("pos.refundApproval.approvedMessage"), "success");
      refreshPaymentState();
    } catch (error) {
      // Never leave a PIN attempt sitting in the input after a failed try.
      setManagerPin("");
      handleRefundApprovalError(error);
    }
  };
  const handleRefundApprovalError = (error) => {
    const messageByCode = {
      "ManagerPin.Invalid": t("pos.refundApproval.errors.invalidPin"),
      "ManagerPin.Locked": t("pos.refundApproval.errors.pinLocked"),
      "ManagerPin.NotSet": t("pos.refundApproval.errors.pinNotSet"),
      "ManagerPin.Required": t("pos.refundApproval.errors.pinRequired"),
      "Branch.NotAccessible": t("pos.refundApproval.errors.branchNotAccessible"),
      "Authorization.PermissionDenied": t("pos.refundApproval.errors.permissionDenied"),
      "Entitlement.NotEnabled": t("pos.refundApproval.errors.entitlementNotEnabled"),
      "Approval.SelfApprovalNotAllowed": t("pos.refundApproval.errors.selfApproval"),
      "PaymentRefund.OwnerApprovalRequired": t("pos.refundApproval.errors.ownerRequired"),
      "Approval.Expired": t("pos.refundApproval.errors.expired"),
      "Approval.NotPending": t("pos.refundApproval.errors.notPending"),
      "Approval.NotAvailable": t("pos.refundApproval.errors.notAvailable"),
      "Approval.RefundSnapshotMissing": t("pos.refundApproval.errors.notAvailable"),
      "PaymentRefund.AmountExceedsRefundable": t("pos.refundApproval.errors.staleAmount"),
      "PaymentRefund.AlreadyFullyRefunded": t("pos.refundApproval.errors.staleAmount"),
      "PaymentRefund.SalesOrderNotRefundable": t("pos.refundApproval.errors.staleAmount"),
      "PosShift.InsufficientExpectedCash": t("pos.refundApproval.errors.cashValidationFailed"),
      "PosShift.OpenRequired": t("pos.refundApproval.errors.openShiftRequired"),
      "PosShift.NotOpen": t("pos.refundApproval.errors.cashValidationFailed"),
      "PosShift.CurrencyMismatch": t("pos.refundApproval.errors.cashValidationFailed"),
      "PosShift.RequiredForCashRefund": t("pos.refundApproval.errors.cashValidationFailed"),
      "PosShift.NotAvailable": t("pos.refundApproval.errors.cashValidationFailed"),
    };

    notify(messageByCode[error?.code] || error?.message || t("pos.refundApproval.errors.generic"));

    // A stale/terminal request state -- refresh both the payment/order state and the approval
    // details shown in the dialog so the cashier/manager see what's actually true now, rather than
    // silently retrying against data that's already wrong.
    const staleCodes = [
      "Approval.Expired",
      "Approval.NotPending",
      "Approval.NotAvailable",
      "PaymentRefund.AmountExceedsRefundable",
      "PaymentRefund.AlreadyFullyRefunded",
      "PaymentRefund.SalesOrderNotRefundable",
    ];
    if (staleCodes.includes(error?.code)) {
      refreshPaymentState();
      refundApprovalDetailsQuery.refetch();
    }
  };
  const startNewOrder = () => {
    setComplianceIssue(null);
    setClearanceIssue(null);
    setDraftSession({ scope: "", salesOrderId: null });
    setOrderType(DEFAULT_FULFILLMENT_TYPE);
    setSelectedRestaurantTableId(null);
    setDiscountInput("");
    setDiscountType("Percentage");
    setDiscountReason("");
    setDiscountApproval(null);
    setPaymentAmountInput("");
    setSelectedPaymentMethodId("");
    setKitchenNote("");
    setRefundDraft(null);
    setLifecycleDraft(null);
    setPendingCustomer(null);
    setSelectedVariantProduct(null);
    setSelectedModifierVariant(null);
    setModifierSelections({});
    setModal(null);
    setSelectedLineId(null);
    setActiveProductId(null);
    setIsCartOpen(false);
    setPhase("order");
  };
  // "Pay later — continue service" (dine-in): what is not in the kitchen yet goes there (confirm = round 1, or the next round), then the
  // POS is clean for the next order and the check stays open on its table (reached from the table). It opened the order history before
  // (dev bug 2026-12-25).
  const continueServiceLater = async () => {
    if (lineEditor.hasPendingEdits()) {
      notify(t("pos.openCheck.finishEditing"));
      return;
    }
    const step = payLaterStep({ status: draftOrder?.status, pendingCount: openCheckPendingCount });
    if (!step) return;
    const tableCode = selectedRestaurantTable?.code || "";
    if (step === "confirm") {
      const confirmed = await confirmCurrentOrder({ quiet: true });
      if (!confirmed) return;
    } else if (step === "send") {
      if (!canSendRound) return;
      try {
        await sendRoundMutation.mutateAsync();
      } catch (error) {
        notify(openCheckErrorText(error, t));
        return;
      }
    }
    invalidateRestaurantSeating(currentCompanyId, currentBranchId);
    startNewOrder();
    notify(t("pos.payLater.done", { table: tableCode }), "success");
  };

  // Retrieval only ever switches which order the POS session is pointed at —
  // it never mutates, clones, or reopens the order being left behind. If the
  // cashier is mid-way through building a real (non-empty) Draft, confirm
  // first so it's never silently abandoned; anything else (nothing active
  // yet, or a Confirmed order that already persisted its own state) is safe
  // to switch away from without asking.
  // `quiet`: opened from its table (POS table tap, floor screen) -- the cart itself is the answer, no "order opened" toast (dev 2026-12-25).
  const retrieveOrder = async (selectedOrderId, { quiet = false } = {}) => {
    if (retrievingOrderId || !currentCompanyId || !currentBranchId) return;

    if (!salesOrdersViewPermissionQuery.hasPermission) {
      notify("SalesOrders.View permission is required.");
      return;
    }

    const hasMeaningfulDraft =
      draftOrder && draftOrder.status === "Draft" && draftLines.length > 0;

    if (hasMeaningfulDraft) {
      const confirmed = window.confirm(
        "Open another order? Your current draft will remain saved and can be retrieved again.",
      );
      if (!confirmed) return;
    }

    setRetrievingOrderId(selectedOrderId);

    try {
      const details = await getSalesOrderDetails(
        currentCompanyId,
        currentBranchId,
        selectedOrderId,
      );

      queryClient.setQueryData(
        draftSalesOrderQueryKeys.details(currentCompanyId, currentBranchId, selectedOrderId),
        details,
      );

      setDraftSession({ scope: draftScope, salesOrderId: selectedOrderId });
      setOrderType(details.fulfillmentType || DEFAULT_FULFILLMENT_TYPE);
      setSelectedRestaurantTableId(details.restaurantTableId || null);
      setDiscountInput("");
      setDiscountType("Percentage");
      setDiscountReason("");
      setDiscountApproval(null);
      setPaymentAmountInput("");
      setSelectedPaymentMethodId("");
      setKitchenNote("");
      setRefundDraft(null);
      setLifecycleDraft(null);
      setPendingCustomer(null);
      setSelectedVariantProduct(null);
      setSelectedModifierVariant(null);
      setModifierSelections({});
      setSelectedLineId(null);
      setActiveProductId(null);
      setIsCartOpen(false);
      setModal(null);
      setPhase("order");
      if (!quiet) notify(`Order opened — ${details.status}.`, "success");

      // Product Grid is the natural workspace for a Draft. A Confirmed order
      // has no editable grid items to land on (every card is disabled), so
      // fall back to the search field — always present and interactive —
      // rather than leaving focus on <body> or fighting PosModal's own
      // restore-to-opener behavior by doing nothing.
      window.requestAnimationFrame(() => {
        const gridItems = getFocusableGridItems(productGridRef.current, ROVING_ITEM_SELECTOR);
        if (gridItems.length) {
          gridItems[0].focus();
        } else {
          searchInputRef.current?.focus();
        }
      });
    } catch (error) {
      notify(error?.message || "Unable to open order.");
    } finally {
      setRetrievingOrderId(null);
    }
  };

  // The floor screen hands over with ?order=<id> (open that check) or ?table=<id> (start / open that table's order). Run once the POS is
  // ready (an open shift, so the order lands in this shift's session; the permission and, for a table, the table list loaded), then the
  // parameter is dropped so a reload does not repeat it.
  const [searchParams, setSearchParams] = useSearchParams();
  const handoffRef = useRef(null);
  useLayoutEffect(() => {
    handoffRef.current = { retrieveOrder, handleTableSelect };
  });
  const requestedOrderId = searchParams.get("order");
  const requestedTableId = searchParams.get("table");
  const handoffReady = Boolean(openShiftId) && !salesOrdersViewPermissionQuery.isLoading && !retrievingOrderId;
  useEffect(() => {
    if (!handoffReady || (!requestedOrderId && !requestedTableId)) return;
    const table = requestedTableId
      ? seatingQuery.data?.flatMap((floor) => floor.tables).find((candidate) => candidate.restaurantTableId === requestedTableId)
      : null;
    if (requestedTableId && !requestedOrderId && !table) {
      if (seatingQuery.isLoading) return;   // wait for the tables
    }
    const next = new URLSearchParams(searchParams);
    next.delete("order");
    next.delete("table");
    setSearchParams(next, { replace: true });
    if (requestedOrderId) handoffRef.current.retrieveOrder(requestedOrderId, { quiet: true });
    else if (table) handoffRef.current.handleTableSelect(table);
  }, [handoffReady, requestedOrderId, requestedTableId, seatingQuery.data, seatingQuery.isLoading, searchParams, setSearchParams]);

  // `fromCart`: the add was made inside the open cart (OrderLines' "add another size") -- skip the
  // focus recovery below so focus isn't pulled out of the cart into the product grid.
  const addSellableVariant = async (variant, modifierOptionIds = [], { fromCart = false } = {}) => {
    if (!canEditDraft) return;

    // Every add -- direct tap, variant picker, quick-modifier chip, barcode scan, the card's own
    // +/- stepper, "+ another size" -- funnels through this one function (see its own comment
    // below), so intercepting ByWeight here covers every one of those callers in a single place:
    // none of them may add quantity 1 the way a PerUnit tap does. They land in the weight-entry
    // dialog instead; nothing is added to the draft until the cashier confirms a valid weight.
    if (variant.sellingMode === "ByWeight") {
      openWeightEntry(variant);
      return;
    }

    setSelectedVariantProduct(null);
    setSelectedModifierVariant(null);
    setModifierSelections({});
    setModal(null);
    // Touch-first redesign: every add funnels through here (direct tap, variant picker, modifier
    // picker, quick-modifier chip, barcode scan) -- this is the single place that makes this
    // product the active (front-face) card, flipping whatever was previously active to its summary.
    setActiveProductId(variant.productId ?? null);
    // Routed through lineEditor's own serialized queue (shared with
    // quantity/remove commits) instead of firing straight away: with the
    // product grid no longer disabled while a mutation is in flight, two
    // rapid taps could otherwise both build their request from the same
    // stale draft version and race — the second one always losing its line
    // to a version conflict. The queue guarantees each add is built from
    // whatever the previous commit actually resolved to.
    await lineEditor.enqueue((latestDraft) => {
      const requestLines = mapDraftLinesToRequest(latestDraft?.lines ?? []);
      // KDS Phase 2: merges only into a line with the same variant + modifiers and NO kitchen note --
      // a line with a note stays its own line. ByWeight lines are never merge targets.
      const existingIndex = findMergeTarget(requestLines, {
        productVariantId: variant.productVariantId,
        modifierOptionIds,
        kitchenNote: null,
      });
      const existing = existingIndex >= 0 ? requestLines[existingIndex] : null;

      if (existing) {
        existing.quantity = Number(existing.quantity) + 1;
      } else {
        requestLines.push({
          productVariantId: variant.productVariantId,
          quantity: 1,
          modifierOptionIds,
        });
      }

      return requestLines;
    });

    // Every add-to-draft path (immediate add, variant-only, variant+
    // modifiers) funnels through here. When a Variant/Modifier dialog was
    // involved, its focused option is now gone and focus is left sitting on
    // <body> with no obvious way back in without the mouse — recover into
    // the Product Grid. Checked against <body> specifically (not "is this a
    // recognized roving grid item"): the back-face qty stepper and size
    // circles are real, still-mounted buttons the tap legitimately keeps
    // focus on, but they aren't tagged [data-roving-item] -- treating that
    // tag as the signal previously misfired on every one of those taps and
    // yanked focus (and the whole grid's scroll position) back to the first
    // card.
    if (fromCart) return;
    if (document.activeElement === document.body) {
      const items = getFocusableGridItems(productGridRef.current, ROVING_ITEM_SELECTOR);
      items[0]?.focus();
    }
  };
  const handleBarcodeScan = async (scan) => {
    if (!canEditDraft || !currentCompanyId || !currentBranchId) return;

    try {
      const { item, resolvedFrom, decodedWeight } = await resolveBarcodeMutation.mutateAsync(scan.value);

      // Scale Label Barcodes Phase 1: a label printed by the label scale already carries the
      // weight -- the server decoded it (no JavaScript decoder exists) and priced the item from the
      // catalog. The line is added with that weight straight away, no weight dialog, and the RAW
      // scanned code travels with it so the server can re-decode it on every update.
      if (resolvedFrom === SCALE_LABEL_RESOLVED_FROM && Number(decodedWeight) > 0) {
        const barcode = scan.value.trim();
        // The label has no unique id, so the same printed label could be scanned twice by mistake.
        // It cannot be fully prevented (two packs CAN carry identical labels) -- ask first.
        if (draftLines.some((line) => line.scaleLabelBarcode === barcode)) {
          setDuplicateScaleLabel({ item, weight: Number(decodedWeight), barcode });
          setModal("scaleLabelDuplicate");
          return;
        }

        addScaleLabelLine(item, Number(decodedWeight), barcode);
        return;
      }

      // Resolved directly to the same shape the product grid renders -- add one unit straight
      // to the basket (Section C), skipping the modifier-selection dialog selectVariantForDraft
      // would open for a manual click: a scan is a single unambiguous action, not the start of a
      // guided picker flow.
      await addSellableVariant(item, []);
    } catch (error) {
      const scaleLabelMessage = scaleLabelErrorMessage(error?.code, t);
      if (scaleLabelMessage) {
        notify(scaleLabelMessage);
      } else if (error?.code === "Catalog.ProductVariantNotSellable") {
        notify(error.message || "This product is not currently available for sale.");
      } else if (error?.code === "Catalog.BarcodeNotFound") {
        notify(`No product found for "${scan.value}".`);
      } else {
        notify(error?.message || "Unable to resolve scanned barcode.");
      }
    }
  };

  // Scale Label Barcodes Phase 1: adds a scale-label line with its decoded weight. A variant with
  // modifier groups still gets the modifier picker (required groups must be satisfied), just
  // without the weight dialog -- the weight and its label ride along as pendingWeight/-Source.
  const addScaleLabelLine = (item, weight, barcode) => {
    const source = { weightSource: "ScaleLabel", scaleLabelBarcode: barcode };
    if (item.modifierGroups?.length) {
      setSelectedVariantProduct(null);
      setSelectedModifierVariant(item);
      setModifierSelections({});
      setModifierQuantities({});
      setPendingWeight(weight);
      setPendingWeightSource(source);
      setModal("modifiers");
      return;
    }

    addWeightedLine(item, weight, [], source);
  };
  const confirmDuplicateScaleLabel = () => {
    const pending = duplicateScaleLabel;
    setDuplicateScaleLabel(null);
    setModal(null);
    if (pending) addScaleLabelLine(pending.item, pending.weight, pending.barcode);
  };
  const cancelDuplicateScaleLabel = () => {
    setDuplicateScaleLabel(null);
    setModal(null);
  };

  useKeyboardWedgeScanner({
    enabled: canEditDraft && !modal,
    onScan: handleBarcodeScan,
  });

  const selectVariantForDraft = (variant) => {
    if (!canEditDraft) return;

    if (variant.sellingMode === "ByWeight") {
      openWeightEntry(variant);
      return;
    }

    if (variant.modifierGroups?.length) {
      setSelectedModifierVariant(variant);
      setModifierSelections({});
      // A PerUnit pick never carries a weight. Closing the modifier picker does not clear these,
      // so a weighed (or scale-label) item whose picker was cancelled must not leak onto this one.
      setPendingWeight(null);
      setPendingWeightSource(null);
      setModal("modifiers");
      return;
    }

    addSellableVariant(variant);
  };
  // Modifier options a variant's REQUIRED groups (minSelections > 0) must carry: the first
  // `minSelections` options of each by sortOrder. `keepIds` are already-chosen options, kept when
  // they belong to the variant -- a required group they already satisfy gets no extra default.
  const resolveVariantModifierOptionIds = (variant, keepIds = []) =>
    (variant.modifierGroups ?? []).flatMap((group) => {
      const groupOptions = group.options.slice().sort((a, b) => a.sortOrder - b.sortOrder);
      const kept = groupOptions
        .filter((option) => keepIds.includes(option.modifierOptionId))
        .map((option) => option.modifierOptionId);
      if (kept.length >= group.minSelections) return kept;
      return groupOptions.slice(0, group.minSelections).map((option) => option.modifierOptionId);
    });
  // Adds a product directly -- the Variant/Modifiers picker is no longer opened from the product
  // grid. `variant` defaults to the smallest size (getDefaultVariant: S, else the cheapest). No
  // optional modifiers are added (the cashier picks extras inline on the cart line -- see
  // updateDraftLine); required groups get their defaults, so the line stays valid for the server.
  const addItem = (product, variant = getDefaultVariant(product)) => {
    if (!canEditDraft || !variant) return;
    addSellableVariant(variant, resolveVariantModifierOptionIds(variant));
  };
  // Cart-line size switch (OrderLines, and the card circles above): moves the line to `variant`,
  // keeping whichever of its modifier options also exist on the new variant.
  const changeLineVariant = (line, variant) => {
    if (!variant || line.productVariantId === variant.productVariantId) return;
    // A scale label belongs to one product; the server would reject the moved line.
    if (line.weightSource === "ScaleLabel") {
      notify(t("pos.scaleLabel.sizeLocked"));
      return;
    }
    const currentIds = line.modifiers.map((modifier) => modifier.modifierOptionId);
    updateDraftLine(line, {
      productVariantId: variant.productVariantId,
      modifierOptionIds: resolveVariantModifierOptionIds(variant, currentIds),
    });
  };
  // Cart line "+ another size" (OrderLines): adds the same product in `variant` as its OWN new line
  // (quantity 1, required modifiers only), leaving the line it was opened from untouched. If a line
  // with that exact size + modifiers already exists, it's incremented instead (same as any add).
  const addLineInSize = (variant) => {
    if (!canEditDraft || !variant) return;
    addSellableVariant(variant, resolveVariantModifierOptionIds(variant), { fromCart: true });
  };
  // KDS Phase 2: the cart line's kitchen note (max 200), saved on that line only (by its id).
  const changeLineNote = (line, nextNote) => {
    if (!canEditDraft || !line) return;
    lineEditor.enqueue((latestDraft) => {
      const baseLines = latestDraft?.lines ?? [];
      const index = baseLines.findIndex((candidate) => candidate.salesOrderLineId === line.salesOrderLineId);
      return withLineKitchenNote(baseLines, index, nextNote);
    });
  };
  // Inline extras editor on a cart line (OrderLines): replaces that line's modifier options.
  const changeLineModifiers = (line, nextModifierOptionIds) => {
    updateDraftLine(line, { productVariantId: line.productVariantId, modifierOptionIds: nextModifierOptionIds });
  };
  // ByWeight counterpart of changeLineModifiers (Variable-Weight Products Phase E): replaces one
  // weighed line's own modifier selections (option + independent quantity). Matched by
  // salesOrderLineId and never merged into another line -- unlike updateDraftLine's PerUnit path,
  // two weighed lines ending up with the same distinct option set must NOT be combined into one
  // (that would silently sum their two separately-measured weights together).
  const changeLineModifierSelections = (line, nextSelections) => {
    if (!canEditDraft || !line) return;

    lineEditor.enqueue((latestDraft) => {
      const baseLines = latestDraft?.lines ?? [];
      const index = baseLines.findIndex(
        (candidate) => candidate.salesOrderLineId === line.salesOrderLineId,
      );
      if (index < 0) return null;

      const requestLines = mapDraftLinesToRequest(baseLines);
      const current = requestLines[index];
      requestLines[index] = {
        productVariantId: current.productVariantId,
        quantity: current.quantity,
        modifierSelections: nextSelections,
        // Scale Label Barcodes Phase 1: only the extras change -- the weight source and label stay.
        ...(current.weightSource ? { weightSource: current.weightSource } : {}),
        ...(current.scaleLabelBarcode ? { scaleLabelBarcode: current.scaleLabelBarcode } : {}),
        // KDS Phase 2 fix: and so does the line's kitchen note.
        ...(current.kitchenNote ? { kitchenNote: current.kitchenNote } : {}),
      };
      return requestLines;
    });
  };
  // Variable-Weight Products Phase E: submits a freshly-weighed line. Always pushes a NEW line --
  // never matched against or merged into an existing one, even one with the exact same variant
  // and modifier selections, because "merging" two independently-weighed portions would mean
  // silently adding their weights together, which the cashier never asked for. "Weigh the same
  // fish again" is always its own deliberate new line.
  //
  // Scale Label Barcodes Phase 1: `source` says where the weight came from and is always sent --
  // { weightSource: "Manual" } (the default: typed, keypad or simulator), { weightSource:
  // "ScaleBridge" }, or { weightSource: "ScaleLabel", scaleLabelBarcode: <raw scanned code> }.
  const addWeightedLine = async (variant, weight, selections, source = { weightSource: "Manual" }) => {
    if (!canEditDraft || !variant) return;

    setActiveProductId(variant.productId ?? null);

    await lineEditor.enqueue((latestDraft) => {
      const requestLines = mapDraftLinesToRequest(latestDraft?.lines ?? []);
      requestLines.push({
        productVariantId: variant.productVariantId,
        quantity: weight,
        modifierSelections: selections,
        ...source,
      });
      return requestLines;
    });
  };
  // Opens the weight-entry dialog for a ByWeight variant. The actual line is never added here --
  // only after the cashier confirms a valid weight (see confirmWeightEntry) and, if the variant
  // has modifier groups, after they've also confirmed those (see the "modifiers" dialog).
  const openWeightEntry = (variant) => {
    setSelectedVariantProduct(null);
    setSelectedModifierVariant(null);
    setModifierSelections({});
    setModifierQuantities({});
    setPendingWeight(null);
    setPendingWeightSource(null);
    bridgeAppliedWeightRef.current = null;
    setWeightEntryVariant(variant);
    setModal("weightEntry");
  };
  const confirmWeightEntry = (rawValue) => {
    const { amount: weight, error } = parseWeightInput(rawValue);
    if (error) {
      notify(error);
      return;
    }

    const variant = weightEntryVariant;
    if (!variant) return;

    // ScaleBridge only when the cashier confirms exactly the weight the bridge panel applied;
    // anything typed or changed afterwards is a Manual weight. Neither is verified server-side.
    const applied = bridgeAppliedWeightRef.current;
    const source = { weightSource: applied !== null && Number(applied) === weight ? "ScaleBridge" : "Manual" };
    bridgeAppliedWeightRef.current = null;

    if (variant.modifierGroups?.length) {
      setPendingWeight(weight);
      setPendingWeightSource(source);
      setSelectedModifierVariant(variant);
      setModifierSelections({});
      setModifierQuantities({});
      setWeightEntryVariant(null);
      setModal("modifiers");
      return;
    }

    setWeightEntryVariant(null);
    setModal(null);
    addWeightedLine(variant, weight, [], source);
  };
  // Final submit of the "modifiers" dialog: a ByWeight variant (pendingWeight set) sends its
  // selections as modifierSelections, with each option's own quantity from modifierQuantities
  // (defaulting to 1 -- "default a selected modifier to quantity 1"); an ordinary PerUnit variant
  // keeps using addSellableVariant exactly as before.
  const confirmModifierDialog = () => {
    if (!selectedModifierVariant) return;

    if (pendingWeight !== null) {
      const selections = selectedModifierOptionIds.map((modifierOptionId) => ({
        modifierOptionId,
        quantity: modifierQuantities[modifierOptionId] ?? 1,
      }));
      const variant = selectedModifierVariant;
      const weight = pendingWeight;
      const source = pendingWeightSource ?? { weightSource: "Manual" };
      setSelectedModifierVariant(null);
      setModifierSelections({});
      setModifierQuantities({});
      setPendingWeight(null);
      setPendingWeightSource(null);
      setModal(null);
      addWeightedLine(variant, weight, selections, source);
      return;
    }

    addSellableVariant(selectedModifierVariant, selectedModifierOptionIds);
    setModal(null);
  };
  // Per-option quantity stepper in the "modifiers" dialog, ByWeight mode only. Selecting an option
  // for the first time defaults it to quantity 1; the stepper only ever appears for an already-
  // selected option, so there's nothing to clamp below 1 here (deselecting is still the toggle
  // chip itself, same as PerUnit).
  const changeModifierOptionQuantity = (modifierOptionId, delta) => {
    setModifierQuantities((current) => ({
      ...current,
      [modifierOptionId]: Math.max(1, (current[modifierOptionId] ?? 1) + delta),
    }));
  };
  // Rewrites one cart line's variant and/or modifier options. Goes through the same serialized
  // lineEditor queue as every other line edit. The line is matched by variant + its CURRENT modifier
  // set (not salesOrderLineId, which may not survive an earlier queued commit). If another line
  // already has the resulting variant + modifier set, the two are merged into one line, exactly like
  // addSellableVariant does for adds.
  const updateDraftLine = (line, { productVariantId, modifierOptionIds }) => {
    if (!canEditDraft || !line) return;

    // ?? [] guards a ByWeight line in the scanned array, which has no modifierOptionIds at all
    // (see mapDraftLinesToRequest) -- it can never be a key match here, which is correct: this
    // merge-by-key path is PerUnit-only (ByWeight modifier-quantity edits use
    // changeLineModifierSelections below instead, which never merges lines).
    const currentKey = draftModifierKey(line.modifiers.map((modifier) => modifier.modifierOptionId));
    const nextKey = draftModifierKey(modifierOptionIds);
    if (productVariantId === line.productVariantId && currentKey === nextKey) return;

    lineEditor.enqueue((latestDraft) => {
      const baseLines = latestDraft?.lines ?? [];
      const requestLines = mapDraftLinesToRequest(baseLines);
      // KDS Phase 2 fix: THIS line, by its id -- two lines of the same item (e.g. with different
      // kitchen notes) can share the variant and modifiers.
      const index = baseLines.findIndex((candidate) => candidate.salesOrderLineId === line.salesOrderLineId);
      if (index < 0) return null;

      // merges only into a line with the same variant + modifiers AND the same kitchen note
      const mergeIndex = findMergeTarget(requestLines, {
        productVariantId,
        modifierOptionIds,
        kitchenNote: noteKey(requestLines[index].kitchenNote) || null,
        excludeIndex: index,
      });

      if (mergeIndex >= 0) {
        requestLines[mergeIndex] = {
          ...requestLines[mergeIndex],
          quantity: Number(requestLines[mergeIndex].quantity) + Number(requestLines[index].quantity),
        };
        requestLines.splice(index, 1);
      } else {
        requestLines[index] = { ...requestLines[index], productVariantId, modifierOptionIds };
      }

      return requestLines;
    });
  };
  // For each variant id: ALL of its product's variants in size order (S, M, L, ...), for the cart's
  // inline size switcher. Only products with more than one variant are included.
  const sizeVariantsByVariantId = useMemo(() => {
    const map = new Map();
    catalogProducts.forEach((product) => {
      if (product.variants.length < 2) return;
      const sorted = sortVariantsBySize(product.variants);
      product.variants.forEach((variant) => map.set(variant.productVariantId, sorted));
    });
    return map;
  }, [catalogProducts]);
  // Catalog modifier groups per variant, for the cart's inline extras editor.
  const modifierGroupsByVariantId = useMemo(() => {
    const map = new Map();
    catalogItems.forEach((item) => {
      if (item.modifierGroups?.length) {
        map.set(
          item.productVariantId,
          item.modifierGroups.slice().sort((a, b) => a.sortOrder - b.sortOrder),
        );
      }
    });
    return map;
  }, [catalogItems]);
  const changeQty = (salesOrderLineId, amount) => {
    lineEditor.changeQuantity(salesOrderLineId, amount);
  };
  const removeDraftLine = (salesOrderLineId) => {
    lineEditor.removeLine(salesOrderLineId);
  };
  // Touch-first POS redesign: per-product aggregate of the draft's own display lines (the same
  // ones OrderLines renders), keyed by productId so each PosProductCard can show its own live
  // quantity/subtotal without recomputing anything the draft order doesn't already say.
  const draftLinesByProductId = useMemo(() => {
    const variantToProductId = new Map();
    catalogItems.forEach((item) => variantToProductId.set(item.productVariantId, item.productId));

    const map = new Map();
    displayDraftLines.forEach((line) => {
      const productId = variantToProductId.get(line.productVariantId);
      if (!productId) return;

      const existing = map.get(productId) || { quantity: 0, subtotal: 0, lines: [] };
      existing.quantity += Number(line.quantity);
      existing.subtotal += Number(line.lineSubtotalAmount);
      existing.lines.push(line);
      map.set(productId, existing);
    });

    return map;
  }, [catalogItems, displayDraftLines]);
  // Plain tap on a product card: adds it (default size) only when it isn't in the cart yet. Once it
  // is, a tap just makes it the active card -- quantity changes ONLY through the card/cart +/-.
  const tapProduct = (product) => {
    if (!canEditDraft) return;
    if (draftLinesByProductId.has(product.productId)) {
      setActiveProductId(product.productId);
      return;
    }
    addItem(product);
  };
  // Touch-first redesign: the card-level +/- (whether that's a simple card's own stepper, or the
  // inline variant/modifier configurator's "Add"/qty controls) all funnel through these two. Adding
  // reuses the exact same path a plain card tap does (addSellableVariant, which also sets this
  // product active); decrementing adjusts/removes the one exact matching line (same variant AND
  // same modifier-option set) the same way OrderLines' own stepper does (changeQty/removeDraftLine)
  // -- never a new mutation path.
  // `modifierOptionIds` null/omitted = a size that isn't in the cart yet: its REQUIRED modifier groups
  // get their defaults (same as addItem), otherwise the server rejects the line ("Selected modifier
  // options do not satisfy modifier group rules"). An existing line passes its own ids to add to it.
  const incrementProductLine = (variant, modifierOptionIds = null) => {
    if (!variant) return;
    addSellableVariant(variant, modifierOptionIds ?? resolveVariantModifierOptionIds(variant));
  };
  const decrementProductLine = (variant, modifierOptionIds = []) => {
    if (!variant) return;
    const key = modifierOptionIds.slice().sort().join("|");
    const line = displayDraftLines.find(
      (candidate) =>
        candidate.productVariantId === variant.productVariantId &&
        candidate.modifiers
          .map((modifier) => modifier.modifierOptionId)
          .slice()
          .sort()
          .join("|") === key,
    );
    if (!line) return;

    // A ByWeight line's quantity is a measured weight, not a count -- "-1" has no sensible
    // meaning for it (the card never renders this stepper for one, see PosProductCard, but this
    // guards the handler itself against any other caller). Removing or re-weighing a line stays
    // the cart's own trash button / weight-edit keypad, never this stepper.
    if (line.sellingMode === "ByWeight") return;

    if (Number(line.quantity) <= 1) {
      removeDraftLine(line.salesOrderLineId);
    } else {
      changeQty(line.salesOrderLineId, -1);
    }
  };
  const submitDiscountRequest = async (value, type) => {
    if (requestDiscountMutation.isPending) return;

    const reason = discountReason.trim();
    if (!reason) {
      notify(t("pos.discount.invalidReason"));
      return;
    }

    try {
      // Only { discountType, value, reason } is sent -- never lines/customer/table/amounts.
      const result = await requestDiscountMutation.mutateAsync({
        discountType: type,
        value,
        reason,
      });

      setDiscountReason("");

      if (result.outcome === "ApprovalRequired" && result.approval) {
        // Not applied: the draft is refetched by the mutation hook, so totals stay server-truth.
        setDiscountApproval({ salesOrderId: draftOrder.salesOrderId, ...result.approval });
        return;
      }

      setDiscountApproval(null);
      notify(t("pos.discount.appliedMessage"), "success");
      setModal(null);
    } catch (error) {
      const key = DISCOUNT_ERROR_KEYS[error?.code];
      notify(key ? t(key) : error?.message || t("pos.discount.errors.generic"));
    }
  };
  const applyDraftDiscount = () => {
    if (!canEditDraft) return;

    if (!draftOrder || !draftLines.length) {
      notify("Create a draft before applying a discount.");
      return;
    }

    const value = Number(discountInput);
    if (discountType === "FixedAmount") {
      // The backend refuses an amount above the order total; this only catches what is obviously invalid.
      if (!/^\d+(\.\d{1,2})?$/.test(String(discountInput).trim()) || value <= 0) {
        notify(t("pos.discount.invalidAmount"));
        return;
      }
    } else if (!Number.isFinite(value) || value <= 0 || value > 100) {
      notify(t("pos.discount.invalidPercent"));
      return;
    }

    // Users WITHOUT SalesOrders.ApplyDiscount go through the narrow discount endpoint instead of
    // sending an unauthorized full-draft update. The backend stays authoritative on the outcome.
    if (!discountPermissionQuery.hasPermission) {
      submitDiscountRequest(value, discountType);
      return;
    }

    replaceDraftLines(mapDraftLinesToRequest(), {
      type: discountType,
      value,
      reason: "POS manual discount",
    });
    setModal(null);
  };
  const toggleModifierOption = (group, optionId) => {
    setModifierSelections((current) => {
      const selected = current[group.modifierGroupId] || [];
      const exists = selected.includes(optionId);
      const next = exists
        ? selected.filter((id) => id !== optionId)
        : group.maxSelections === 1
          ? [optionId]
          : [...selected, optionId].slice(0, group.maxSelections);

      return { ...current, [group.modifierGroupId]: next };
    });
  };
  const selectedModifierOptionIds = selectedModifierVariant
    ? selectedModifierVariant.modifierGroups.flatMap(
        (group) => modifierSelections[group.modifierGroupId] || [],
      )
    : [];
  const modifierSelectionIsValid =
    !selectedModifierVariant ||
    selectedModifierVariant.modifierGroups.every((group) => {
      const count = (modifierSelections[group.modifierGroupId] || []).length;
      return count >= group.minSelections && count <= group.maxSelections;
    });

  const selectAdjacentLine = (delta) => {
    if (!displayDraftLines.length) return;

    const currentIndex = displayDraftLines.findIndex(
      (line) => line.salesOrderLineId === effectiveSelectedLineId,
    );
    const nextIndex =
      currentIndex < 0
        ? delta > 0
          ? 0
          : displayDraftLines.length - 1
        : Math.max(0, Math.min(displayDraftLines.length - 1, currentIndex + delta));

    setSelectedLineId(displayDraftLines[nextIndex].salesOrderLineId);
  };

  // Keeps every shortcut closure pointing at the latest render's values
  // without the bindings array itself needing to change identity (and the
  // scope re-registering) on every render. Written from a layout effect
  // (fires before paint, so it's populated before any keypress is possible)
  // rather than during render, since React (and this repo's stricter refs
  // lint rule) treats writing a ref's .current mid-render as unsafe even
  // though it doesn't trigger reactivity. `setModal` is only stored here for
  // later use inside onTrigger closures, never called from the effect body
  // itself, so this can't cascade into a render loop.
  // The plain "retrieve order" (button / F6) lists every open order: no table filter left over from a table tap.
  const openRetrieve = () => {
    setRetrieveTableId(null);
    setModal("retrieve");
  };
  const pageShortcutStateRef = useRef(null);
  useLayoutEffect(() => {
    pageShortcutStateRef.current = {
      openRetrieve,
      openPaymentStep,
      startNewOrder,
      handleOrderTypeChange,
      goToPayment,
      changeQty,
      removeDraftLine,
      selectAdjacentLine,
      setModal,
      setPhase,
      isClosedOrder,
      isCancelledOrder,
      isConfirmedOrder,
      isFullyPaid,
      kitchenReady,
      canCloseOrder,
      canConfirmOrder,
      hasOpenShift,
      effectiveSelectedLineId,
      canEditDraft,
    };
  });

  // POS Page scope — a normal cashier flow keyboard-first. Registered once
  // (stable empty deps): every onTrigger reads pageShortcutStateRef.current
  // for its live values instead of closing over them directly, so nothing
  // reactive is referenced in this useMemo body at all and it never has a
  // stale-dependency warning to produce. Suppressed entirely whenever a
  // Modal scope is active (PosModal registers its own Escape binding;
  // PaymentModal/modifier dialog register their own extra bindings on top
  // of that), so none of these can fire out from under an open dialog. See
  // ShortcutProvider's dispatcher for the scope-priority mechanics.
  const posPageBindings = useMemo(
    () => [
      { binding: { code: "F2" }, onTrigger: () => pageShortcutStateRef.current.startNewOrder() },
      {
        binding: { code: "F3" },
        onTrigger: () => {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        },
      },
      {
        binding: { code: "F1" },
        onTrigger: () => {
          const items = getFocusableGridItems(productGridRef.current, ROVING_ITEM_SELECTOR);
          if (!items.length) return;
          // Land back on whatever's already focused if it's still a valid
          // visible product (e.g. cashier tabbed away and came back);
          // otherwise start at the first one.
          const current = items.includes(document.activeElement) ? document.activeElement : items[0];
          current.focus();
        },
      },
      {
        binding: { code: "F4" },
        onTrigger: () => pageShortcutStateRef.current.handleOrderTypeChange("Takeaway"),
      },
      {
        binding: { code: "F4", shiftKey: true },
        onTrigger: () => pageShortcutStateRef.current.handleOrderTypeChange("DineIn"),
      },
      {
        binding: { code: "F6" },
        onTrigger: () => pageShortcutStateRef.current.openRetrieve(),
      },
      {
        binding: { code: "F8" },
        onTrigger: () => {
          const state = pageShortcutStateRef.current;
          const primaryAction = getOrderPrimaryAction({
            isClosedOrder: state.isClosedOrder,
            isCancelledOrder: state.isCancelledOrder,
            isConfirmedOrder: state.isConfirmedOrder,
            isFullyPaid: state.isFullyPaid,
            kitchenReady: state.kitchenReady,
            canCloseOrder: state.canCloseOrder,
            canConfirmOrder: state.canConfirmOrder,
            hasOpenShift: state.hasOpenShift,
            startNewOrder: state.startNewOrder,
            onOpenPayment: () => state.openPaymentStep(),
            onOpenCloseOrder: () => state.setModal("closeOrder"),
            goToPayment: state.goToPayment,
          });
          if (!primaryAction.disabled) primaryAction.run();
        },
      },
      {
        binding: { code: "F9" },
        onTrigger: () => {
          const state = pageShortcutStateRef.current;
          if (state.isConfirmedOrder && !state.isFullyPaid) state.openPaymentStep();
        },
      },
      {
        binding: { code: "Equal", shiftKey: true },
        onTrigger: () => {
          const state = pageShortcutStateRef.current;
          if (state.effectiveSelectedLineId && state.canEditDraft) {
            state.changeQty(state.effectiveSelectedLineId, 1);
          }
        },
      },
      {
        binding: { code: "NumpadAdd" },
        onTrigger: () => {
          const state = pageShortcutStateRef.current;
          if (state.effectiveSelectedLineId && state.canEditDraft) {
            state.changeQty(state.effectiveSelectedLineId, 1);
          }
        },
      },
      {
        binding: { code: "Minus" },
        onTrigger: () => {
          const state = pageShortcutStateRef.current;
          if (state.effectiveSelectedLineId && state.canEditDraft) {
            state.changeQty(state.effectiveSelectedLineId, -1);
          }
        },
      },
      {
        binding: { code: "NumpadSubtract" },
        onTrigger: () => {
          const state = pageShortcutStateRef.current;
          if (state.effectiveSelectedLineId && state.canEditDraft) {
            state.changeQty(state.effectiveSelectedLineId, -1);
          }
        },
      },
      {
        binding: { code: "Delete" },
        onTrigger: () => {
          const state = pageShortcutStateRef.current;
          if (state.effectiveSelectedLineId && state.canEditDraft) {
            state.removeDraftLine(state.effectiveSelectedLineId);
          }
        },
      },
      {
        binding: { code: "ArrowUp" },
        onTrigger: () => pageShortcutStateRef.current.selectAdjacentLine(-1),
      },
      {
        binding: { code: "ArrowDown" },
        onTrigger: () => pageShortcutStateRef.current.selectAdjacentLine(1),
      },
    ],
    [],
  );
  useShortcutScope({
    id: "pos-page",
    priority: SCOPE_PRIORITY[SHORTCUT_SCOPES.PAGE],
    bindings: posPageBindings,
  });

  // Shared by the toolbar's Back-to-Order button (payment phase) and PaymentStep's own
  // Escape shortcut, so there's exactly one place that defines "leaving Payment" behavior.
  const backToOrderFromPayment = () => {
    setPhase("order");
    setShowAddPaymentMethod(false);
    setPaymentAmountInput("");
    setSelectedPaymentMethodId("");
  };

  return (
    <AppLayout activePath={ROUTES.POS}>
      <main className="pos-root min-w-0 flex-1">
        <PosOperationalGate>
          <div className="mx-auto w-full max-w-[2200px] space-y-2">
          {/* ZATCA monitoring (M2): one short line, only while documents of this branch need a person or its certificate is near expiry */}
          <ComplianceAlertBanner companyId={currentCompanyId} branchId={currentBranchId} variant="pos" />
          {/* Printing outage fix: an agent with printers sent no heartbeat for more than 2 minutes -- nothing will print */}
          <PrintingStatusBanner companyId={currentCompanyId} branchId={currentBranchId} />
          <header className="flex items-center gap-2 rounded-pos-lg border border-pos-border bg-pos-card p-1.5">
            {phase === "payment" ? (
              // Same toolbar row the Order phase uses (already part of --pos-chrome's budget), so
              // the Payment step needs no header row of its own — one less thing competing for
              // vertical space, and one less place to get the "how tall is my own chrome" math wrong.
              <>
                <button
                  type="button"
                  onClick={backToOrderFromPayment}
                  className="pos-control pos-fs-name flex shrink-0 items-center gap-2 border border-pos-border bg-pos-card px-3 text-pos-text transition"
                >
                  <ArrowRight size={16} className="ltr:-scale-x-100" />
                  العودة للطلب
                </button>
                <div className="flex-1" />
                <span className="pos-fs-name font-bold text-pos-text">الدفع</span>
              </>
            ) : (
              <>
                {/* Cashier name + the close-shift button moved to the bottom PosStatusBar. */}
                {/* Responsive: one row at every width -- search takes the free space (capped on wide
                    screens), Transactions keeps its own size and drops to an icon on phones. */}
                <div className="pos-control flex min-w-0 flex-1 items-center gap-2 border border-pos-border bg-pos-card px-3 transition focus-within:border-pos-primary focus-within:ring-[3px] focus-within:ring-pos-primary/20 md:max-w-[320px]">
                  <Search size={17} className="shrink-0 text-pos-muted" />
                  <input
                    ref={searchInputRef}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.code === "Escape") {
                        event.preventDefault();
                        if (query) {
                          setQuery("");
                        } else {
                          event.currentTarget.blur();
                        }
                        return;
                      }

                      // The only arrow that leaves the input: ArrowDown hands
                      // focus to the first visible product result. ArrowLeft/
                      // ArrowRight (and ArrowUp, which has nothing useful to
                      // do in a single-line input) are left completely alone
                      // so normal caret/text editing keeps working.
                      if (event.code !== "ArrowDown") return;

                      const items = getFocusableGridItems(productGridRef.current, ROVING_ITEM_SELECTOR);
                      if (!items.length) return;

                      event.preventDefault();
                      items[0].focus();
                    }}
                    className="pos-fs-base min-w-0 flex-1 bg-transparent text-pos-text outline-none placeholder:text-pos-muted"
                    placeholder="ابحث بالباركود أو الاسم أو SKU..."
                  />
                  <ShortcutHint action="pos.focusProductSearch" />
                </div>
                {/* Product page arrows in the middle of the toolbar, between search and Transactions. */}
                <div className="flex shrink-0 justify-center md:flex-1">
                  <CatalogPager page={catalogPage} pageCount={catalogPageCount} onChange={setCatalogPage} />
                </div>
                <button
                  type="button"
                  onClick={() => navigate(ROUTES.POS_SHIFT_HISTORY)}
                  aria-label={t("pos.transactions")}
                  title={t("pos.transactions")}
                  className="pos-control pos-fs-name flex shrink-0 items-center gap-2 border border-pos-border bg-pos-card px-3 text-pos-text transition sm:px-4"
                >
                  <History size={16} />
                  <span className="hidden sm:inline">{t("pos.transactions")}</span>
                </button>
              </>
            )}
          </header>

          {phase === "order" && (
          <Fragment>
          {/* Touch-first redesign: the permanent 380px cart column is gone -- the product grid now
              uses the full width. The cart lives in the FloatingOrderButton + OrderBottomSheet
              below; only the thin PosStatusBar (time/date/cashier) is fixed at the bottom. Below xl
              (where CatalogPanel has no fixed height of its own and the page scrolls as a whole),
              this bottom padding is what keeps the grid's last row clear of it; from xl up, CatalogPanel's own internal
              scroller carries the same reservation itself (see CatalogPanel.jsx), since its fixed
              xl:h-[calc(100dvh-var(--pos-chrome))] box sits with its edge at the bar either way. */}
          {/* Only below md: from md up the catalog box is exactly screen height and keeps its own
              room for the bottom bar, so this padding just pushed the page past the screen (page scroll). */}
          <div className="pb-[calc(var(--pos-bottom-chrome-h)+env(safe-area-inset-bottom)+0.75rem)] md:pb-0">
            <CatalogPanel
              navigate={navigate}
              catalogCategories={catalogCategories}
              category={activeCategory}
              setCategory={setCategory}
              filteredProducts={filteredProducts}
              sellableCatalogQuery={sellableCatalogQuery}
              catalogCurrencyCode={catalogCurrencyCode}
              taxCategoryBanner={taxCategoryBanner}
              setTaxCategoryBanner={setTaxCategoryBanner}
              catalogPermissionQuery={catalogPermissionQuery}
              catalogManagePermissionQuery={catalogManagePermissionQuery}
              pricingManagePermissionQuery={pricingManagePermissionQuery}
              taxSettingsQuery={taxSettingsQuery}
              taxSetupRequired={taxSetupRequired}
              canEditDraft={canEditDraft}
              onTapProduct={tapProduct}
              query={query}
              productGridRef={productGridRef}
              draftLinesByProductId={draftLinesByProductId}
              activeProductId={activeProductId}
              onIncrementProductLine={incrementProductLine}
              onDecrementProductLine={decrementProductLine}
              inventory={productInventory}
              page={catalogPage}
              pageSize={catalogPageSize}
              onPageSizeChange={setCatalogPageSize}
            />
          </div>

          <FloatingOrderButton
            itemCount={getCartItemCount(displayDraftLines)}
            total={total}
            currencyCode={settlementCurrencyCode}
            minorUnitDigits={settlementMinorUnitDigits}
            onClick={() => setIsCartOpen(true)}
          />

          <PosStatusBar
            cashierName={currentCashierName}
            onCloseShift={hasOpenShift ? () => setModal("closeShift") : undefined}
            onLogout={logout}
          />

          <OrderBottomSheet open={isCartOpen} onClose={() => setIsCartOpen(false)}>
            <OrderSidebar
              orderTypes={orderTypes}
              navigate={navigate}
              draftLines={displayDraftLines}
              customer={effectiveCustomer}
              onClearCustomer={() => assignCustomerToOrder(null).catch((error) => handleDraftError(error))}
              onOpenCustomer={() => setModal("customer")}
              canViewCustomers={customersViewPermissionQuery.hasPermission}
              draftOrder={draftOrder}
              isCancelledOrder={isCancelledOrder}
              isConfirmedOrder={isConfirmedOrder}
              isClosedOrder={isClosedOrder}
              orderType={orderType}
              canEditDraft={canEditDraft}
              canEditDraftLines={canEditDraftLines}
              isDraftMutationPending={isDraftMutationPending}
              handleOrderTypeChange={handleOrderTypeChange}
              selectedRestaurantTable={selectedRestaurantTable}
              restaurantPermissionQuery={restaurantPermissionQuery}
              seatingQuery={seatingQuery}
              effectiveRestaurantTableId={effectiveRestaurantTableId}
              handleTableSelect={handleTableSelect}
              mergeFeatureEnabled={tableMergeEnabled}
              canMergeTables={canMergeTables}
              isMergePending={mergeSalesOrdersMutation.isPending}
              onMergeTable={mergeWithTable}
              currentCompanyId={currentCompanyId}
              currentBranchId={currentBranchId}
              invalidateRestaurantSeating={invalidateRestaurantSeating}
              catalogCurrencyCode={catalogCurrencyCode}
              changeQty={changeQty}
              removeDraftLine={removeDraftLine}
              isLinePending={lineEditor.isLinePending}
              selectedLineId={effectiveSelectedLineId}
              onSelectLine={setSelectedLineId}
              onEditQuantity={(line) => {
                // Scale Label Barcodes Phase 1: a label line's weight is the label's -- never edited
                // in place (OrderLines hides the control too; this is the backstop).
                if (line.weightSource === "ScaleLabel") {
                  notify(t("pos.scaleLabel.weightLocked"));
                  return;
                }
                setQuantityKeypadTarget({
                  lineId: line.salesOrderLineId,
                  initialValue: line.quantity,
                  isByWeight: line.sellingMode === "ByWeight",
                  unitSymbol: line.salesUnitOfMeasure?.symbol,
                });
                setModal("editQuantity");
              }}
              modifierGroupsByVariantId={modifierGroupsByVariantId}
              onChangeLineModifiers={changeLineModifiers}
              onChangeLineNote={changeLineNote}
              onChangeLineModifierSelections={changeLineModifierSelections}
              sizeVariantsByVariantId={sizeVariantsByVariantId}
              onChangeLineVariant={changeLineVariant}
              onAddLineInSize={addLineInSize}
              onOpenDiscount={() => setModal("discount")}
              paymentMethods={paymentMethods}
              selectedPaymentMethod={selectedPaymentMethod}
              onSelectPaymentMethod={setSelectedPaymentMethodId}
              kitchenNote={effectiveKitchenNote}
              onKitchenNoteChange={handleKitchenNoteChange}
              subtotal={subtotal}
              discountValue={discountValue}
              vat={vat}
              total={total}
              shouldShowPaymentPanel={shouldShowPaymentPanel}
              netPaidAmount={netPaidAmount}
              settlementCurrencyCode={settlementCurrencyCode}
              settlementMinorUnitDigits={settlementMinorUnitDigits}
              remainingAmount={remainingAmount}
              isFullyPaid={isFullyPaid}
              preparationStarted={preparationStarted}
              canRequestCancelAfterKitchen={canRequestCancelAfterKitchen}
              canCancelClosedOrder={canCancelClosedOrder}
              nothingLeftToCancel={nothingLeftToCancel}

              canRequestCancel={canRequestCancel}
              openLifecycleModal={openLifecycleModal}
              lifecycleBlocker={lifecycleBlocker}
              cancelPermissionQuery={cancelPermissionQuery}
              onPayLater={continueServiceLater}
              paymentsViewPermissionQuery={paymentsViewPermissionQuery}
              canRefundPayments={canRefundPayments}
              openRefundModal={openRefundModal}
              kitchenReady={kitchenReady}
              startNewOrder={startNewOrder}
              onOpenPayment={openPaymentStep}
              readyKitchenTicketCount={readyKitchenTicketCount}
              kitchenTickets={kitchenTickets}
              closeBlockers={closeBlockers}
              canCloseOrder={canCloseOrder}
              onOpenCloseOrder={() => setModal("closeOrder")}
              hasOpenShift={hasOpenShift}
              canConfirmOrder={canConfirmOrder}
              confirmCurrentOrder={confirmCurrentOrder}
              goToPayment={goToPayment}
              onOpenShiftReport={() => setModal("shiftReport")}
              canEditDraftContext={canEditDraftContext}
              openCheck={
                isOpenCheck
                  ? {
                      sentLines,
                      canVoid: canVoidSentLines,
                      onVoid: (line) => {
                        setVoidError("");
                        setVoidTarget(line);
                      },
                      pendingCount: openCheckPendingCount,
                      canSend: canSendRound,
                      isSending: sendRoundMutation.isPending,
                      onSend: sendOpenCheckRound,
                      canPrintBill,
                      isPrintingBill: printBillMutation.isPending,
                      onPrintBill: () => printOpenCheckBill(false),
                    }
                  : null
              }
            />
          </OrderBottomSheet>
          </Fragment>
          )}

          {phase === "payment" && draftOrder && (
            <PaymentStep
              draftOrder={draftOrder}
              // Open check: the payment shows the whole check (sent rounds + new items), not only the editable new items.
              draftLines={isOpenCheck ? [...sentLines, ...displayDraftLines] : displayDraftLines}
              catalogCurrencyCode={catalogCurrencyCode}
              customer={effectiveCustomer}
              subtotal={subtotal}
              discountValue={discountValue}
              vat={vat}
              total={total}
              netPaidAmount={netPaidAmount}
              settlementCurrencyCode={settlementCurrencyCode}
              settlementMinorUnitDigits={settlementMinorUnitDigits}
              remainingAmount={remainingAmount}
              isCashSelected={isCashSelected}
              changeDueAmount={changeDueAmount}
              paymentsReceivePermissionQuery={paymentsReceivePermissionQuery}
              paymentMethodsQuery={paymentMethodsQuery}
              paymentMethods={paymentMethods}
              showAddPaymentMethod={showAddPaymentMethod}
              setShowAddPaymentMethod={setShowAddPaymentMethod}
              selectedPaymentMethod={selectedPaymentMethod}
              setSelectedPaymentMethodId={setSelectedPaymentMethodId}
              paymentAmountInput={paymentAmountInput}
              setPaymentAmountInput={setPaymentAmountInput}
              paymentAmount={paymentAmount}
              canReceivePayment={canReceivePayment}
              receiveCurrentPayment={receiveCurrentPayment}
              receivePaymentMutation={receivePaymentMutation}
              paymentsViewPermissionQuery={paymentsViewPermissionQuery}
              canRefundPayments={canRefundPayments}
              openRefundModal={openRefundModal}
              isLinePending={lineEditor.isLinePending}
              navigate={navigate}
              onBack={backToOrderFromPayment}
            />
          )}

          {phase === "complete" && draftOrder && clearanceIssue && (
            <ClearanceBanner
              key={clearanceIssue.invoiceId}
              companyId={currentCompanyId}
              branchId={currentBranchId}
              issue={clearanceIssue}
              onCleared={() => notify(t("pos.clearance.cleared"), "success")}
            />
          )}
          {phase === "complete" && draftOrder && complianceIssue && (
            <ComplianceIssueBanner
              key={complianceIssue.invoiceId}
              companyId={currentCompanyId}
              branchId={currentBranchId}
              issue={complianceIssue}
              onResolved={() => {
                setComplianceIssue(null);
                notify(t("pos.compliance.preparedReprint"), "success");
              }}
            />
          )}
          {phase === "complete" && draftOrder && (
            <CompleteStep
              companyId={currentCompanyId}
              branchId={currentBranchId}
              salesOrderId={draftSalesOrderId}
              draftOrder={draftOrder}
              total={total}
              settlementCurrencyCode={settlementCurrencyCode}
              settlementMinorUnitDigits={settlementMinorUnitDigits}
              kitchenTickets={kitchenTickets}
              readyKitchenTicketCount={readyKitchenTicketCount}
              kitchenReady={kitchenReady}
              closePermissionQuery={closePermissionQuery}
              onOpenCloseOrder={() => setModal("closeOrder")}
              startNewOrder={startNewOrder}
              onBack={() => setPhase("order")}
            />
          )}
          </div>
        </PosOperationalGate>

        {toast && (
          // Errors persist until the cashier explicitly closes them (see notify() above) — a
          // problem that needs their attention can never silently disappear on its own. Success
          // confirmations still auto-dismiss, but keep the same close button for anyone who wants
          // it gone sooner. `left-1/2 -translate-x-1/2` is a pure centering trick (not directional
          // content), so it stays physical rather than logical -- it centers correctly either way.
          <div
            role="alert"
            className={`fixed bottom-5 left-1/2 z-[110] flex w-[calc(100%-2.5rem)] max-w-md -translate-x-1/2 items-start gap-3 rounded-pos-lg border-2 bg-pos-card px-4 py-3 text-pos-text shadow-2xl ${
              toast.tone === "success" ? "border-pos-action/50" : "border-pos-danger/60"
            }`}
          >
            <span
              className={`mt-0.5 shrink-0 ${toast.tone === "success" ? "text-pos-action-text" : "text-pos-danger-text"}`}
            >
              {toast.tone === "success" ? <CheckCircle2 size={20} /> : <CircleAlert size={20} />}
            </span>
            <span className="pos-fs-name min-w-0 flex-1 font-bold leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label={t("pos.dismiss")}
              className="shrink-0 rounded-pos p-1 text-pos-muted transition"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {modal === "lineRefund" && draftSalesOrderId && (
          <LineRefundDialog
            companyId={currentCompanyId}
            branchId={currentBranchId}
            salesOrderId={draftSalesOrderId}
            preferredPaymentId={refundDraft?.payment?.salesOrderPaymentId || null}
            posShiftId={openShiftId}
            posTerminalId={currentPosTerminalId || null}
            reasons={refundReasonsQuery.data}
            reasonsLoading={refundReasonsQuery.isLoading}
            canRefundDirectly={paymentsRefundPermissionQuery.hasPermission}
            onClose={() => {
              setRefundDraft(null);
              setModal(null);
            }}
            onNoInvoice={() => setModal("refundPayment")}
            onDone={handleLineRefundDone}
          />
        )}

        <OrderDialogs
          modal={modal}
          setModal={setModal}
          selectedVariantProduct={selectedVariantProduct}
          setSelectedVariantProduct={setSelectedVariantProduct}
          selectVariantForDraft={selectVariantForDraft}
          catalogCurrencyCode={catalogCurrencyCode}
          selectedModifierVariant={selectedModifierVariant}
          setSelectedModifierVariant={setSelectedModifierVariant}
          modifierSelections={modifierSelections}
          setModifierSelections={setModifierSelections}
          toggleModifierOption={toggleModifierOption}
          selectedModifierOptionIds={selectedModifierOptionIds}
          modifierSelectionIsValid={modifierSelectionIsValid}
          canEditDraft={canEditDraft}
          isDraftMutationPending={isDraftMutationPending}
          addSellableVariant={addSellableVariant}
          pendingWeight={pendingWeight}
          modifierQuantities={modifierQuantities}
          onChangeModifierOptionQuantity={changeModifierOptionQuantity}
          onConfirmModifierDialog={confirmModifierDialog}
          discountInput={discountInput}
          setDiscountInput={setDiscountInput}
          discountType={discountType}
          setDiscountType={setDiscountType}
          discountPermissionQuery={discountPermissionQuery}
          applyDraftDiscount={applyDraftDiscount}
          discountReason={discountReason}
          setDiscountReason={setDiscountReason}
          discountApproval={
            discountApproval && discountApproval.salesOrderId === draftOrder?.salesOrderId
              ? discountApproval
              : null
          }
          isDiscountRequestPending={requestDiscountMutation.isPending}
          onRefreshDraft={() => draftDetailsQuery.refetch()}
          isRefreshingDraft={draftDetailsQuery.isFetching}
          refundDraft={refundDraft}
          setRefundDraft={setRefundDraft}
          paymentsRefundPermissionQuery={paymentsRefundPermissionQuery}
          refundPaymentMutation={refundPaymentMutation}
          refundCurrentPayment={refundCurrentPayment}
          pendingRefundApproval={pendingRefundApproval}
          setPendingRefundApproval={setPendingRefundApproval}
          refundApprovalDetailsQuery={refundApprovalDetailsQuery}
          managerPin={managerPin}
          setManagerPin={setManagerPin}
          approveRefundMutation={approveRefundMutation}
          approveRefundRequest={approveRefundRequest}
          draftOrder={draftOrder}
          total={total}
          settlementCurrencyCode={settlementCurrencyCode}
          settlementMinorUnitDigits={settlementMinorUnitDigits}
          effectiveOrderType={effectiveOrderType}
          selectedRestaurantTable={selectedRestaurantTable}
          kitchenTickets={kitchenTickets}
          readyKitchenTicketCount={readyKitchenTicketCount}
          canCloseOrder={canCloseOrder}
          closeCurrentOrder={closeCurrentOrder}
          lifecycleDraft={lifecycleDraft}
          setLifecycleDraft={setLifecycleDraft}
          netPaidAmount={netPaidAmount}
          preparationStarted={preparationStarted}
          canRequestCancel={canRequestCancel}
          runLifecycleAction={runLifecycleAction}
        />

        {cancelAfterKitchenOpen && loadedOrder && (
          <CancelAfterKitchenDialog
            lines={cancelableLines}
            reasons={cancelReasonsQuery.data}
            approvers={cancelApproversQuery.data}
            isLoading={cancelReasonsQuery.isLoading || cancelApproversQuery.isLoading}
            preview={cancelPreviewQuery.data}
            isPreviewing={cancelPreviewQuery.isFetching}
            previewError={cancelPreviewQuery.error ? openCheckErrorText(cancelPreviewQuery.error, t) : ""}
            hasOpenShift={Boolean(openShiftId)}
            formatAmount={(amount) => formatMoney(amount, settlementCurrencyCode, settlementMinorUnitDigits)}
            isSubmitting={cancelAfterKitchenMutation.isPending}
            error={cancelAfterKitchenError}
            onSelectionChange={setCancelSelection}
            onSubmit={submitCancelAfterKitchen}
            onClose={() => {
              setCancelAfterKitchenOpen(false);
              setCancelSelection(null);
              setCancelAfterKitchenError("");
            }}
          />
        )}

        {voidTarget && (
          <VoidSentLineDialog

            line={voidTarget}
            reasons={voidReasonsQuery.data}
            approvers={voidApproversQuery.data}
            isLoading={voidReasonsQuery.isLoading || voidApproversQuery.isLoading}
            isSubmitting={voidLineMutation.isPending}
            error={voidError}
            onSubmit={submitVoid}
            onClose={() => {
              setVoidTarget(null);
              setVoidError("");
            }}
          />
        )}

        {sendFirstFor && (
          <PosModal title={t("pos.openCheck.sendFirstTitle")} onClose={() => setSendFirstFor(null)}>
            <p className="mb-4 text-sm">{t("pos.openCheck.sendFirstBody", { count: openCheckPendingCount })}</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setSendFirstFor(null)} className="h-12 flex-1 rounded-xl border border-pos-border font-bold">
                {t("common.cancel")}
              </button>
              <button type="button" onClick={confirmSendFirst} className="h-12 flex-1 rounded-xl bg-pos-primary-strong font-bold text-white">
                {sendFirstFor === "pay" ? t("pos.openCheck.sendAndPay") : t("pos.openCheck.sendAndPrint")}
              </button>
            </div>
          </PosModal>
        )}

        {allVoidedPrompt && (
          <PosModal title={t("pos.openCheck.allVoidedTitle")} onClose={() => setAllVoidedPrompt(false)}>
            <p className="mb-4 text-sm">{t("pos.openCheck.allVoidedBody")}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAllVoidedPrompt(false)}
                disabled={cancelSalesOrderMutation.isPending}
                className="h-12 flex-1 rounded-xl border border-pos-border font-bold disabled:opacity-50"
              >
                {t("pos.openCheck.allVoidedKeep")}
              </button>
              <button
                type="button"
                onClick={cancelFullyVoidedCheck}
                disabled={cancelSalesOrderMutation.isPending}
                className="h-12 flex-1 rounded-xl bg-pos-danger font-bold text-white disabled:opacity-50"
              >
                {t("pos.openCheck.allVoidedCancel")}
              </button>
            </div>
          </PosModal>
        )}

        {modal === "retrieve" && (
          <OrderRetrievalModal
            currentCompanyId={currentCompanyId}
            currentBranchId={currentBranchId}
            restaurantTableId={retrieveTableId}
            onClose={() => {
              setModal(null);
              setRetrieveTableId(null);
            }}
            onSelectOrder={retrieveOrder}
            activatingOrderId={retrievingOrderId}
          />
        )}

        {modal === "shiftReport" && openShiftQuery.data && (
          <PosShiftReport
            shift={openShiftQuery.data}
            companyId={currentCompanyId}
            branchId={currentBranchId}
            cashierName={currentCashierName}
            onClose={() => setModal(null)}
          />
        )}

        {modal === "zReport" && zReportShiftId && zReportEnabled && (
          <ShiftReportDialog
            posShiftId={zReportShiftId}
            companyId={currentCompanyId}
            branchId={currentBranchId}
            autoPrint
            onClose={() => {
              setModal(null);
              setZReportShiftId(null);
            }}
          />
        )}

        <ShiftDialogs
          modal={modal}
          setModal={setModal}
          cashMovementDraft={cashMovementDraft}
          setCashMovementDraft={setCashMovementDraft}
          expectedCashAmount={expectedCashAmount}
          shiftCurrencyCode={shiftCurrencyCode}
          shiftMinorUnitDigits={shiftMinorUnitDigits}
          openShiftId={openShiftId}
          cashDrawerPermissionQuery={cashDrawerPermissionQuery}
          cashMovementAmount={cashMovementAmount}
          canSubmitCashMovement={canSubmitCashMovement}
          submitCashMovement={submitCashMovement}
          recentCashMovements={recentCashMovements}
          openShiftQuery={openShiftQuery}
          currentPosTerminalId={currentPosTerminalId}
          variancePreview={variancePreview}
          countedCashInput={countedCashInput}
          setCountedCashInput={setCountedCashInput}
          countedCash={countedCash}
          closingNoteInput={closingNoteInput}
          setClosingNoteInput={setClosingNoteInput}
          hasOpenShift={hasOpenShift}
          closeShiftPermissionQuery={closeShiftPermissionQuery}
          lastClosedShift={lastClosedShift}
          closeCurrentShift={closeCurrentShift}
          canCloseShift={canCloseShift}
          closeShiftMutation={closeShiftMutation}
          cashierName={currentCashierName}
        />

        <PosMiscDialogs
          modal={modal}
          setModal={setModal}
          currentCompanyId={currentCompanyId}
          canViewCustomers={customersViewPermissionQuery.hasPermission}
          canManageCustomers={customersManagePermissionQuery.hasPermission}
          onSelectCustomer={assignCustomerToOrder}
        />

        {modal === "editQuantity" && quantityKeypadTarget && (
          <NumericKeypadModal
            title={quantityKeypadTarget.isByWeight ? "تعديل الوزن" : "تعديل الكمية"}
            initialValue={String(quantityKeypadTarget.initialValue)}
            allowDecimal={quantityKeypadTarget.isByWeight}
            maxDecimalPlaces={quantityKeypadTarget.isByWeight ? 4 : 2}
            unitLabel={quantityKeypadTarget.isByWeight ? quantityKeypadTarget.unitSymbol : undefined}
            confirmLabel="تحديث"
            onCancel={() => {
              setModal(null);
              setQuantityKeypadTarget(null);
            }}
            onConfirm={(value) => {
              const nextQuantity = Number(value);
              // A single one-shot delta computed from the two already-known exact values (next
              // minus the line's current quantity), sent as one commit -- never a sequence of
              // repeated +1/-1 steps, so there's no room for the floating-point accumulation a
              // real stepper loop could introduce. lineEditor.changeQuantity adds this delta back
              // onto the SAME current value to produce the request's absolute quantity, so this
              // reproduces `nextQuantity` exactly, fractional weight included.
              if (Number.isFinite(nextQuantity) && nextQuantity > 0) {
                const delta = nextQuantity - Number(quantityKeypadTarget.initialValue);
                if (delta !== 0) {
                  changeQty(quantityKeypadTarget.lineId, delta);
                }
              }
              setModal(null);
              setQuantityKeypadTarget(null);
            }}
          />
        )}

        {modal === "weightEntry" && weightEntryVariant && (
          <NumericKeypadModal
            title={`${weightEntryVariant.productName}${weightEntryVariant.variantName && weightEntryVariant.variantName !== weightEntryVariant.productName ? ` - ${weightEntryVariant.variantName}` : ""} — ${formatMoney(weightEntryVariant.unitPrice, catalogCurrencyCode, 2)} / ${weightEntryVariant.salesUnitOfMeasure?.symbol ?? ""}`}
            allowDecimal
            maxDecimalPlaces={4}
            unitLabel={weightEntryVariant.salesUnitOfMeasure?.symbol}
            confirmLabel="تحديد الوزن"
            onCancel={() => {
              setModal(null);
              setWeightEntryVariant(null);
            }}
            onConfirm={confirmWeightEntry}
          >
            {({ setValue }) => (
              <>
                {/* Phase F.4: the real Edge Agent bridge and the Phase F.2 development
                    simulator are deliberately independent -- each is gated by its own env flag
                    and renders its own panel; neither affects the other's state or configuration. */}
                {scaleBridgeEnabled && (
                  <ScaleBridgePanel
                    bridgeState={scaleBridgeState}
                    targetUnit={weightEntryVariant.salesUnitOfMeasure?.code}
                    onApply={(value) => {
                      // Remembered so confirmWeightEntry can record WeightSource = ScaleBridge
                      // when this exact reading is what gets confirmed.
                      bridgeAppliedWeightRef.current = value;
                      setValue(String(value));
                    }}
                  />
                )}
                {scaleSimulatorEnabled && (
                  <ScaleSimulatorPanel
                    simulator={scaleSimulator}
                    // .code ("KG"/"G"), not .symbol ("kg") -- matches the catalog's own unit
                    // code convention and the simulator's own sample-unit values exactly, so the
                    // conversion check never relies on code/symbol happening to differ only by
                    // letter case.
                    targetUnit={weightEntryVariant.salesUnitOfMeasure?.code}
                    onApply={(value) => {
                      // A simulated reading is not a real device: it is recorded as Manual.
                      bridgeAppliedWeightRef.current = null;
                      setValue(String(value));
                    }}
                  />
                )}
              </>
            )}
          </NumericKeypadModal>
        )}

        {modal === "scaleLabelDuplicate" && duplicateScaleLabel && (
          <ScaleLabelDuplicateDialog
            barcode={duplicateScaleLabel.barcode}
            onConfirm={confirmDuplicateScaleLabel}
            onCancel={cancelDuplicateScaleLabel}
          />
        )}
      </main>
    </AppLayout>
  );
}
