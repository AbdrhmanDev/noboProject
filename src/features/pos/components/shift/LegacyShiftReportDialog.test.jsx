import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ details: null, detailsArgs: null }));

// The branch-wide sales overview is no longer read: the order count is the shift's own.
vi.mock("../../../sales/hooks/useSalesOrders", () => ({ useSalesOverview: () => { throw new Error("branch-wide overview must not be read"); } }));
vi.mock("../../hooks/usePosTerminals", () => ({
  usePosShiftDetails: (...args) => {
    state.detailsArgs = args;
    return { data: state.details, isLoading: false, isError: false };
  },
}));
vi.mock("../PosModal", () => ({ PosModal: ({ children }) => <div>{children}</div> }));

import { LegacyShiftReportDialog as ShiftReportDialog } from "./LegacyShiftReportDialog";

afterEach(() => {
  cleanup();
  state.details = null;
});

const shift = {
  posShiftId: "s1",
  terminalName: "POS 1",
  terminalCode: "POS1",
  openedAtUtc: "2026-12-25T08:00:00Z",
  currencyCode: "SAR",
  currencyMinorUnitDigits: 2,
  openingFloatAmount: 100,
  cashPaymentsAmount: 50,
  cashRefundsAmount: 0,
  cashInAmount: 0,
  cashOutAmount: 0,
  expectedCashAmount: 150,
  paymentMethods: [],
};

describe("shift report with the pos.zReport flag off", () => {
  it("reads the shift details and shows the shift's voids (count, value, per reason) and the checks still open", () => {
    state.details = {
      ...shift,
      openCheck: {
        voidCount: 3,
        voidAmount: 27.5,
        openCheckCount: 2,
        openCheckAmount: 75,
        voidsByReason: [
          { voidReasonId: "r1", reasonName: "اتحرق", count: 2, amount: 20 },
          { voidReasonId: "r2", reasonName: "العميل غيّر رأيه", count: 1, amount: 7.5 },
        ],
        openChecks: [
          { salesOrderId: "o1", orderNumber: 101, dailyOrderNumber: 12, tableCode: "T2", payableAmount: 45, confirmedAtUtc: null },
          { salesOrderId: "o2", orderNumber: 102, dailyOrderNumber: null, tableCode: null, payableAmount: 30, confirmedAtUtc: null },
        ],
      },
    };
    render(<ShiftReportDialog shift={shift} companyId="c1" branchId="b1" cashierName="Ali" onClose={() => {}} />);

    expect(state.detailsArgs).toEqual(["c1", "b1", "s1"]);
    const voids = within(screen.getByRole("region", { name: "إلغاء الأصناف" }));
    expect(voids.getByText("3")).toBeTruthy();
    expect(voids.getByText("اتحرق (2)")).toBeTruthy();
    expect(voids.getByText("العميل غيّر رأيه (1)")).toBeTruthy();
    const open = within(screen.getByRole("region", { name: "حسابات لسه مفتوحة" }));
    expect(open.getByText("2")).toBeTruthy();
    expect(open.getByText("ترابيزة T2 · #12")).toBeTruthy();
    expect(open.getByText("— · 102")).toBeTruthy();
  });

  it("shows no open-check part while the shift details have none", () => {
    render(<ShiftReportDialog shift={shift} companyId="c1" branchId="b1" cashierName="Ali" onClose={() => {}} />);
    expect(screen.queryByTestId("shift-open-check")).toBeNull();
    expect(screen.getByText("عدد الأوردرات")).toBeTruthy();
  });

  it("counts only the orders invoiced on this shift (from the shift details), with no Z number or new sections", () => {
    state.details = { ...shift, shiftOrderCount: 7, zReport: { number: 12 } };
    render(<ShiftReportDialog shift={shift} companyId="c1" branchId="b1" cashierName="Ali" onClose={() => {}} />);
    expect(screen.getByText("عدد الأوردرات").parentElement.textContent).toContain("7");
    expect(screen.queryByText(/000012/)).toBeNull();
    expect(screen.queryByTestId("z-report-paper")).toBeNull();
  });
});
