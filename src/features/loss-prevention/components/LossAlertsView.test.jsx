import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Item 8b: the alerts tab (each kind in a sentence, reviewed ones with who / when / note, a review sends the alert key, the note and the
// period) and the settings tab (read-only unless the owner; counts labelled "more than"; the owner amount only with its switch).
const state = vi.hoisted(() => ({ alerts: null, settings: null, reviewed: null, saved: null, reviewedFlag: null }));
vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ lang: "en", t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key) }),
}));
vi.mock("../../companies/context/CompanyContext", () => ({ useCompany: () => ({ currentCompanyId: "c" }) }));
vi.mock("../../branches/context/BranchContext", () => ({ useBranch: () => ({ currentBranchId: "b" }) }));
vi.mock("../api/lossPreventionApi", () => ({
  useLossAlerts: (_c, _b, _f, _t, reviewed) => {
    state.reviewedFlag = reviewed;
    return { data: state.alerts, isLoading: false, isError: false };
  },
  useReviewLossAlert: () => ({ mutateAsync: async (body) => { state.reviewed = body; }, isPending: false, isError: false }),
  useLossSettings: () => ({ data: state.settings, isLoading: false, isError: false }),
  useSaveLossSettings: () => ({ mutateAsync: async (body) => { state.saved = body; }, isPending: false, isError: false }),
}));

import { LossAlertsView } from "./LossAlertsView";
import { LossSettingsView } from "./LossSettingsView";

const settings = (overrides = {}) => ({
  refundVoidPercent: 5, minimumSalesAmount: 500, refundVoidMaxPerShift: 3, ownOrderMinutes: 10, discountPercent: 5, discountMaxPerShift: 3,
  ownerCashRefundApprovalEnabled: false, ownerCashRefundAmount: null, isDefault: true, updatedByUserId: null, updatedByName: null, updatedAtUtc: null, canEdit: true,
  ...overrides,
});
const alert = (overrides = {}) => ({
  key: "RefundVoidPercent:a:s1", kind: "RefundVoidPercent", employeeUserId: "a", employeeName: "Ali", shiftId: "s1", terminalName: "Till 1",
  shiftOpenedAtUtc: "2026-12-28T06:00:00Z", day: null, count: 2, value: 60, sales: 1000, percent: 6, threshold: 5, lastAtUtc: "2026-12-28T08:00:00Z",
  salesOrderId: null, reference: null, eventKind: null, minutesAfterPayment: null, review: null, ...overrides,
});

describe("LossAlertsView", () => {
  afterEach(cleanup);
  const period = { from: "2026-12-22", to: "2026-12-28" };

  it("says each alert in a sentence and shows who reviewed one", () => {
    state.alerts = {
      fromDay: "2026-12-22", toDay: "2026-12-28", settings: settings(), openCount: 2, reviewedCount: 1,
      alerts: [
        alert(),
        alert({ key: "OwnOrder:refund:x", kind: "OwnOrder", reference: "ORD-7", eventKind: "Refund", minutesAfterPayment: 4, threshold: 10, percent: null }),
        alert({ key: "RefundVoidCount:a:day", kind: "RefundVoidCount", shiftId: null, day: "2026-12-27", count: 4, threshold: 3,
          review: { reviewedByUserId: "o", reviewedByName: "Owner", reviewedAtUtc: "2026-12-28T09:00:00Z", note: "Checked", stillCovers: true } }),
      ],
    };
    render(<LossAlertsView period={period} />);
    expect(screen.getByText(/lossPrevention.alert.detail.percent/).textContent).toContain('"percent":"6.0"');
    expect(screen.getByText(/lossPrevention.alert.detail.ownOrder/).textContent).toContain('"minutes":4');
    expect(screen.getByText(/lossPrevention.alert.detail.count/).textContent).toContain('"threshold":3');
    const reviewed = screen.getByTestId("loss-alert-reviewed");
    expect(reviewed.textContent).toContain("lossPrevention.alert.reviewedBy");
    expect(within(reviewed).getByText("Checked")).toBeTruthy();
    // one review button per open alert, none for the reviewed one
    expect(screen.getAllByRole("button", { name: /lossPrevention.alert.review/ })).toHaveLength(2);
    expect(screen.getByText(/lossPrevention.alert.summary/).textContent).toContain('"open":2');
  });

  it("reviews an alert with its note and the period, and asks for reviewed ones on request", async () => {
    state.alerts = { fromDay: "2026-12-22", toDay: "2026-12-28", settings: settings(), openCount: 1, reviewedCount: 0, alerts: [alert()] };
    render(<LossAlertsView period={period} />);
    expect(state.reviewedFlag).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "lossPrevention.alert.review Ali" }));
    fireEvent.change(screen.getByLabelText("lossPrevention.alert.note"), { target: { value: "  wrong items  " } });
    fireEvent.click(screen.getByRole("button", { name: "lossPrevention.alert.saveReview" }));
    await waitFor(() => expect(state.reviewed).toEqual({ alertKey: "RefundVoidPercent:a:s1", note: "wrong items", from: "2026-12-22", to: "2026-12-28" }));
    fireEvent.click(screen.getByLabelText("lossPrevention.alert.showReviewed"));
    expect(state.reviewedFlag).toBe(true);
  });

  it("says when there is nothing", () => {
    state.alerts = { fromDay: "2026-12-22", toDay: "2026-12-28", settings: settings(), openCount: 0, reviewedCount: 0, alerts: [] };
    render(<LossAlertsView period={period} />);
    expect(screen.getByTestId("loss-alerts-none")).toBeTruthy();
  });
});

describe("LossSettingsView", () => {
  afterEach(cleanup);

  it("is read-only for anyone but the owner", () => {
    state.settings = settings({ canEdit: false });
    render(<LossSettingsView />);
    expect(screen.getByText(/lossPrevention.settings.ownerOnly/)).toBeTruthy();
    expect(screen.getByLabelText("lossPrevention.settings.refundVoidMaxPerShift").disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "lossPrevention.settings.save" })).toBeNull();
  });

  it("saves the owner's values, the amount only once its switch is on", async () => {
    state.settings = settings();
    render(<LossSettingsView />);
    const amount = screen.getByLabelText("lossPrevention.settings.ownerCashRefundAmount");
    expect(amount.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText("lossPrevention.settings.ownerCashRefundApprovalEnabled"));
    fireEvent.change(amount, { target: { value: "200" } });
    fireEvent.change(screen.getByLabelText("lossPrevention.settings.refundVoidMaxPerShift"), { target: { value: "4" } });
    fireEvent.click(screen.getByRole("button", { name: "lossPrevention.settings.save" }));
    await waitFor(() => expect(state.saved).toEqual({
      refundVoidPercent: 5, minimumSalesAmount: 500, refundVoidMaxPerShift: 4, ownOrderMinutes: 10, discountPercent: 5, discountMaxPerShift: 3,
      ownerCashRefundApprovalEnabled: true, ownerCashRefundAmount: 200,
    }));
  });
});
