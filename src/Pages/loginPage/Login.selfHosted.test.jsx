import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

// SelfHosted (owner decision 2026-12-22): there is no e-mail, so the login page has no "Forgot password" link; it says to contact the
// manager or NOBO instead. Cloud keeps the link.
const state = { mode: "Cloud" };

vi.mock("../../i18n/I18nContext", () => ({ useI18n: () => ({ t: (key) => key, lang: "en", dir: "ltr" }) }));
vi.mock("../../i18n/LanguageSwitcher", () => ({ default: () => null }));
vi.mock("../../features/auth/hooks/useAuth", () => ({ useAuth: () => ({ login: vi.fn() }) }));
vi.mock("../../features/auth/components/AuthLayout", () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock("../../app/config/env", () => ({ env: { get deploymentMode() { return state.mode; } } }));

import Login from "./Login";

afterEach(cleanup);

const renderLogin = () => render(<MemoryRouter><Login /></MemoryRouter>);

describe("login: forgot password", () => {
  it("Cloud: the Forgot password link is shown", () => {
    state.mode = "Cloud";
    renderLogin();
    expect(screen.getByText("login.forgot")).not.toBeNull();
    expect(screen.queryByText("login.forgotSelfHosted")).toBeNull();
  });

  it("SelfHosted: no link, 'contact your manager or NOBO' instead", () => {
    state.mode = "SelfHosted";
    renderLogin();
    expect(screen.queryByText("login.forgot")).toBeNull();
    expect(screen.getByText("login.forgotSelfHosted").closest("button")).toBeNull();
  });
});
