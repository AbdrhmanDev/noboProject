import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

// ZATCA monitoring (M2): the banner shows only when something needs a person (or the certificate is near expiry); the POS line is short and
// mentions the certificate only within 7 days; nothing for a company that is not tracked.
const alerts = vi.hoisted(() => ({ data: null as unknown }));
vi.mock("../hooks/useComplianceMonitoring", () => ({ useComplianceAlerts: () => ({ data: alerts.data }) }));
vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key: string, vars?: Record<string, unknown>) => (vars ? `${key} ${JSON.stringify(vars)}` : key) }),
}));

import { ComplianceAlertBanner } from "./ComplianceAlertBanner";

const quiet = { tracked: true, rejected: 0, unresolved: 0, preparationFailed: 0, late: 0, retryingLong: 0, certificateExpiresAtUtc: null, certificateDaysLeft: null, certificateAlert: "None", canManage: true };

function renderBanner(variant: "dashboard" | "pos") {
  render(<MemoryRouter><ComplianceAlertBanner companyId="c" branchId="b" variant={variant} /></MemoryRouter>);
}

describe("ZATCA alert banner", () => {
  afterEach(cleanup);

  it("shows nothing when the company is not tracked or all is well", () => {
    alerts.data = { ...quiet, tracked: false, rejected: 3 };
    renderBanner("dashboard");
    expect(screen.queryByRole("alert")).toBeNull();
    cleanup();
    alerts.data = quiet;
    renderBanner("dashboard");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("dashboard: counts what needs a person, the certificate at 30 days, and links to the ZATCA page for a manager", () => {
    alerts.data = { ...quiet, rejected: 1, late: 2, certificateAlert: "Due30", certificateDaysLeft: 19 };
    renderBanner("dashboard");
    const banner = screen.getByTestId("zatca-alert-dashboard");
    expect(banner.textContent).toContain("zatcaAlerts.rejected");
    expect(banner.textContent).toContain("zatcaAlerts.late");
    expect(banner.textContent).toContain('"days":19');
    expect(screen.getByText("zatcaAlerts.open")).toBeTruthy();
  });

  it("POS: a certificate 19 days away is not shown, 5 days away is; document problems give one short line", () => {
    alerts.data = { ...quiet, canManage: false, certificateAlert: "Due30", certificateDaysLeft: 19 };
    renderBanner("pos");
    expect(screen.queryByRole("alert")).toBeNull();
    cleanup();

    alerts.data = { ...quiet, canManage: false, certificateAlert: "Due7", certificateDaysLeft: 5, rejected: 1 };
    renderBanner("pos");
    const line = screen.getByTestId("zatca-alert-pos");
    expect(line.textContent).toContain("zatcaAlerts.posDocuments");
    expect(line.textContent).toContain('"days":5');
    expect(screen.queryByText("zatcaAlerts.open")).toBeNull();
  });
});
