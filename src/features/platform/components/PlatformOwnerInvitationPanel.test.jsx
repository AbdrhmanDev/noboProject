import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// SelfHosted (owner decision 2026-12-22): the one-time set-password link button shows only on a self-hosted install and only to the
// Platform Owner; there, "Resend" (an e-mail that cannot be sent) is hidden. The link is shown after the click, never before.
const state = { mode: "Cloud", roles: [], link: null, status: "Pending" };
const mutate = vi.fn();
const setPassword = vi.fn();

vi.mock("../../../i18n/I18nContext", () => ({ useI18n: () => ({ t: (key) => key, lang: "en", dir: "ltr" }) }));
vi.mock("../../../app/config/env", () => ({ env: { get deploymentMode() { return state.mode; } } }));
vi.mock("../hooks/usePlatform", () => ({
  useCompanyOwnerInvitation: () => ({ isLoading: false, data: { kind: "SetPassword", status: state.status, ownerEmail: "owner@example.com", sendCount: 1, expiresAtUtc: "2026-12-29T10:00:00Z" } }),
  useResendCompanyOwnerInvitation: () => ({ mutate: vi.fn(), isPending: false }),
  useRevealCompanyOwnerSetPasswordLink: () => ({ mutate, isPending: false, data: state.link }),
  useCurrentPlatformAccess: () => ({ data: { roles: state.roles } }),
  useSetCompanyOwnerPassword: () => ({ mutateAsync: setPassword, isPending: false }),
}));

import { PlatformOwnerInvitationPanel } from "./PlatformOwnerInvitationPanel";

const oneTime = () => screen.queryByText("platform.ownerInvitation.oneTimeLink");
const resend = () => screen.queryByText("platform.ownerInvitation.resend");

beforeEach(() => {
  Object.assign(state, { mode: "Cloud", roles: [], link: null, status: "Pending" });
  mutate.mockClear();
  setPassword.mockReset();
  setPassword.mockResolvedValue({ revokedSessionCount: 2 });
});
afterEach(cleanup);

describe("one-time set-password link", () => {
  it("Cloud: never shown, even to the Platform Owner; Resend stays", () => {
    state.roles = [{ code: "PLATFORM_OWNER" }];
    render(<PlatformOwnerInvitationPanel companyId="c1" canResend />);
    expect(oneTime()).toBeNull();
    expect(resend()).not.toBeNull();
  });

  it("SelfHosted: shown only to the Platform Owner, and Resend is hidden", () => {
    state.mode = "SelfHosted";
    state.roles = [{ code: "PLATFORM_ADMIN" }];
    const { unmount } = render(<PlatformOwnerInvitationPanel companyId="c1" canResend />);
    expect(oneTime()).toBeNull();
    expect(resend()).toBeNull();
    unmount();

    state.roles = [{ code: "PLATFORM_OWNER" }];
    render(<PlatformOwnerInvitationPanel companyId="c1" canResend />);
    expect(screen.queryByText(/set-password\/abc/)).toBeNull();
    fireEvent.click(oneTime());
    expect(mutate).toHaveBeenCalledTimes(1);
  });

  it("SelfHosted owner: the returned link is displayed with its expiry", () => {
    state.mode = "SelfHosted";
    state.roles = [{ code: "PLATFORM_OWNER" }];
    state.link = { setPasswordUrl: "http://localhost/#/set-password/abc", expiresAtUtc: "2026-12-22T11:00:00Z" };
    render(<PlatformOwnerInvitationPanel companyId="c1" canResend />);
    expect(screen.getByText("http://localhost/#/set-password/abc")).not.toBeNull();
    expect(screen.getByText("platform.ownerInvitation.oneTimeLinkExpires")).not.toBeNull();
  });
});

// SelfHosted, owner already has a password (owner decision 2026-12-22): only the Platform Owner sees "Set a new owner password",
// typed twice; a mismatch never calls the API.
describe("set a new owner password", () => {
  const form = () => screen.queryByText("platform.ownerPassword.title");
  const fill = (a, b) => {
    fireEvent.change(screen.getByLabelText("platform.ownerPassword.new"), { target: { value: a } });
    fireEvent.change(screen.getByLabelText("platform.ownerPassword.confirm"), { target: { value: b } });
    fireEvent.click(screen.getByText("platform.ownerPassword.save"));
  };

  it("hidden in Cloud, for a non-owner, and while the first password is not set yet", () => {
    state.status = "Accepted";
    state.roles = [{ code: "PLATFORM_OWNER" }];
    const cloud = render(<PlatformOwnerInvitationPanel companyId="c1" canResend />);
    expect(form()).toBeNull();
    cloud.unmount();

    state.mode = "SelfHosted";
    state.roles = [{ code: "PLATFORM_ADMIN" }];
    const admin = render(<PlatformOwnerInvitationPanel companyId="c1" canResend />);
    expect(form()).toBeNull();
    admin.unmount();

    state.roles = [{ code: "PLATFORM_OWNER" }];
    state.status = "Pending";
    render(<PlatformOwnerInvitationPanel companyId="c1" canResend />);
    expect(form()).toBeNull();
  });

  it("SelfHosted Platform Owner: a mismatch is refused locally, a match is sent once", async () => {
    state.mode = "SelfHosted";
    state.status = "Accepted";
    state.roles = [{ code: "PLATFORM_OWNER" }];
    render(<PlatformOwnerInvitationPanel companyId="c1" canResend />);
    expect(form()).not.toBeNull();

    fill("N3w!OwnerPassw0rd", "different");
    expect(screen.getByText("platform.ownerPassword.mismatch")).not.toBeNull();
    expect(setPassword).not.toHaveBeenCalled();

    fill("N3w!OwnerPassw0rd", "N3w!OwnerPassw0rd");
    await waitFor(() => expect(setPassword).toHaveBeenCalledWith({ newPassword: "N3w!OwnerPassw0rd", confirmPassword: "N3w!OwnerPassw0rd" }));
    expect(await screen.findByText("platform.ownerPassword.saved")).not.toBeNull();
    expect(screen.getByLabelText("platform.ownerPassword.new").value).toBe("");
  });
});
