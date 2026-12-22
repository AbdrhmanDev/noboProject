import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Receipt copies per branch (owner decision 2026-12-22): 1 or 2 copies; the two labels show only for 2 copies, stay editable,
// and an empty label is saved as null (the server default). Without Branches.Manage the panel is read-only.
const state = { settings: null };
const mutateAsync = vi.fn();

vi.mock("../../../i18n/I18nContext", () => ({ useI18n: () => ({ t: (key) => key, lang: "en", dir: "ltr" }) }));
vi.mock("../hooks/useBranches", () => ({
  useBranchReceiptPrintSettings: () => ({ isLoading: false, data: state.settings }),
  useSaveBranchReceiptPrintSettings: () => ({ mutateAsync, isPending: false }),
}));

import { ReceiptCopiesPanel } from "./ReceiptCopiesPanel";

const defaults = {
  copies: 1,
  firstCopyLabel: null,
  secondCopyLabel: null,
  defaultFirstCopyLabel: "نسخة العميل",
  defaultSecondCopyLabel: "نسخة المطعم",
  duplicateLabel: "نسخة مكررة",
};

beforeEach(() => {
  state.settings = { ...defaults };
  mutateAsync.mockReset();
  mutateAsync.mockResolvedValue({});
});
afterEach(cleanup);

describe("receipt copies panel", () => {
  it("one copy: no label inputs", () => {
    render(<ReceiptCopiesPanel companyId="c1" branchId="b1" canManage />);
    expect(screen.queryByText("branches.receiptCopies.firstLabel")).toBeNull();
    expect(screen.getByLabelText("branches.receiptCopies.one").checked).toBe(true);
  });

  it("two copies: labels are editable and an empty label is saved as null", async () => {
    render(<ReceiptCopiesPanel companyId="c1" branchId="b1" canManage />);
    fireEvent.click(screen.getByLabelText("branches.receiptCopies.two"));
    const first = screen.getByPlaceholderText("نسخة العميل");
    fireEvent.change(first, { target: { value: "  للعميل  " } });
    fireEvent.click(screen.getByText("branches.receiptCopies.save"));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(mutateAsync).toHaveBeenCalledWith({ copies: 2, firstCopyLabel: "للعميل", secondCopyLabel: null });
    expect(await screen.findByText("branches.receiptCopies.saved")).not.toBeNull();
  });

  it("starts from the saved values", () => {
    state.settings = { ...defaults, copies: 2, firstCopyLabel: "زبون", secondCopyLabel: "مطبخ" };
    render(<ReceiptCopiesPanel companyId="c1" branchId="b1" canManage />);
    expect(screen.getByPlaceholderText("نسخة العميل").value).toBe("زبون");
    expect(screen.getByPlaceholderText("نسخة المطعم").value).toBe("مطبخ");
  });

  it("without manage permission: read-only, no save button", () => {
    state.settings = { ...defaults, copies: 2 };
    render(<ReceiptCopiesPanel companyId="c1" branchId="b1" canManage={false} />);
    expect(screen.queryByText("branches.receiptCopies.save")).toBeNull();
    expect(screen.getByLabelText("branches.receiptCopies.two").disabled).toBe(true);
    expect(screen.getByPlaceholderText("نسخة العميل").disabled).toBe(true);
  });

  it("shows the server error", async () => {
    mutateAsync.mockRejectedValue(new Error("BranchReceiptPrintSettings.Invalid"));
    render(<ReceiptCopiesPanel companyId="c1" branchId="b1" canManage />);
    fireEvent.click(screen.getByText("branches.receiptCopies.save"));
    expect(await screen.findByText("BranchReceiptPrintSettings.Invalid")).not.toBeNull();
  });
});
