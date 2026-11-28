import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

// Feature flags (Phase A): the server decides (GET /api/me/features); the frontend only shows what the answer contains, per user and
// per company.
let enabledByCompany: Record<string, string[]> = {};
let currentCompanyId: string | null = "company-1";
let currentUserId = "user-1";

vi.mock("../api/featuresApi", () => ({
  getMyFeatures: vi.fn(async (companyId: string | null) => ({ companyId, enabled: enabledByCompany[companyId ?? "none"] ?? [] })),
}));
vi.mock("../../auth/hooks/useAuth", () => ({ useAuth: () => ({ user: { userId: currentUserId } }) }));
vi.mock("../../companies/context/CompanyContext", () => ({ useCompany: () => ({ currentCompanyId }) }));
vi.mock("../../../i18n/I18nContext", () => ({ useI18n: () => ({ t: (key: string) => key }) }));
vi.mock("../../../shared/components/ui", () => ({
  LoadingState: () => <div>loading</div>,
  EmptyState: ({ title }: { title: string }) => <div>{title}</div>,
}));

import { FeatureGate, FeatureRoute } from "./FeatureGate";

function renderWith(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

describe("feature gates", () => {
  afterEach(() => {
    cleanup();
    enabledByCompany = {};
    currentCompanyId = "company-1";
    currentUserId = "user-1";
  });

  it("shows a section only when the server lists its feature for the current company", async () => {
    enabledByCompany = { "company-1": ["devices.discovery"] };
    renderWith(
      <>
        <FeatureGate code="devices.discovery"><span>discovery</span></FeatureGate>
        <FeatureGate code="accounting"><span>accounting</span></FeatureGate>
      </>,
    );
    await waitFor(() => expect(screen.getByText("discovery")).toBeTruthy());
    expect(screen.queryByText("accounting")).toBeNull();
  });

  it("asks for the current company, so another company's overrides never apply", async () => {
    enabledByCompany = { "company-1": [], "company-2": ["zatca.phase2"] };
    currentCompanyId = "company-2";
    renderWith(<FeatureGate code="zatca.phase2"><span>zatca</span></FeatureGate>);
    await waitFor(() => expect(screen.getByText("zatca")).toBeTruthy());
  });

  it("a disabled route looks like a page that does not exist", async () => {
    renderWith(<FeatureRoute code="accounting"><span>accounting page</span></FeatureRoute>);
    await waitFor(() => expect(screen.getByText("features.notAvailableTitle")).toBeTruthy());
    expect(screen.queryByText("accounting page")).toBeNull();
  });
});
