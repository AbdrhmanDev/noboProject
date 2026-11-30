import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

// ZATCA monitoring (M1): the order page badge -- nothing for a company not on Phase 2, the badge + "late" flag, ZATCA's message and warnings
// on click, and only the action the server allows.
const api = vi.hoisted(() => ({ rePrepareInvoiceCompliance: vi.fn(), requestInvoiceClearance: vi.fn() }));
vi.mock("../../payments/api/paymentsApi", () => api);
vi.mock("../../../i18n/I18nContext", () => ({ useI18n: () => ({ t: (key: string) => key }) }));

import { ComplianceStatusBadge } from "./ComplianceStatusBadge";

const base = {
  badge: "Pending", status: "RetryScheduled", process: "Reporting", isLate: false, isSimulation: false, deadlineUtc: null, preparedAtUtc: null,
  firstSubmittedAtUtc: null, lastAttemptAtUtc: null, completedAtUtc: null, nextAttemptAtUtc: null, preparationAttempts: 1, submissionAttempts: 0,
  lastPreparationErrorCode: null, lastPreparationErrorMessage: null, lastZatcaStatus: null, lastZatcaCode: null, lastZatcaMessage: null, warnings: [],
  canRePrepare: false, canRetryClearance: false,
};

function renderBadge(compliance: Record<string, unknown> | null) {
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <ComplianceStatusBadge companyId="c" branchId="b" salesOrderId="o" document={{ invoiceId: "inv", invoiceNumber: "INV-000007" }} compliance={compliance} />
    </QueryClientProvider>,
  );
}

describe("ZATCA status badge", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("shows nothing for a document without a ZATCA status (a company not on Phase 2)", () => {
    renderBadge(null);
    expect(screen.queryByTestId("zatca-badge")).toBeNull();
  });

  it("shows the badge with the late flag, and ZATCA's warnings on click, with no action for an accepted document", () => {
    renderBadge({ ...base, badge: "AcceptedWithWarnings", isLate: false, warnings: ["BR-KSA-100 buyer VAT"] });
    fireEvent.click(screen.getByTestId("zatca-badge"));
    expect(screen.getByText("BR-KSA-100 buyer VAT")).toBeTruthy();
    expect(screen.queryByText("zatcaStatus.rePrepare")).toBeNull();
    expect(screen.queryByText("zatcaStatus.retryClearance")).toBeNull();
  });

  it("flags a late document", () => {
    renderBadge({ ...base, isLate: true });
    expect(screen.getByTestId("zatca-badge").textContent).toContain("zatcaStatus.late");
  });

  it("offers re-prepare for a failed preparation and calls the existing endpoint", async () => {
    api.rePrepareInvoiceCompliance.mockResolvedValue({});
    renderBadge({ ...base, badge: "PreparationFailed", status: "PreparationFailed", lastPreparationErrorMessage: "Signing key unavailable", canRePrepare: true });
    fireEvent.click(screen.getByTestId("zatca-badge"));
    expect(screen.getByTestId("zatca-message").textContent).toBe("Signing key unavailable");
    fireEvent.click(screen.getByText("zatcaStatus.rePrepare"));
    await waitFor(() => expect(api.rePrepareInvoiceCompliance).toHaveBeenCalledWith("c", "b", "inv"));
    expect(api.requestInvoiceClearance).not.toHaveBeenCalled();
  });

  it("offers retry clearance only when the server allows it", async () => {
    api.requestInvoiceClearance.mockResolvedValue({});
    renderBadge({ ...base, process: "Clearance", status: "Prepared", canRetryClearance: true });
    fireEvent.click(screen.getByTestId("zatca-badge"));
    expect(screen.queryByText("zatcaStatus.rePrepare")).toBeNull();
    fireEvent.click(screen.getByText("zatcaStatus.retryClearance"));
    await waitFor(() => expect(api.requestInvoiceClearance).toHaveBeenCalledWith("c", "b", "inv"));
  });
});
