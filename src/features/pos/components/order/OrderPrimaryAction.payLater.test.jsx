import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Dev bug 2026-12-25 (BIZZA): "Pay later — continue service" on a dine-in check opened the order history (Retrieve Order). It now runs
// onPayLater (send / confirm, then a clean POS); the order history is never opened from here.
vi.mock("../../../../i18n/I18nContext", () => ({ useI18n: () => ({ t: (key) => key, lang: "en", dir: "ltr" }) }));
vi.mock("../../../shortcuts/components/ShortcutHint", () => ({ ShortcutHint: () => null }));

import { OrderPrimaryAction } from "./OrderPrimaryAction";

afterEach(cleanup);

const base = {
  isClosedOrder: false,
  isCancelledOrder: false,
  isFullyPaid: false,
  kitchenReady: false,
  draftOrder: { status: "Draft" },
  startNewOrder: vi.fn(),
  onOpenPayment: vi.fn(),
  remainingAmount: 30,
  settlementCurrencyCode: "SAR",
  settlementMinorUnitDigits: 2,
  readyKitchenTicketCount: 0,
  kitchenTickets: [],
  closeBlockers: [],
  canCloseOrder: false,
  onOpenCloseOrder: vi.fn(),
  hasOpenShift: true,
  canConfirmOrder: true,
  goToPayment: vi.fn(),
  orderType: "DineIn",
  total: 30,
  catalogCurrencyCode: "SAR",
};

describe("Pay later — continue service", () => {
  it("on a sent, unpaid dine-in check runs onPayLater, not the order history", () => {
    const onPayLater = vi.fn();
    const onOpenRetrieve = vi.fn();
    render(<OrderPrimaryAction {...base} isConfirmedOrder draftOrder={{ status: "Confirmed" }} onPayLater={onPayLater} onOpenRetrieve={onOpenRetrieve} />);

    fireEvent.click(screen.getByText("pos.action.payLater"));

    expect(onPayLater).toHaveBeenCalledTimes(1);
    expect(onOpenRetrieve).not.toHaveBeenCalled();
  });

  it("on a new dine-in order runs onPayLater (confirm = round 1, then a clean POS)", () => {
    const onPayLater = vi.fn();
    const confirmCurrentOrder = vi.fn();
    render(<OrderPrimaryAction {...base} isConfirmedOrder={false} onPayLater={onPayLater} confirmCurrentOrder={confirmCurrentOrder} />);

    fireEvent.click(screen.getByText("pos.action.confirmPayLater"));

    expect(onPayLater).toHaveBeenCalledTimes(1);
    expect(confirmCurrentOrder).not.toHaveBeenCalled();
  });

  it("is not offered for takeaway", () => {
    render(<OrderPrimaryAction {...base} orderType="Takeaway" isConfirmedOrder draftOrder={{ status: "Confirmed" }} onPayLater={vi.fn()} />);
    expect(screen.queryByText("pos.action.payLater")).toBeNull();
  });
});
