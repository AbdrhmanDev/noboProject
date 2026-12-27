import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../i18n/I18nContext", () => ({ useI18n: () => ({ t: (key) => key, lang: "en", dir: "ltr" }) }));
vi.mock("../../../shortcuts/useShortcuts", () => ({ useShortcutScope: () => {} }));

import { CancelAfterKitchenDialog } from "./CancelAfterKitchenDialog";
import { cancelSelectionPayload } from "../../utils/openCheck";

afterEach(cleanup);

const lines = [
  { salesOrderLineId: "l1", lineNumber: 1, productName: "Burger", variantName: "Burger", quantity: 2, sellingMode: "PerUnit" },
  { salesOrderLineId: "l2", lineNumber: 2, productName: "Cola", variantName: "Large", quantity: 1, sellingMode: "PerUnit" },
];
const reasons = [
  { id: "r1", name: "Dropped", returnsToInventory: false, noteRequired: false },
  { id: "r2", name: "Other", returnsToInventory: true, noteRequired: true },
];
const approvers = [{ membershipId: "m1", displayName: "Mona" }];
const paidPreview = {
  invoiced: false, refundAmount: 40, payableAmount: 0, requiresOpenShift: true, managerNeedsRefundRight: true, orderCancelled: true, orderClosed: false,
  refunds: [
    { salesOrderPaymentId: "p2", methodName: "Card", methodKind: "Card", amount: 25 },
    { salesOrderPaymentId: "p1", methodName: "Cash", methodKind: "Cash", amount: 15 },
  ],
};

const renderDialog = (props = {}) => {
  const handlers = { onSubmit: vi.fn(), onSelectionChange: vi.fn(), onClose: vi.fn() };
  render(
    <CancelAfterKitchenDialog
      lines={lines}
      reasons={reasons}
      approvers={approvers}
      preview={paidPreview}
      hasOpenShift
      formatAmount={(amount) => amount.toFixed(2)}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
};
const confirmButton = () => screen.getByText("pos.cak.confirm").closest("button");
const fillApproval = () => {
  fireEvent.click(screen.getByText("Dropped"));
  fireEvent.change(document.querySelector("input[type=password]"), { target: { value: "1234" } });
};

describe("cancel after the kitchen started", () => {
  it("ticks every item in full: the request asks for everything (null); unticking or lowering sends just the picks", () => {
    const all = { l1: { checked: true, quantity: 2 }, l2: { checked: true, quantity: 1 } };
    expect(cancelSelectionPayload(lines, all)).toBeNull();
    expect(cancelSelectionPayload(lines, { ...all, l2: { checked: false, quantity: 1 } })).toEqual([{ salesOrderLineId: "l1", quantity: 2 }]);
    expect(cancelSelectionPayload(lines, { ...all, l1: { checked: true, quantity: 1 } })).toEqual([
      { salesOrderLineId: "l1", quantity: 1 },
      { salesOrderLineId: "l2", quantity: 1 },
    ]);
    expect(cancelSelectionPayload(lines, { l1: { checked: false, quantity: 2 }, l2: { checked: false, quantity: 1 } })).toEqual([]);
  });

  it("starts with every item ticked, asks the preview for the selection, and sends reason, manager and PIN", () => {
    const { onSubmit, onSelectionChange } = renderDialog();
    expect(screen.getAllByRole("checkbox").every((box) => box.checked)).toBe(true);
    expect(onSelectionChange).toHaveBeenLastCalledWith(null);
    expect(confirmButton().disabled).toBe(true);

    fireEvent.click(screen.getByLabelText("- Burger"));
    expect(onSelectionChange).toHaveBeenLastCalledWith([
      { salesOrderLineId: "l1", quantity: 1 },
      { salesOrderLineId: "l2", quantity: 1 },
    ]);
    fireEvent.click(screen.getAllByRole("checkbox")[1]);
    expect(onSelectionChange).toHaveBeenLastCalledWith([{ salesOrderLineId: "l1", quantity: 1 }]);

    fillApproval();
    expect(confirmButton().disabled).toBe(false);
    fireEvent.click(confirmButton());
    expect(onSubmit).toHaveBeenCalledWith({
      lines: [{ salesOrderLineId: "l1", quantity: 1 }], voidReasonId: "r1", note: null, managerMembershipId: "m1", managerPin: "1234",
    });
  });

  it("shows what goes back and by which methods before confirming, and that the order ends", () => {
    renderDialog();
    const summary = screen.getByTestId("cak-summary");
    expect(summary.textContent).toContain("pos.cak.refundTotal");
    expect(summary.textContent).toContain("40.00");
    expect(summary.textContent).toContain("Card25.00");
    expect(summary.textContent).toContain("Cash15.00");
    expect(summary.textContent).toContain("pos.cak.orderCancelled");
    expect(summary.textContent).toContain("pos.cak.managerRefundRight");
  });

  it("an invoiced order says a credit note is issued and the order closes", () => {
    renderDialog({ preview: { ...paidPreview, invoiced: true, orderCancelled: false, orderClosed: true, requiresOpenShift: false } });
    const summary = screen.getByTestId("cak-summary");
    expect(summary.textContent).toContain("pos.cak.creditNote");
    expect(summary.textContent).toContain("pos.cak.orderClosed");
  });

  it("cash back without an open shift, a preview error, a missing note or nothing picked keep confirm disabled", () => {
    renderDialog({ hasOpenShift: false });
    fillApproval();
    expect(screen.getByText("pos.cak.shiftNeeded")).toBeTruthy();
    expect(confirmButton().disabled).toBe(true);
    cleanup();

    renderDialog({ preview: undefined, previewError: "PIN wrong" });
    fillApproval();
    expect(screen.getByText("PIN wrong")).toBeTruthy();
    expect(confirmButton().disabled).toBe(true);
    cleanup();

    renderDialog();
    fireEvent.click(screen.getByText("Other"));
    fireEvent.change(document.querySelector("input[type=password]"), { target: { value: "1234" } });
    expect(confirmButton().disabled).toBe(true);                     // this reason needs a note
    fireEvent.change(screen.getByLabelText(/pos.openCheck.voidNote/), { target: { value: "spilled" } });
    expect(confirmButton().disabled).toBe(false);
    screen.getAllByRole("checkbox").forEach((box) => fireEvent.click(box));
    expect(screen.getByText("pos.cak.pickSomething")).toBeTruthy();
    expect(confirmButton().disabled).toBe(true);
  });

  it("no refund: says nothing goes back", () => {
    renderDialog({ preview: { ...paidPreview, refundAmount: 0, refunds: [], managerNeedsRefundRight: false, requiresOpenShift: false } });
    expect(screen.getByTestId("cak-summary").textContent).toContain("pos.cak.noRefund");
  });
});
