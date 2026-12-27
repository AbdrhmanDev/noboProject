import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ zReportOn: false, details: null }));

vi.mock("../../components/AppLayout", () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock("../../i18n/I18nContext", () => ({
  useI18n: () => ({ lang: "ar", t: (key, params) => (params ? `${key}|${Object.values(params).join(",")}` : key) }),
}));
vi.mock("../../features/branches/context/BranchContext", () => ({ useBranch: () => ({ currentBranchId: "b1" }) }));
vi.mock("../../features/companies/context/CompanyContext", () => ({ useCompany: () => ({ currentCompanyId: "c1" }) }));
vi.mock("../../features/companies/hooks/useCompanies", () => ({ useHasPermission: () => ({ isLoading: false, hasPermission: true }) }));
vi.mock("../../features/feature-flags/hooks/useFeatures", () => ({
  useFeature: (code) => ({ enabled: code === "pos.zReport" && state.zReportOn, isLoading: false }),
}));
vi.mock("../../features/pos/hooks/usePosTerminals", () => ({
  usePosTerminals: () => ({ data: [] }),
  usePosShifts: () => ({ data: { items: [state.details], totalCount: 1, pageNumber: 1, pageSize: 25 }, isLoading: false, isError: false, refetch: () => {} }),
  usePosShiftDetails: () => ({ data: state.details, isLoading: false, isError: false }),
}));
vi.mock("../../features/pos/components/shift/ShiftReportDialog", () => ({
  ShiftReportDialog: ({ posShiftId }) => <div data-testid="z-dialog">{posShiftId}</div>,
}));

import POSShiftHistoryPage from "./POSShiftHistoryPage";

afterEach(() => {
  cleanup();
  state.details = null;
});

const closedShift = {
  posShiftId: "shift-0001",
  posTerminalId: "t1",
  terminalCode: "POS1",
  terminalName: "Till 1",
  status: "Closed",
  openedAtUtc: "2026-12-27T08:00:00Z",
  closedAtUtc: "2026-12-27T16:00:00Z",
  openedByUserId: "u1",
  closedByUserId: "u1",
  currencyCode: "SAR",
  currencyMinorUnitDigits: 2,
  openingFloatAmount: 100,
  expectedCashAmount: 150,
  cashPaymentsAmount: 50,
  cashRefundsAmount: 0,
  cashInAmount: 0,
  cashOutAmount: 0,
  expectedCashAmountAtClose: 150,
  countedCashAmount: 150,
  cashVarianceAmount: 0,
  closingNote: null,
  cashMovements: [],
  paymentMethods: [],
  zReport: { number: 7 },
};

describe("shifts history and pos.zReport", () => {
  it("flag off: no Z reprint button (the page as before)", () => {
    state.zReportOn = false;
    state.details = closedShift;
    render(<POSShiftHistoryPage />);
    expect(screen.queryByTestId("z-report-reprint")).toBeNull();
    expect(screen.queryByTestId("z-dialog")).toBeNull();
  });

  it("flag on: a closed shift can reprint its Z, numbered", () => {
    state.zReportOn = true;
    state.details = closedShift;
    render(<POSShiftHistoryPage />);
    const button = screen.getByTestId("z-report-reprint");
    expect(button.textContent).toBe("posShiftHistory.action.zReportNumbered|000007");
    fireEvent.click(button);
    expect(screen.getByTestId("z-dialog").textContent).toBe("shift-0001");
  });

  it("flag on: an open shift has no Z reprint", () => {
    state.zReportOn = true;
    state.details = { ...closedShift, status: "Open", closedAtUtc: null, zReport: { number: null } };
    render(<POSShiftHistoryPage />);
    expect(screen.queryByTestId("z-report-reprint")).toBeNull();
  });
});
