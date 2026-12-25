import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key, params) => (params ? `${key} ${JSON.stringify(params)}` : key), lang: "en", dir: "ltr" }),
}));
const get = vi.fn();
vi.mock("../../../shared/api/httpClient", () => ({ httpClient: { get: (...args) => get(...args) } }));

import { PrintingStatusBanner } from "./PrintingStatusBanner";

afterEach(() => {
  cleanup();
  get.mockReset();
});

const renderBanner = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PrintingStatusBanner companyId="c1" branchId="b1" />
    </QueryClientProvider>,
  );

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

describe("POS printing banner", () => {
  it("names the offline printing agent and how long ago it was seen", async () => {
    get.mockResolvedValue({
      data: {
        printingDown: true,
        checkedAtUtc: "2026-12-25T18:00:00Z",
        agents: [
          { edgeAgentId: "a1", code: "CASHIER", name: "Cashier PC", printerCount: 1, isOnline: true, lastHeartbeatAtUtc: "2026-12-25T17:59:40Z" },
          { edgeAgentId: "a2", code: "KITCHEN", name: "Kitchen PC", printerCount: 2, isOnline: false, lastHeartbeatAtUtc: "2026-12-25T17:52:30Z" },
        ],
      },
    });
    renderBanner();
    const banner = await screen.findByTestId("pos-printing-down");
    expect(get).toHaveBeenCalledWith("/api/companies/c1/branches/b1/pos/printing-status");
    expect(banner.textContent).toContain("pos.printing.down");
    expect(banner.textContent).toContain('pos.printing.lastSeen {"name":"Kitchen PC","minutes":7}');
    expect(banner.textContent).not.toContain("Cashier PC");
  });

  it("says an agent never connected when it has no heartbeat", async () => {
    get.mockResolvedValue({
      data: {
        printingDown: true,
        checkedAtUtc: "2026-12-25T18:00:00Z",
        agents: [{ edgeAgentId: "a2", code: "K", name: "Kitchen PC", printerCount: 1, isOnline: false, lastHeartbeatAtUtc: null }],
      },
    });
    renderBanner();
    const banner = await screen.findByTestId("pos-printing-down");
    expect(banner.textContent).toContain('pos.printing.neverSeen {"name":"Kitchen PC"}');
  });

  it("shows nothing while printing works", async () => {
    get.mockResolvedValue({ data: { printingDown: false, checkedAtUtc: "2026-12-25T18:00:00Z", agents: [] } });
    renderBanner();
    await settle();
    expect(screen.queryByTestId("pos-printing-down")).toBeNull();
  });

  it("shows nothing when the status cannot be read", async () => {
    get.mockRejectedValue(new Error("offline"));
    renderBanner();
    await settle();
    expect(screen.queryByTestId("pos-printing-down")).toBeNull();
  });
});
