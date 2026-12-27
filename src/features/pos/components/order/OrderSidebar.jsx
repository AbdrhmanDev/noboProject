import { useI18n } from "../../../../i18n/I18nContext";
import { OrderHeader } from "./OrderHeader";
import { OrderLines } from "./OrderLines";
import { OrderSummary } from "./OrderSummary";
import { OrderSecondaryActions } from "./OrderSecondaryActions";
import { ReceiptText } from "lucide-react";
import { OrderPrimaryAction } from "./OrderPrimaryAction";
import { OpenCheckSentLines } from "../openCheck/OpenCheckSentLines";
import { OpenCheckActions } from "../openCheck/OpenCheckActions";

export function OrderSidebar({
  // OrderHeader
  navigate,
  draftLines,
  customer,
  onClearCustomer,
  onOpenCustomer,
  canViewCustomers,
  draftOrder,
  isCancelledOrder,
  isConfirmedOrder,
  isClosedOrder,
  orderType,
  orderTypes,
  canEditDraft,
  canEditDraftLines,
  isDraftMutationPending,
  handleOrderTypeChange,
  selectedRestaurantTable,
  restaurantPermissionQuery,
  seatingQuery,
  effectiveRestaurantTableId,
  handleTableSelect,
  mergeFeatureEnabled,
  canMergeTables,
  isMergePending,
  onMergeTable,
  currentCompanyId,
  currentBranchId,
  invalidateRestaurantSeating,
  // OrderLines
  catalogCurrencyCode,
  changeQty,
  removeDraftLine,
  isLinePending,
  selectedLineId,
  onSelectLine,
  onEditQuantity,
  modifierGroupsByVariantId,
  onChangeLineModifiers,
  onChangeLineNote,
  onChangeLineModifierSelections,
  sizeVariantsByVariantId,
  onChangeLineVariant,
  onAddLineInSize,
  // OrderSummary
  onOpenDiscount,
  paymentMethods,
  selectedPaymentMethod,
  onSelectPaymentMethod,
  kitchenNote,
  onKitchenNoteChange,
  subtotal,
  discountValue,
  vat,
  total,
  shouldShowPaymentPanel,
  netPaidAmount,
  settlementCurrencyCode,
  settlementMinorUnitDigits,
  remainingAmount,
  isFullyPaid,
  // OrderSecondaryActions
  preparationStarted,
  canRequestPreparedVoid,
  canCancelClosedOrder,
  canRequestCancel,
  openLifecycleModal,
  lifecycleBlocker,
  cancelPermissionQuery,
  voidPreparedPermissionQuery,
  onPayLater,
  paymentsViewPermissionQuery,
  canRefundPayments,
  openRefundModal,
  // OrderPrimaryAction
  kitchenReady,
  startNewOrder,
  onOpenPayment,
  readyKitchenTicketCount,
  kitchenTickets,
  closeBlockers,
  canCloseOrder,
  onOpenCloseOrder,
  hasOpenShift,
  canConfirmOrder,
  confirmCurrentOrder,
  goToPayment,
  onOpenShiftReport,
  // Open check (confirmed dine-in): the sent lines by round + send / pre-bill. Null otherwise.
  openCheck = null,
  // Type / table / customer stay editable only on a draft (an open check keeps them); defaults to canEditDraft.
  canEditDraftContext,
}) {
  const { t } = useI18n();
  return (
    // Body of OrderBottomSheet. Below md: one column that the sheet scrolls. From md up: two
    // columns filling the dialog -- the order (type, table, lines with their sizes and add-ons) on
    // one side with only the lines scrolling, and totals + actions + Pay on the other.
    <div className="flex flex-col p-3 md:grid md:h-full md:grid-cols-[minmax(0,1fr)_340px] md:p-0">
      <div className="flex min-h-0 flex-col md:px-5 md:pb-4 md:pt-5">
      <OrderHeader
        navigate={navigate}
        draftLines={draftLines}
        customer={customer}
        onClearCustomer={onClearCustomer}
        onOpenCustomer={onOpenCustomer}
        canViewCustomers={canViewCustomers}
        draftOrder={draftOrder}
        isCancelledOrder={isCancelledOrder}
        isConfirmedOrder={isConfirmedOrder}
        isClosedOrder={isClosedOrder}
        orderType={orderType}
        orderTypes={orderTypes}
        canEditDraft={canEditDraftContext ?? canEditDraft}
        isDraftMutationPending={isDraftMutationPending}
        handleOrderTypeChange={handleOrderTypeChange}
        selectedRestaurantTable={selectedRestaurantTable}
        restaurantPermissionQuery={restaurantPermissionQuery}
        seatingQuery={seatingQuery}
        effectiveRestaurantTableId={effectiveRestaurantTableId}
        handleTableSelect={handleTableSelect}
        mergeFeatureEnabled={mergeFeatureEnabled}
        canMergeTables={canMergeTables}
        isMergePending={isMergePending}
        onMergeTable={onMergeTable}
        currentCompanyId={currentCompanyId}
        currentBranchId={currentBranchId}
        invalidateRestaurantSeating={invalidateRestaurantSeating}
      />

      {openCheck && (
        <OpenCheckSentLines
          lines={openCheck.sentLines}
          currencyCode={settlementCurrencyCode}
          minorUnitDigits={settlementMinorUnitDigits}
          canVoid={openCheck.canVoid}
          onVoid={openCheck.onVoid}
        />
      )}

      <OrderLines
        emptyTitleKey={openCheck ? "pos.openCheck.newItems" : undefined}
        emptyHintKey={openCheck ? "pos.openCheck.newItemsHint" : undefined}
        draftLines={draftLines}
        draftOrder={draftOrder}
        catalogCurrencyCode={catalogCurrencyCode}
        canEditDraft={canEditDraftLines}
        isLinePending={isLinePending}
        changeQty={changeQty}
        removeDraftLine={removeDraftLine}
        selectedLineId={selectedLineId}
        onSelectLine={onSelectLine}
        onEditQuantity={onEditQuantity}
        modifierGroupsByVariantId={modifierGroupsByVariantId}
        onChangeLineModifiers={onChangeLineModifiers}
        onChangeLineNote={onChangeLineNote}
        onChangeLineModifierSelections={onChangeLineModifierSelections}
        sizeVariantsByVariantId={sizeVariantsByVariantId}
        onChangeLineVariant={onChangeLineVariant}
        onAddLineInSize={onAddLineInSize}
      />
      </div>

      <div className="flex min-h-0 flex-col scrollbar-none md:overflow-y-auto md:border-s md:border-pos-border md:bg-pos-bg/50 md:p-5 md:pt-20">
      <OrderSummary
        draftOrder={draftOrder}
        subtotal={subtotal}
        discountValue={discountValue}
        vat={vat}
        total={total}
        catalogCurrencyCode={catalogCurrencyCode}
        shouldShowPaymentPanel={shouldShowPaymentPanel}
        netPaidAmount={netPaidAmount}
        settlementCurrencyCode={settlementCurrencyCode}
        settlementMinorUnitDigits={settlementMinorUnitDigits}
        remainingAmount={remainingAmount}
        isFullyPaid={isFullyPaid}
      />

      <OrderSecondaryActions
        isClosedOrder={isClosedOrder}
        isCancelledOrder={isCancelledOrder}
        draftOrder={draftOrder}
        preparationStarted={preparationStarted}
        canRequestPreparedVoid={canRequestPreparedVoid}
        canCancelClosedOrder={canCancelClosedOrder}

        canRequestCancel={canRequestCancel}
        openLifecycleModal={openLifecycleModal}
        lifecycleBlocker={lifecycleBlocker}
        cancelPermissionQuery={cancelPermissionQuery}
        voidPreparedPermissionQuery={voidPreparedPermissionQuery}
        shouldShowPaymentPanel={shouldShowPaymentPanel}
        paymentsViewPermissionQuery={paymentsViewPermissionQuery}
        canRefundPayments={canRefundPayments}
        openRefundModal={openRefundModal}
        onOpenDiscount={onOpenDiscount}
        canEditDraft={canEditDraft}
        isDraftMutationPending={isDraftMutationPending}
        selectedLineId={selectedLineId}
        removeDraftLine={removeDraftLine}
        canEditDraftLines={canEditDraftLines}
        paymentMethods={paymentMethods}
        selectedPaymentMethod={selectedPaymentMethod}
        onSelectPaymentMethod={onSelectPaymentMethod}
        kitchenNote={kitchenNote}
        onKitchenNoteChange={onKitchenNoteChange}
      />

      <div className="mt-3 flex shrink-0 items-end gap-2 md:mt-auto md:pt-4">
        <div className="min-w-0 flex-1">
          {openCheck && (
            <OpenCheckActions
              pendingCount={openCheck.pendingCount}
              canSend={openCheck.canSend}
              isSending={openCheck.isSending}
              onSend={openCheck.onSend}
              canPrintBill={openCheck.canPrintBill}
              isPrintingBill={openCheck.isPrintingBill}
              onPrintBill={openCheck.onPrintBill}
            />
          )}
          <OrderPrimaryAction
            isClosedOrder={isClosedOrder}
            isCancelledOrder={isCancelledOrder}
            isConfirmedOrder={isConfirmedOrder}
            isFullyPaid={isFullyPaid}
            kitchenReady={kitchenReady}
            draftOrder={draftOrder}
            startNewOrder={startNewOrder}
            onOpenPayment={onOpenPayment}
            remainingAmount={remainingAmount}
            settlementCurrencyCode={settlementCurrencyCode}
            settlementMinorUnitDigits={settlementMinorUnitDigits}
            readyKitchenTicketCount={readyKitchenTicketCount}
            kitchenTickets={kitchenTickets}
            closeBlockers={closeBlockers}
            canCloseOrder={canCloseOrder}
            onOpenCloseOrder={onOpenCloseOrder}
            hasOpenShift={hasOpenShift}
            canConfirmOrder={canConfirmOrder}
            confirmCurrentOrder={confirmCurrentOrder}
            goToPayment={goToPayment}
            orderType={orderType}
            total={total}
            catalogCurrencyCode={catalogCurrencyCode}
            onPayLater={onPayLater}
          />
        </div>
        {hasOpenShift && onOpenShiftReport && (
          <button
            type="button"
            onClick={onOpenShiftReport}
            aria-label={t("pos.quick.zReport")}
            title={t("pos.quick.zReport")}
            className="grid h-14 w-14 shrink-0 place-items-center rounded-xl border border-pos-border bg-pos-card text-pos-muted transition"
          >
            <ReceiptText size={20} />
          </button>
        )}
      </div>
      </div>
    </div>
  );
}
