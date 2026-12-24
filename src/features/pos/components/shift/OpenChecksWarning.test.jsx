import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../i18n/I18nContext", () => ({ useI18n: () => ({ t: (key) => key, lang: "en", dir: "ltr" }) }));
const get = vi.fn();
vi.mock("../../../../shared/api/httpClient", () => ({ httpClient: { get: (...args) => get(...args) } }));

import { OpenChecksWarning } from "./OpenChecksWarning";

afterEach(() => {
  cleanup();
  get.mockReset();
});

const renderWarning = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <OpenChecksWarning companyId="c1" branchId="b1" currencyCode="SAR" />
    </QueryClientProvider>,
  );

describe("close shift: open checks", () => {
  it("lists the open checks and what is left to pay", async () => {
    get.mockResolvedValue({
      data: [
        { salesOrderId: "o1", orderNumber: "ORD-1", dailyOrderNumber: 7, tableName: "Window 7", hasPendingLines: true, remainingAmount: 25 },
        { salesOrderId: "o2", orderNumber: "ORD-2", dailyOrderNumber: null, tableCode: "T2", hasPendingLines: false, remainingAmount: 10 },
      ],
    });
    renderWarning();
    expect(await screen.findByTestId("open-checks-warning")).toBeTruthy();
    expect(get).toHaveBeenCalledWith("/api/companies/c1/branches/b1/pos/open-checks");
    expect(screen.getByText(/Window 7 · #7/)).toBeTruthy();
    expect(screen.getByText(/T2 · ORD-2/)).toBeTruthy();
  });

  it("shows nothing when no check is open", async () => {
    get.mockResolvedValue({ data: [] });
    renderWarning();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByTestId("open-checks-warning")).toBeNull();
  });
});
