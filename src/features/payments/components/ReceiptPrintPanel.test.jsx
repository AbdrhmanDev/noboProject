import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Receipt copies (owner decision 2026-12-22): each FAILED copy gets its own retry button that re-runs the same job (same label);
// copies that printed or are still queued get none.
const state = { jobs: [] };
const retryMutateAsync = vi.fn();

vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key, args) => (args?.title !== undefined ? `${key}:${args.title}` : key), lang: "en", dir: "ltr" }),
}));
vi.mock("../../companies/hooks/useCompanies", () => ({ useHasPermission: () => ({ hasPermission: true }) }));
vi.mock("../../devices/hooks/useDevices", () => ({ useDevices: () => ({ data: [{ deviceId: "d1" }] }) }));
vi.mock("../../devices/components/PrintJobErrorMessage", () => ({ PrintJobErrorMessage: () => null }));
vi.mock("../../devices/components/PrintJobStatusBadge", () => ({ PrintJobStatusBadge: () => null }));
vi.mock("../hooks/usePayments", () => ({
  useCustomerReceiptForSalesOrder: () => ({ isPending: false, data: { customerReceiptId: "r1" } }),
  useCustomerReceiptPrintJobs: () => ({ data: state.jobs, refetch: vi.fn() }),
  usePrintCustomerReceipt: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRetryFailedReceiptPrintJob: () => ({ mutateAsync: retryMutateAsync, isPending: false }),
}));

import { ReceiptPrintPanel } from "./ReceiptPrintPanel";

const retryButtons = () => screen.queryAllByText(/^pos\.receipt\.retryCopy\.button:/);

beforeEach(() => {
  state.jobs = [];
  retryMutateAsync.mockReset();
  retryMutateAsync.mockResolvedValue({});
});
afterEach(cleanup);

describe("failed receipt copy retry", () => {
  it("no failed copy: no retry button", () => {
    state.jobs = [
      { printJobId: "j2", status: "Completed", documentTitle: "Receipt · نسخة المطعم" },
      { printJobId: "j1", status: "Queued", documentTitle: "Receipt · نسخة العميل" },
    ];
    render(<ReceiptPrintPanel companyId="c1" branchId="b1" salesOrderId="s1" />);
    expect(retryButtons()).toHaveLength(0);
  });

  it("only the failed copy gets a retry button, and it retries that job", async () => {
    state.jobs = [
      { printJobId: "j2", status: "Failed", documentTitle: "Receipt · نسخة المطعم" },
      { printJobId: "j1", status: "Completed", documentTitle: "Receipt · نسخة العميل" },
    ];
    render(<ReceiptPrintPanel companyId="c1" branchId="b1" salesOrderId="s1" />);
    expect(retryButtons()).toHaveLength(1);
    fireEvent.click(screen.getByText("pos.receipt.retryCopy.button:Receipt · نسخة المطعم"));
    await waitFor(() => expect(retryMutateAsync).toHaveBeenCalledWith("j2"));
  });
});
