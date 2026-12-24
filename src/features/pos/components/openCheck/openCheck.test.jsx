import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../i18n/I18nContext", () => ({ useI18n: () => ({ t: (key) => key, lang: "en", dir: "ltr" }) }));
vi.mock("../../../shortcuts/useShortcuts", () => ({ useShortcutScope: () => {} }));

import { OpenCheckSentLines } from "./OpenCheckSentLines";
import { OpenCheckActions } from "./OpenCheckActions";
import { VoidSentLineDialog } from "./VoidSentLineDialog";
import { sentLinesOf, toEditableOrder } from "../../utils/openCheck";

afterEach(cleanup);

const line = (id, round, quantity = 2, extra = {}) => ({
  salesOrderLineId: id,
  lineNumber: Number(id.replace(/\D/g, "")) || 1,
  productName: "Burger",
  variantName: "Regular",
  quantity,
  roundNumber: round,
  voidedQuantity: 0,
  modifiers: [],
  sellingMode: "PerUnit",
  discountedAmount: 20,
  ...extra,
});

const check = { status: "Confirmed", fulfillmentType: "DineIn", lines: [line("l1", 1), line("l2", null), line("l3", 2)] };

describe("open check: editable view", () => {
  it("edits only the lines not sent yet, and lists the sent ones by round", () => {
    expect(toEditableOrder(check).lines.map((l) => l.salesOrderLineId)).toEqual(["l2"]);
    expect(sentLinesOf(check).map((l) => l.salesOrderLineId)).toEqual(["l1", "l3"]);
  });

  it("leaves a draft and a takeaway order as they are", () => {
    const draft = { ...check, status: "Draft" };
    const takeaway = { ...check, fulfillmentType: "Takeaway" };
    expect(toEditableOrder(draft)).toBe(draft);
    expect(toEditableOrder(takeaway)).toBe(takeaway);
    expect(sentLinesOf(draft)).toEqual([]);
    expect(toEditableOrder(null)).toBeNull();
  });
});

describe("open check: sent lines", () => {
  it("groups by round, shows what was voided, and offers a void only when allowed and something is left", () => {
    const onVoid = vi.fn();
    render(
      <OpenCheckSentLines
        lines={[line("l1", 1), line("l3", 2, 1, { voidedQuantity: 1 }), line("l4", 2, 0, { voidedQuantity: 2 })]}
        currencyCode="SAR"
        canVoid
        onVoid={onVoid}
      />,
    );
    expect(screen.getAllByText("pos.openCheck.round")).toHaveLength(2);
    expect(screen.getAllByText("pos.openCheck.voided")).toHaveLength(2);
    const buttons = screen.getAllByLabelText("pos.openCheck.voidItem");
    expect(buttons).toHaveLength(2); // the line voided down to 0 has none
    fireEvent.click(buttons[0]);
    expect(onVoid).toHaveBeenCalledWith(expect.objectContaining({ salesOrderLineId: "l1" }));
  });

  it("offers no void without the permission", () => {
    render(<OpenCheckSentLines lines={[line("l1", 1)]} currencyCode="SAR" canVoid={false} onVoid={vi.fn()} />);
    expect(screen.queryByLabelText("pos.openCheck.voidItem")).toBeNull();
  });
});

describe("open check: actions", () => {
  it("shows send only with new items, and the pre-bill when allowed", () => {
    const onSend = vi.fn();
    const onPrintBill = vi.fn();
    const { rerender } = render(<OpenCheckActions pendingCount={2} canSend onSend={onSend} canPrintBill onPrintBill={onPrintBill} />);
    fireEvent.click(screen.getByText("pos.openCheck.send"));
    fireEvent.click(screen.getByText("pos.openCheck.printBill"));
    expect(onSend).toHaveBeenCalled();
    expect(onPrintBill).toHaveBeenCalled();

    rerender(<OpenCheckActions pendingCount={0} canSend={false} onSend={onSend} canPrintBill={false} onPrintBill={onPrintBill} />);
    expect(screen.queryByText("pos.openCheck.send")).toBeNull();
    expect(screen.queryByText("pos.openCheck.printBill")).toBeNull();
  });
});

describe("open check: void dialog", () => {
  const reasons = [
    { id: "r1", name: "Changed mind", returnsToInventory: true, noteRequired: false },
    { id: "r2", name: "Wrong item", returnsToInventory: false, noteRequired: true },
  ];
  const approvers = [{ membershipId: "m1", displayName: "Mona" }];

  it("needs a reason, the note the reason asks for, a manager and a PIN, then sends them", () => {
    const onSubmit = vi.fn();
    render(<VoidSentLineDialog line={line("l1", 1, 3)} reasons={reasons} approvers={approvers} onSubmit={onSubmit} onClose={vi.fn()} />);
    const submit = screen.getAllByText("pos.openCheck.voidConfirm").find((el) => el.tagName === "BUTTON");
    expect(submit.disabled).toBe(true);

    fireEvent.click(screen.getByText("Wrong item"));
    fireEvent.change(document.querySelector("input[type=password]"), { target: { value: "1234" } });
    expect(submit.disabled).toBe(true); // the note is required for this reason

    fireEvent.change(screen.getByLabelText(/pos.openCheck.voidNote/), { target: { value: "  dropped  " } });
    fireEvent.click(screen.getByLabelText("+"));
    expect(submit.disabled).toBe(false);
    fireEvent.click(submit);

    expect(onSubmit).toHaveBeenCalledWith({ quantity: 2, voidReasonId: "r2", note: "dropped", managerMembershipId: "m1", managerPin: "1234" });
  });

  it("never voids more than was sent", () => {
    render(<VoidSentLineDialog line={line("l1", 1, 1)} reasons={reasons} approvers={approvers} onSubmit={vi.fn()} onClose={vi.fn()} />);
    fireEvent.click(screen.getByLabelText("+"));
    fireEvent.click(screen.getByLabelText("+"));
    expect(screen.getAllByText("1").length).toBeGreaterThan(0);
  });
});
