import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

// The bug: after a cashier logged out and the owner logged in on the same browser, the sidebar was missing items until Ctrl+Shift+R,
// because the cashier's cached permissions/entitlements (and other user-scoped queries) survived the identity change.

const sessions = {
  cashier: { userId: "user-cashier", sessionId: "s1", email: "cashier@x.example", accessToken: "t1", accessTokenExpiresAtUtc: "2099-01-01T00:00:00Z", sessionExpiresAtUtc: "2099-01-01T00:00:00Z" },
  owner: { userId: "user-owner", sessionId: "s2", email: "owner@x.example", accessToken: "t2", accessTokenExpiresAtUtc: "2099-01-01T00:00:00Z", sessionExpiresAtUtc: "2099-01-01T00:00:00Z" },
};

const permissionsByUser: Record<string, string[]> = {
  "user-cashier": ["Pos.View"],
  "user-owner": ["Pos.View", "Catalog.Manage", "Tax.Manage"],
};

let currentUser: string | null = null;

vi.mock("../api/authApi", () => ({
  loginApi: vi.fn(async ({ email }: { email: string }) => (email.startsWith("owner") ? sessions.owner : sessions.cashier)),
  logoutApi: vi.fn(async () => undefined),
  refreshApi: vi.fn(async () => {
    throw Object.assign(new Error("no session"), { response: { status: 401 } });
  }),
}));

vi.mock("../../companies/api/companiesApi", () => ({
  getCompanyPermissions: vi.fn(async () => ({ isOwner: currentUser === "user-owner", permissions: permissionsByUser[currentUser ?? ""] ?? [], roles: [] })),
  getCompanyEntitlements: vi.fn(async () => ({ entitlements: [] })),
  getCompanyDetails: vi.fn(),
  getMyCompanies: vi.fn(async () => []),
  createCompany: vi.fn(),
  deleteCompanyLogo: vi.fn(),
  setCompanyReceiptContactLines: vi.fn(),
  uploadCompanyLogo: vi.fn(),
}));

import { AuthProvider } from "./AuthProvider";
import { useAuth } from "../hooks/useAuth";
import { useCompanyPermissions } from "../../companies/hooks/useCompanies";
import { clearAuthSession, getAuthSession } from "../session/authSession";

function Probe() {
  const { user } = useAuth();
  const permissions = useCompanyPermissions(user ? "company-1" : null);
  return (
    <div>
      <span data-testid="user">{user?.userId ?? "none"}</span>
      <span data-testid="permissions">{permissions.data ? permissions.data.permissions.join(",") : "-"}</span>
    </div>
  );
}

let api: ReturnType<typeof useAuth> | null = null;
function Capture() {
  api = useAuth();
  return null;
}

function setup() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 5 * 60 * 1000 } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
  render(<><Probe /><Capture /></>, { wrapper });
  return queryClient;
}

async function loginAs(who: "cashier" | "owner") {
  currentUser = sessions[who].userId;
  await act(async () => {
    await api!.login({ email: `${who}@x.example`, password: "x" });
  });
}

describe("AuthProvider user-scoped cache", () => {
  beforeEach(() => {
    currentUser = null;
    api = null;
    clearAuthSession();
  });

  afterEach(() => cleanup());

  it("never shows the cashier's permissions to the owner who signs in next (no reload needed)", async () => {
    const queryClient = setup();
    await waitFor(() => expect(screen.getByTestId("user").textContent).toBe("none"));

    await loginAs("cashier");
    await waitFor(() => expect(screen.getByTestId("permissions").textContent).toBe("Pos.View"));

    await act(async () => {
      await api!.logout();
    });
    expect(getAuthSession()).toBeNull();
    // Logging out drops every cached query of the cashier.
    expect(queryClient.getQueryCache().getAll().filter((q) => q.state.data !== undefined)).toHaveLength(0);

    await loginAs("owner");
    await waitFor(() => expect(screen.getByTestId("permissions").textContent).toBe("Pos.View,Catalog.Manage,Tax.Manage"));
    expect(screen.getByTestId("user").textContent).toBe("user-owner");

    // Nothing keyed to the cashier remains in the cache.
    const keys = queryClient.getQueryCache().getAll().map((q) => JSON.stringify(q.queryKey));
    expect(keys.some((key) => key.includes("user-cashier"))).toBe(false);
  });

  it("drops the cache when a different user signs in even without an explicit logout", async () => {
    const queryClient = setup();
    await waitFor(() => expect(screen.getByTestId("user").textContent).toBe("none"));
    await loginAs("cashier");
    await waitFor(() => expect(screen.getByTestId("permissions").textContent).toBe("Pos.View"));
    queryClient.setQueryData(["auth", "me"], { displayName: "Cashier" });

    await loginAs("owner");
    await waitFor(() => expect(screen.getByTestId("permissions").textContent).toBe("Pos.View,Catalog.Manage,Tax.Manage"));
    expect(queryClient.getQueryData(["auth", "me"])).toBeUndefined();   // the cashier's profile is gone too
  });
});
