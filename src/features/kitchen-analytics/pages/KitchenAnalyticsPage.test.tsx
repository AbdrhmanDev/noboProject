import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// KDS Phase 3: the analytics screen shows the empty message when there is no history, a warning when
// Ready marks came in bursts (> 20%), the insights as sentences, and the staff numbers only with 2+ users
// (otherwise the reason).
const state = vi.hoisted(() => ({ data: null as unknown }));
vi.mock("../../../components/AppLayout", () => ({ default: ({ children }: { children: unknown }) => children }));
vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ lang: "en", t: (key: string, vars?: Record<string, unknown>) => (vars ? `${key} ${JSON.stringify(vars)}` : key) }),
}));
vi.mock("../../companies/context/CompanyContext", () => ({ useCompany: () => ({ currentCompanyId: "c" }) }));
vi.mock("../../branches/context/BranchContext", () => ({ useBranch: () => ({ currentBranchId: "b" }) }));
vi.mock("../../kitchen/hooks/useKitchen", () => ({ useOperationalKitchenStations: () => ({ data: [] }) }));
vi.mock("../hooks/useKitchenAnalytics", () => ({
  useKitchenAnalytics: () => ({ data: state.data, isLoading: false, isError: false }),
}));

import { KitchenAnalyticsPage } from "./KitchenAnalyticsPage";

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} disconnect() {} unobserve() {} } as unknown as typeof ResizeObserver;
});

const kpis = (tickets: number) => ({
  tickets, cancelled: 2, reachedReady: tickets, avgTotalSeconds: 700, p50TotalSeconds: 620, p90TotalSeconds: 1300,
  onTime: Math.round(tickets * 0.6), late: Math.round(tickets * 0.4), onTimeRate: tickets ? 0.6 : null, recalled: 3, recallRate: tickets ? 0.03 : null,
  avgWaitSeconds: 240, avgCookSeconds: 420, served: 0, avgHandoffSeconds: null,
});
const analytics = (overrides: Record<string, unknown> = {}) => ({
  from: "2026-11-29", to: "2026-12-05", previousFrom: "2026-11-22", previousTo: "2026-11-28", timeZone: "Asia/Riyadh",
  kpis: kpis(120), previousKpis: kpis(100),
  heatmap: [], stations: [], mostOrdered: [], slowest: [], itemTickets: 120, daily: [],
  staff: { users: null, hiddenReason: "singleUser", basedOnEvents: 240 },
  dataQuality: { readyEvents: 120, burstReadyEvents: 6, burstRate: 0.05, tickets: 120, notStartedByDayEnd: 0, notStartedRate: 0, startedAndReadyWithin10s: 2, startedAndReadyWithin10sRate: 0.016, leftOpenTooLong: 0, leftOpenTooLongRate: 0 },
  insights: [{ key: "suggestedTarget", params: { station: "Grill", suggested: "19", target: "15" } }],
  ...overrides,
});

describe("KitchenAnalyticsPage", () => {
  afterEach(cleanup);

  it("shows the empty message when there is no kitchen history", () => {
    state.data = analytics({ kpis: { ...kpis(0), cancelled: 0 } });
    render(<KitchenAnalyticsPage />);
    expect(screen.getByText("kitchenAnalytics.empty.title")).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
  });

  it("shows the KPI tiles, the insight sentence, and no bursts warning under 20%", () => {
    state.data = analytics();
    render(<KitchenAnalyticsPage />);
    expect(screen.getByText("kitchenAnalytics.kpi.onTime")).toBeTruthy();
    expect(screen.getByText(/kitchenAnalytics.insight.suggestedTarget/)).toBeTruthy();
    expect(screen.queryByText(/kitchenAnalytics.quality.burstBanner/)).toBeNull();
    expect(screen.queryByText("kitchenAnalytics.kpi.handoff")).toBeNull();   // no Served data -> no handoff tile
  });

  it("warns when more than 20% of Ready marks came in bursts", () => {
    state.data = analytics({ dataQuality: { ...analytics().dataQuality, burstRate: 0.31 } });
    render(<KitchenAnalyticsPage />);
    expect(screen.getByText(/kitchenAnalytics.quality.burstBanner/)).toBeTruthy();
  });

  it("hides the staff numbers with fewer than 2 users and says why", () => {
    state.data = analytics();
    render(<KitchenAnalyticsPage />);
    fireEvent.click(screen.getByRole("tab", { name: "kitchenAnalytics.tab.staff" }));
    expect(screen.getByText("kitchenAnalytics.staff.hidden")).toBeTruthy();
    expect(screen.getByText("kitchenAnalytics.staff.reason.singleUser")).toBeTruthy();
  });

  it("shows the tickets left open too long in Data quality, with the count and the insight", () => {
    state.data = analytics({
      dataQuality: { ...analytics().dataQuality, leftOpenTooLong: 3, leftOpenTooLongRate: 0.025 },
      insights: [{ key: "leftOpen", params: { count: "3", rate: "3", minutes: "180" } }],
    });
    render(<KitchenAnalyticsPage />);
    expect(screen.getByText(/kitchenAnalytics.insight.leftOpen/)).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "kitchenAnalytics.tab.quality" }));
    expect(screen.getByText("kitchenAnalytics.quality.leftOpen.title")).toBeTruthy();
    expect(screen.getByText(/kitchenAnalytics.quality.of {"count":3,"of":120}/)).toBeTruthy();
  });
});
