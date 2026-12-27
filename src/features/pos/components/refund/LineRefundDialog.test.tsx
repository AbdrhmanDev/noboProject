import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

// Phase 2c -- refund by lines: the cashier picks items/quantities, the amount comes from the server (read-only), "refund everything" picks all
// that remains, and the request names exactly the chosen lines.
const api = vi.hoisted(() => ({
  getRefundableLines: vi.fn(),
  previewLineRefund: vi.fn(),
  refundOrderLines: vi.fn(),
}));
vi.mock("../../../payments/api/paymentsApi", () => api);
vi.mock("../../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key: string, vars?: Record<string, unknown>) => (vars ? `${key} ${JSON.stringify(vars)}` : key) }),
}));
vi.mock("../PosModal", () => ({ PosModal: ({ children }: { children: ReactNode }) => <div>{children}</div> }));

import { LineRefundDialog } from "./LineRefundDialog";

const lines = [
  { originalInvoiceLineId: "burger", lineNumber: 1, productName: "Burger", variantName: "Double", quantity: 1, creditedQuantity: 0, reservedQuantity: 0, remainingQuantity: 1, lineGrossAmount: 19 },
  { originalInvoiceLineId: "pepsi", lineNumber: 2, productName: "Pepsi", variantName: "Pepsi", quantity: 1, creditedQuantity: 0, reservedQuantity: 0, remainingQuantity: 1, lineGrossAmount: 3 },
];

// The company's void reasons (owner decision 2026-12-27: an item refund uses them, the reason decides the stock).
const reasons = [
  { id: "back", name: "رجع سليم", returnsToInventory: true, noteRequired: false },
  { id: "other", name: "أخرى", returnsToInventory: false, noteRequired: true },
];

function renderDialog(props: Record<string, unknown> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const onDone = vi.fn();
  const onNoInvoice = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <LineRefundDialog companyId="c" branchId="b" salesOrderId="o" preferredPaymentId="pay-1" posShiftId="shift" posTerminalId="till-1" canRefundDirectly reasons={reasons} reasonsLoading={false}
        onClose={() => {}} onNoInvoice={onNoInvoice} onDone={onDone} {...props} />
    </QueryClientProvider>,
  );
  return { onDone, onNoInvoice };
}

describe("refund by lines dialog", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("refunds exactly the chosen item, with the amount computed by the server and never typed", async () => {
    api.getRefundableLines.mockResolvedValue({ hasInvoice: true, invoiceNumber: "INV-000002", currencyCode: "SAR", currencyMinorUnitDigits: 2, netPaidAmount: 22, lines, payments: [] });
    api.previewLineRefund.mockResolvedValue({ lines: [], netAmount: 2.61, taxAmount: 0.39, grossAmount: 3, roundingDifference: 0, refundAmount: 3, currencyCode: "SAR", allocations: [], requiresOpenShift: true });
    api.refundOrderLines.mockResolvedValue({ outcome: "Refunded", creditNoteNumber: "INV-000005", refundAmount: 3, roundingDifference: 0, allocations: [], approval: null });
    const { onDone } = renderDialog();

    await waitFor(() => expect(screen.getByText("Pepsi")).toBeTruthy());
    expect(screen.queryByRole("spinbutton")).toBeNull();                       // no amount field to type into
    fireEvent.click(screen.getAllByLabelText("pos.lineRefund.more")[1]);       // Pepsi x1

    await waitFor(() => expect(screen.getByTestId("refund-amount").textContent).toContain("3"));
    expect(api.previewLineRefund).toHaveBeenLastCalledWith("c", "b", "o", [{ originalInvoiceLineId: "pepsi", quantity: 1 }], "pay-1");

    expect(screen.getByText(/pos.lineRefund.confirm /).closest("button")?.disabled).toBe(true);   // no reason picked yet
    fireEvent.click(screen.getByText("رجع سليم"));
    fireEvent.click(screen.getByText(/pos.lineRefund.confirm /));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    const [, , , key, payload] = api.refundOrderLines.mock.calls[0];
    expect(key).toMatch(/^line-refund-/);
    expect(payload).toEqual({
      lines: [{ originalInvoiceLineId: "pepsi", quantity: 1 }], preferredPaymentId: "pay-1", posShiftId: "shift", voidReasonId: "back", note: null, posTerminalId: "till-1",
    });
  });

  it("'refund everything' chooses all that remains, and an approval outcome is handed back", async () => {
    api.getRefundableLines.mockResolvedValue({ hasInvoice: true, invoiceNumber: "INV-000002", currencyCode: "SAR", currencyMinorUnitDigits: 2, netPaidAmount: 22, lines, payments: [] });
    api.previewLineRefund.mockResolvedValue({ lines: [], netAmount: 19.13, taxAmount: 2.87, grossAmount: 22, roundingDifference: 0, refundAmount: 22, currencyCode: "SAR", allocations: [], requiresOpenShift: false });
    const approval = { outcome: "ApprovalRequired", creditNoteNumber: null, refundAmount: 22, roundingDifference: 0, allocations: [], approval: { approvalRequestId: "a1", status: "Pending", expiresAtUtc: "", amount: 22, currencyCode: "SAR" } };
    api.refundOrderLines.mockResolvedValue(approval);
    const { onDone } = renderDialog({ canRefundDirectly: false });

    await waitFor(() => expect(screen.getByText("pos.lineRefund.refundAll")).toBeTruthy());
    fireEvent.click(screen.getByText("pos.lineRefund.refundAll"));
    expect(screen.getByTestId("qty-burger").textContent).toBe("1");
    expect(screen.getByTestId("qty-pepsi").textContent).toBe("1");

    await waitFor(() => expect(screen.getByTestId("refund-amount").textContent).toContain("22"));
    fireEvent.click(screen.getByText("رجع سليم"));
    fireEvent.click(screen.getByText(/pos.lineRefund.confirm /));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(approval));
  });

  it("shows the company's void reasons instead of a free-text reason, and a reason that needs a note waits for it", async () => {
    api.getRefundableLines.mockResolvedValue({ hasInvoice: true, invoiceNumber: "INV-000002", currencyCode: "SAR", currencyMinorUnitDigits: 2, netPaidAmount: 22, lines, payments: [] });
    api.previewLineRefund.mockResolvedValue({ lines: [], netAmount: 2.61, taxAmount: 0.39, grossAmount: 3, roundingDifference: 0, refundAmount: 3, currencyCode: "SAR", allocations: [], requiresOpenShift: false });
    api.refundOrderLines.mockResolvedValue({ outcome: "Refunded", creditNoteNumber: "INV-000005", refundAmount: 3, roundingDifference: 0, allocations: [], approval: null });
    const { onDone } = renderDialog();

    await waitFor(() => expect(screen.getByText("Pepsi")).toBeTruthy());
    expect(screen.getByText("pos.openCheck.backToStock")).toBeTruthy();       // each reason says what it does to stock
    expect(screen.getByText("pos.openCheck.waste")).toBeTruthy();
    expect(screen.getAllByRole("textbox")).toHaveLength(1);                   // only the note, no free-text reason
    fireEvent.click(screen.getAllByLabelText("pos.lineRefund.more")[1]);
    await waitFor(() => expect(screen.getByTestId("refund-amount").textContent).toContain("3"));

    fireEvent.click(screen.getByText("أخرى"));
    const confirm = () => screen.getByText(/pos.lineRefund.confirm /).closest("button") as HTMLButtonElement;
    expect(confirm().disabled).toBe(true);                                    // "أخرى" needs a note
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "  الكوباية مكسورة " } });
    expect(confirm().disabled).toBe(false);
    fireEvent.click(confirm());
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(api.refundOrderLines.mock.calls[0][4]).toMatchObject({ voidReasonId: "other", note: "الكوباية مكسورة" });
  });

  it("an order without an invoice goes back to the payment refund", async () => {
    api.getRefundableLines.mockResolvedValue({ hasInvoice: false, lines: [], payments: [], currencyMinorUnitDigits: 2, netPaidAmount: 0 });
    const { onNoInvoice } = renderDialog();
    await waitFor(() => expect(onNoInvoice).toHaveBeenCalled());
  });
});
