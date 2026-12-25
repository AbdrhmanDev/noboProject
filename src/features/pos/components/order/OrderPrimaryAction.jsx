import { Ban, Check, CircleCheckBig, Plus, WalletCards } from "lucide-react";
import { formatMoney } from "../../../../shared/utils/formatters";
import { useI18n } from "../../../../i18n/I18nContext";

import { ShortcutHint } from "../../../shortcuts/components/ShortcutHint";
import { getOrderPrimaryAction } from "./getOrderPrimaryAction";

export function OrderPrimaryAction({
  isClosedOrder,
  isCancelledOrder,
  isConfirmedOrder,
  isFullyPaid,
  kitchenReady,
  draftOrder,
  startNewOrder,
  onOpenPayment,
  remainingAmount,
  settlementCurrencyCode,
  settlementMinorUnitDigits,
  readyKitchenTicketCount,
  kitchenTickets,
  closeBlockers,
  canCloseOrder,
  onOpenCloseOrder,
  hasOpenShift,
  canConfirmOrder,
  confirmCurrentOrder,
  goToPayment,
  orderType,
  total,
  catalogCurrencyCode,
  onPayLater,
}) {
  const { t } = useI18n();
  // `getOrderPrimaryAction` decides eligibility (`disabled`) — the branches
  // below only pick a label/icon for the SAME `kind` it returned, they never
  // re-derive whether the action is allowed.
  const primaryAction = getOrderPrimaryAction({
    isClosedOrder,
    isCancelledOrder,
    isConfirmedOrder,
    isFullyPaid,
    kitchenReady,
    canCloseOrder,
    canConfirmOrder,
    hasOpenShift,
    startNewOrder,
    onOpenPayment,
    onOpenCloseOrder,
    goToPayment,
  });

  if (isClosedOrder || isCancelledOrder) {
    return (
      <button
        type="button"
        onClick={primaryAction.run}
        className="pos-fs-base flex h-14 w-full items-center justify-center gap-2 rounded-xl text-[17px] bg-pos-primary-strong font-bold text-white transition"
      >
        {isClosedOrder ? <CircleCheckBig size={18} /> : <Ban size={18} />}
        {isClosedOrder
          ? t("pos.action.closedNew")
          : draftOrder?.cancellationKind === "PreparedVoid"
            ? t("pos.action.preparedVoidNew")
            : t("pos.action.cancelledNew")}
        <Plus size={16} />
        {t("pos.action.newOrder")}
        <ShortcutHint action="pos.confirm" className="ms-1" />
      </button>
    );
  }

  if (isConfirmedOrder && !isFullyPaid) {
    // Payment timing is flexible for Dine-In — the order is already
    // confirmed and unpaid at this point (nothing forced payment to open),
    // so this is genuinely just "Pay Now" vs "keep serving and pay later",
    // never a paymentTiming/payLater flag. "Later" makes that explicit
    // instead of leaving it implicit. It sends what is not sent yet and goes back to a clean POS (onPayLater); the check stays open on
    // its table -- it used to open the order history instead (dev bug 2026-12-25).
    return (
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={primaryAction.run}
          className="pos-fs-base flex h-14 w-full items-center justify-center gap-2 rounded-xl text-[17px] bg-pos-action font-bold text-pos-on-action transition"
        >
          <WalletCards size={19} />
          {t("pos.action.payNow")} · <span className="pos-num">{formatMoney(remainingAmount, settlementCurrencyCode, settlementMinorUnitDigits)}</span>
          <ShortcutHint action="pos.confirm" className="ms-1" />
        </button>
        {orderType === "DineIn" && onPayLater && (
          <button
            type="button"
            onClick={onPayLater}
            className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg text-xs font-bold text-muted transition"
          >
            {t("pos.action.payLater")}
          </button>
        )}
      </div>
    );
  }

  if (isConfirmedOrder && !kitchenReady) {
    return (
      <div className="space-y-2">
        <div className="rounded-pos border border-pos-action/40 bg-pos-action-tint px-3 py-2 text-xs text-pos-action-text">
          <div className="font-bold">{t("pos.action.paymentComplete")}</div>
          <div className="mt-0.5 text-[10px] text-pos-muted">
            {t("pos.action.sentToKitchen", { ready: readyKitchenTicketCount, total: kitchenTickets.length })}
          </div>
        </div>
        <button
          type="button"
          onClick={primaryAction.run}
          className="pos-fs-base flex h-14 w-full items-center justify-center gap-2 rounded-xl text-[17px] bg-pos-primary-strong font-bold text-white transition"
        >
          <Plus size={18} />
          {t("pos.action.newOrder")}
          <ShortcutHint action="pos.confirm" className="ms-1" />
        </button>
      </div>
    );
  }

  if (isConfirmedOrder) {
    return (
      <div className="space-y-2">
        {closeBlockers.length > 0 && (
          <div className="rounded-pos border border-pos-warning bg-pos-warning-tint px-3 py-2 text-[10px] leading-4 text-pos-warning-text">
            {closeBlockers[0]}
          </div>
        )}
        <button
          type="button"
          disabled={primaryAction.disabled}
          onClick={primaryAction.run}
          className="pos-fs-base flex h-14 w-full items-center justify-center gap-2 rounded-xl text-[17px] bg-pos-action font-bold text-pos-on-action transition disabled:cursor-not-allowed disabled:opacity-50"
        >
          <CircleCheckBig size={19} />
          {t("pos.action.closeOrder")}
          <ShortcutHint action="pos.confirm" className="ms-1" />
        </button>
      </div>
    );
  }

  // Draft, every order type: primary action always moves straight to
  // Payment (goToPayment, a local phase change — nothing is confirmed yet),
  // so Order → Payment → Edit Order → Payment works before any real payment
  // is recorded, DineIn included. DineIn's genuine "confirm now, pay later"
  // need — send the order to the kitchen without going through Payment at
  // all right now — stays available as its own explicit, clearly-separate
  // action underneath, exactly like the existing post-confirm "Pay Later"
  // affordance below.
  return (
    <div className="space-y-1.5">
      <button
        type="button"
        disabled={primaryAction.disabled}
        onClick={primaryAction.run}
        className="pos-fs-base flex h-14 w-full items-center justify-center gap-2 rounded-xl text-[17px] bg-pos-action font-bold text-pos-on-action transition disabled:cursor-not-allowed disabled:opacity-50"
      >
        <WalletCards size={19} />
        {t("pos.action.payment")} · <span className="pos-num">{formatMoney(total, catalogCurrencyCode, 2)}</span>
        <ShortcutHint action="pos.confirm" className="ms-1" />
      </button>
      {orderType === "DineIn" && (
        <button
          type="button"
          disabled={primaryAction.disabled}
          onClick={onPayLater ?? confirmCurrentOrder}
          className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg text-xs font-bold text-muted transition disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Check size={13} />
          {t("pos.action.confirmPayLater")}
        </button>
      )}
    </div>
  );
}
