import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

// Item 8a: the shifts table (and "outside shifts"), the employees table, and a number opening its events with the shift-match badge.
const state = vi.hoisted(() => ({ report: null, events: [], lastFilter: null }));
vi.mock("../../../components/AppLayout", () => ({ default: ({ children }) => children }));
vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ lang: "en", t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key) }),
}));
vi.mock("../../companies/context/CompanyContext", () => ({ useCompany: () => ({ currentCompanyId: "c" }) }));
vi.mock("../../branches/context/BranchContext", () => ({ useBranch: () => ({ currentBranchId: "b" }) }));
vi.mock("../api/lossPreventionApi", () => ({
  useLossReport: () => ({ data: state.report, isLoading: false, isError: false }),
  useLossEvents: (_c, _b, _f, _t, filter) => {
    state.lastFilter = filter;
    return { data: state.events, isLoading: false, isError: false };
  },
  useLossAlerts: () => ({ data: { fromDay: "2026-12-22", toDay: "2026-12-28", openCount: 0, reviewedCount: 0, alerts: [] }, isLoading: false, isError: false }),
  useReviewLossAlert: () => ({ mutateAsync: async () => {}, isPending: false }),
  useLossSettings: () => ({ data: null, isLoading: true, isError: false }),
  useSaveLossSettings: () => ({ mutateAsync: async () => {}, isPending: false }),
}));

import { LossPreventionPage } from "./LossPreventionPage";

const totals = (overrides = {}) => ({
  sales: 1000, paymentCount: 10, refundCount: 0, refundValue: 0, voidCount: 0, voidValue: 0, cancellationCount: 0, discountCount: 0, discountValue: 0,
  refundVoidPercent: 0, discountPercent: 0, wasteCount: 0, wasteValue: 0, countCount: 0, countVarianceValue: 0, cashVarianceAmount: 0, overlappingCount: 0,
  ...overrides,
});
const report = () => ({
  fromDay: "2026-12-22", toDay: "2026-12-28",
  shifts: [
    { shiftId: "s1", terminalName: "POS 1", openedByUserId: "u1", openedByName: "Sara", openedAtUtc: "2026-12-28T06:00:00Z", closedAtUtc: null, status: "Open",
      totals: totals({ refundCount: 2, refundValue: 60, refundVoidPercent: 6, wasteCount: 1, wasteValue: 12.5, overlappingCount: 1 }) },
    { shiftId: null, terminalName: null, openedByUserId: null, openedByName: null, openedAtUtc: null, closedAtUtc: null, status: null,
      totals: totals({ sales: 0, paymentCount: 0, wasteCount: 1, wasteValue: 4 }) },
  ],
  employees: [{ userId: "u1", name: "Sara", shiftCount: 1, totals: totals({ refundCount: 2, refundValue: 60, refundVoidPercent: 6 }) }],
  total: totals({ refundCount: 2, refundValue: 60, refundVoidPercent: 6, wasteCount: 2, wasteValue: 16.5 }),
});

describe("LossPreventionPage", () => {
  afterEach(() => {
    cleanup();
    window.history.replaceState(null, "", "/");
  });

  it("opens on the alerts from Needs attention (?tab=alerts), and the settings hide the period", () => {
    state.report = report();
    window.history.replaceState(null, "", "/sales/loss-prevention?tab=alerts");
    render(<MemoryRouter><LossPreventionPage /></MemoryRouter>);
    expect(screen.getByRole("tab", { name: "lossPrevention.view.alerts" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByTestId("loss-alerts-none")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "lossPrevention.view.settings" }));
    expect(screen.getByTestId("loss-settings")).toBeTruthy();
    expect(screen.queryByRole("group", { name: "inventoryAnalytics.filter.period" })).toBeNull();
  });

  it("shows the empty message when the branch had nothing", () => {
    state.report = { ...report(), shifts: [], employees: [] };
    render(<MemoryRouter><LossPreventionPage /></MemoryRouter>);
    expect(screen.getByTestId("loss-empty")).toBeTruthy();
  });

  it("lists the shifts with the outside-shifts row, and the employees on their tab", () => {
    state.report = report();
    render(<MemoryRouter><LossPreventionPage /></MemoryRouter>);
    const shifts = screen.getByRole("table", { name: "lossPrevention.view.shifts" });
    expect(within(shifts).getByText("POS 1")).toBeTruthy();
    expect(within(shifts).getByText("lossPrevention.outsideShifts")).toBeTruthy();
    expect(within(shifts).getByText(/lossPrevention.overlapping/)).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "lossPrevention.view.employees" }));
    const employees = screen.getByRole("table", { name: "lossPrevention.view.employees" });
    expect(within(employees).getByText("Sara")).toBeTruthy();
  });

  it("opens a shift's refunds with their shift match, and the outside row asks for events outside any shift", () => {
    state.report = report();
    state.events = [
      { key: "r1", kind: "Refund", atUtc: "2026-12-28T07:00:00Z", employeeUserId: "u1", employeeName: "Sara", approvedByName: "Ali", shiftId: "s1",
        shiftMatch: "Own", value: 60, salesOrderId: "o1", reference: "SO-1", reason: "wrong item", isCash: true },
      { key: "w1", kind: "Waste", atUtc: "2026-12-28T08:00:00Z", employeeUserId: "u2", employeeName: "Omar", approvedByName: null, shiftId: "s1",
        shiftMatch: "Overlapping", value: 12.5, salesOrderId: null, reference: "WD-1", reason: null, isCash: false },
    ];
    render(<MemoryRouter><LossPreventionPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "lossPrevention.col.refunds POS 1 · Sara" }));
    expect(state.lastFilter).toEqual({ shift: "s1", kind: "Refund" });
    const panel = screen.getByTestId("loss-events");
    expect(within(panel).getByText("SO-1")).toBeTruthy();
    expect(within(panel).getByText("lossPrevention.match.Overlapping")).toBeTruthy();
    expect(panel.querySelector('[data-match="Own"]')).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "lossPrevention.col.waste lossPrevention.outsideShifts" }));
    expect(state.lastFilter).toEqual({ outside: true, kind: "Waste" });
  });
});
