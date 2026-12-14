import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// The page crashed ("reading 'version'") when the profile query had no data and no error without "loading":
// paused while offline, or waiting to retry while the tab was in the background. It must render instead.
let profileResult = {};
vi.mock("../../../components/AppLayout", () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock("react-router-dom", () => ({ useNavigate: () => vi.fn() }));
vi.mock("../../companies/context/CompanyContext", () => ({ useCompany: () => ({ currentCompanyId: "company-1" }) }));
vi.mock("../../companies/hooks/useCompanies", () => ({
  useCompanyDetails: () => ({ data: undefined, isLoading: false }),
  useCompanyPermissions: () => ({ data: { isOwner: false, permissions: [] } }),
  useHasPermission: () => ({ hasPermission: true, isLoading: false }),
  useDeleteCompanyLogo: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
  useSetCompanyReceiptContactLines: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
  useUploadCompanyLogo: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("../../../shared/hooks/useResolvedImageSrc", () => ({ useResolvedImageSrc: () => ({ src: null, isLoading: false }) }));
vi.mock("../hooks/useAmendments", () => ({ useAmendments: () => ({ data: [] }) }));
vi.mock("../hooks/useCompanyProfile", () => ({
  useApprovedCompanyProfile: () => profileResult,
  useApprovedCompanyProfileVersions: () => ({ isLoading: false, data: [] }),
  useApprovedCompanyProfileVersion: () => ({ isLoading: false }),
}));

import { CompanyProfilePage } from "./CompanyProfilePage";

const query = (overrides) => ({ data: undefined, error: null, isError: false, isLoading: false, isPending: true, fetchStatus: "idle", ...overrides });
afterEach(cleanup);

describe("CompanyProfilePage with the data that used to crash it", () => {
  it("paused while offline (no data, no error, not loading): shows that it is waiting", () => {
    profileResult = query({ fetchStatus: "paused" });
    render(<CompanyProfilePage />);
    expect(screen.getByText("Waiting for a connection...")).toBeTruthy();
  });

  it("waiting to retry after a failure (no data, no error yet): shows loading", () => {
    profileResult = query({ fetchStatus: "idle" });
    render(<CompanyProfilePage />);
    expect(screen.getByText("Loading company profile...")).toBeTruthy();
  });

  it("a company with no approved profile (404): shows the empty state", () => {
    profileResult = query({ isPending: false, isError: true, error: { status: 404, code: "CompanyProfile.NotFound", message: "x" } });
    render(<CompanyProfilePage />);
    expect(screen.getByText("No approved profile yet")).toBeTruthy();
  });

  it("an approved profile: shows its version", () => {
    profileResult = query({
      isPending: false,
      fetchStatus: "idle",
      data: {
        companyId: "company-1",
        version: { versionId: "v1", versionNumber: 3, supersedesVersionNumber: 2, approvedAtUtc: "2026-12-01T10:00:00Z" },
        identity: { legalName: "Test Co" },
        address: {},
        financial: {},
        representative: {},
        contacts: {},
        proposedBranches: [],
        provenance: [],
      },
    });
    render(<CompanyProfilePage />);
    expect(screen.getByText(/Current version v3/)).toBeTruthy();
  });
});
