import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The page decides which blocks appear and for which branches; the blocks themselves are stubs here.
const state = vi.hoisted(() => ({ permissions: [], entitlements: [], features: [], approvals: 0, branches: [], salesCalls: [] }));

vi.mock("../../i18n/I18nContext", () => ({ useI18n: () => ({ t: (key) => key, lang: "en" }) }));
vi.mock("../../components/AppLayout", () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock("../../features/tax/components/VatNumberMissingBanner", () => ({ VatNumberMissingBanner: () => null }));
vi.mock("../../features/companies/context/CompanyContext", () => ({ useCompany: () => ({ currentCompanyId: "c1" }) }));
vi.mock("../../features/branches/context/BranchContext", () => ({ useBranch: () => ({ currentBranchId: "b1" }) }));
vi.mock("../../features/companies/hooks/useCompanies", () => ({
  useCompanyPermissions: () => ({ isLoading: false }),
  useMyCompanies: () => ({ data: [{ companyId: "c1", timeZone: "Asia/Riyadh" }] }),
}));
vi.mock("../../features/branches/hooks/useBranches", () => ({
  isBranchEnterable: () => true,
  useMyBranches: () => ({ data: state.branches, isSuccess: true, isLoading: false }),
}));
vi.mock("../../features/auth/hooks/useCurrentUserProfile", () => ({ useCurrentUserProfile: () => ({ data: null }) }));
vi.mock("../../components/sidebar/navAccess", () => ({
  useNavAccess: () => ({
    hasCompany: true,
    hasPermission: (permission) => state.permissions.includes(permission),
    hasEntitlement: (code) => state.entitlements.includes(code),
    featureOn: (code) => !code || state.features.includes(code),
  }),
}));
vi.mock("../../components/sidebar/useSidebarData", () => ({ usePendingApprovalsCount: () => state.approvals }));
vi.mock("../../features/dashboard/hooks/useDashboardSales", () => ({
  useDashboardSales: (companyId, branchIds, span, enabled) => {
    state.salesCalls.push({ branchIds, enabled, span });
    return { perBranch: [], status: {} };
  },
}));
vi.mock("../../features/dashboard/components/SalesKpis", () => ({ SalesKpis: () => <div data-testid="block-kpis" /> }));
vi.mock("../../features/dashboard/components/SalesCharts", () => ({
  HourlyChart: () => <div data-testid="block-hourly" />,
  DailyChart: () => <div data-testid="block-daily" />,
}));
vi.mock("../../features/dashboard/components/NeedsAttention", () => ({
  NeedsAttention: ({ branches }) => <div data-testid="block-attention">{branches.map((branch) => branch.branchId).join(",")}</div>,
}));
vi.mock("../../features/dashboard/components/KitchenBlock", () => ({ KitchenBlock: () => <div data-testid="block-kitchen" /> }));
vi.mock("../../features/dashboard/components/SalesTabs", () => ({ SalesTabs: () => <div data-testid="block-tabs" /> }));

import Dashboard from "./Dashboard";

const shown = () => [...document.querySelectorAll("[data-testid^='block-']")].map((node) => node.dataset.testid.slice(6));

beforeEach(() => {
  Object.assign(state, { permissions: [], entitlements: [], features: [], approvals: 0, salesCalls: [] });
  state.branches = [{ branchId: "b1", name: "Main" }];
});
afterEach(cleanup);

describe("Dashboard blocks per permission", () => {
  it("no page-level gate: a user without any of the permissions gets a plain message, no blocks", () => {
    render(<Dashboard />);
    expect(shown()).toEqual([]);
    expect(screen.getByText("dash.noBlocks.title")).toBeTruthy();
    expect(state.salesCalls.at(-1).enabled).toBe(false);
  });

  it("SalesOrders.View alone: KPIs, charts, the attention block (drafts) and the sales tabs, no kitchen", () => {
    state.permissions = ["SalesOrders.View"];
    render(<Dashboard />);
    expect(shown()).toEqual(["kpis", "hourly", "daily", "attention", "tabs"]);
    expect(state.salesCalls.at(-1).enabled).toBe(true);
  });

  it("a kitchen manager without sales: attention (late tickets) and kitchen only, no sales calls", () => {
    state.permissions = ["Kitchen.Analytics", "Kitchen.View"];
    state.entitlements = ["RESTAURANT.KITCHEN"];
    state.features = ["kitchen.analytics"];
    render(<Dashboard />);
    expect(shown()).toEqual(["attention", "kitchen"]);
    expect(state.salesCalls.at(-1).enabled).toBe(false);
  });

  it("only pending approvals still shows the attention block", () => {
    state.approvals = 2;
    render(<Dashboard />);
    expect(shown()).toEqual(["attention"]);
  });
});

describe("Dashboard branch scope", () => {
  it("one branch: no branch filter, the current branch only", () => {
    state.permissions = ["SalesOrders.View"];
    render(<Dashboard />);
    expect(screen.queryByTestId("dash-branch")).toBeNull();
    expect(state.salesCalls.at(-1).branchIds).toEqual(["b1"]);
  });

  it("several branches: starts on the current branch, 'all' covers every branch", () => {
    state.permissions = ["SalesOrders.View"];
    state.branches = [{ branchId: "b1", name: "Main" }, { branchId: "b2", name: "Mall" }];
    render(<Dashboard />);
    expect(state.salesCalls.at(-1).branchIds).toEqual(["b1"]);
    fireEvent.change(screen.getByTestId("dash-branch"), { target: { value: "all" } });
    expect(state.salesCalls.at(-1).branchIds).toEqual(["b1", "b2"]);
    expect(screen.getByTestId("block-attention").textContent).toBe("b1,b2");
  });

  it("the period buttons change the span the blocks are asked for", () => {
    state.permissions = ["SalesOrders.View"];
    render(<Dashboard />);
    expect(state.salesCalls.at(-1).span.days).toBe(1);
    fireEvent.click(screen.getByText("dash.period.last30"));
    expect(state.salesCalls.at(-1).span.days).toBe(30);
  });
});
