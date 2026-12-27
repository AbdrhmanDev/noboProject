import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../i18n/I18nContext", () => ({ useI18n: () => ({ t: (key) => key, lang: "en", dir: "ltr" }) }));
vi.mock("../../../shortcuts/useShortcuts", () => ({ useShortcutScope: () => {} }));

import { OrderSecondaryActions } from "./OrderSecondaryActions";

afterEach(cleanup);

const base = {
  isClosedOrder: true,
  isCancelledOrder: false,
  draftOrder: { salesOrderId: "o1", status: "Closed", payments: [] },
  preparationStarted: true,
  canRequestCancelAfterKitchen: true,
  canRequestCancel: false,
  lifecycleBlocker: "",
  cancelPermissionQuery: { hasPermission: true },
  shouldShowPaymentPanel: false,
  paymentsViewPermissionQuery: { hasPermission: true },
};

const openMore = () => fireEvent.click(screen.getByLabelText("pos.quick.moreActions"));

describe("order secondary actions: cancel after the kitchen started", () => {
  it("a closed invoiced order whose kitchen started shows the button, and it opens the cancel-after-kitchen step", () => {
    const openLifecycleModal = vi.fn();
    render(<OrderSecondaryActions {...base} canCancelClosedOrder openLifecycleModal={openLifecycleModal} />);
    openMore();
    fireEvent.click(screen.getByText("pos.cart.preparedVoid"));
    expect(openLifecycleModal).toHaveBeenCalledWith("cancelAfterKitchen");
  });

  it("a closed order without an invoice (or with nothing to cancel) shows nothing", () => {
    const { container } = render(<OrderSecondaryActions {...base} canCancelClosedOrder={false} openLifecycleModal={vi.fn()} />);
    expect(container.textContent).not.toContain("pos.cart.preparedVoid");
    expect(screen.queryByLabelText("pos.quick.moreActions")).toBeNull();
  });

  it("an open order whose items were all refunded hides the button and says why", () => {
    render(<OrderSecondaryActions {...base} isClosedOrder={false} draftOrder={{ salesOrderId: "o1", status: "Confirmed", payments: [] }}
      canRequestCancelAfterKitchen={false} nothingLeftToCancel openLifecycleModal={vi.fn()} />);
    openMore();
    expect(screen.queryByText("pos.cart.preparedVoid")).toBeNull();
    expect(screen.getByTestId("cak-hint").textContent).toBe("pos.cak.nothingLeft");
  });
});
