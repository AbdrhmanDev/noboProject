import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";

vi.mock("../i18n/I18nContext", () => ({ useI18n: () => ({ t: (key) => key }) }));

import { ErrorBoundary, PageErrorCard } from "./ErrorBoundary";

let shouldThrow = true;
function Flaky() {
  if (shouldThrow) throw new Error("secret internal detail: column x of table y");
  return <p>page content</p>;
}
const mount = (resetKey) => (
  <div>
    <nav>sidebar</nav>
    <ErrorBoundary name="page" resetKey={resetKey} fallback={<PageErrorCard />}>
      <Flaky />
    </ErrorBoundary>
  </div>
);

let consoleError;
beforeEach(() => {
  shouldThrow = true;
  consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  cleanup();
  consoleError.mockRestore();
});

describe("ErrorBoundary", () => {
  it("shows the error card in place of a throwing page, keeps the rest, never shows the error text", () => {
    render(mount("/company/profile"));
    expect(screen.getByRole("alert").textContent).toContain("errorBoundary.title");
    expect(screen.getByText("sidebar")).toBeTruthy();
    expect(document.body.textContent).not.toContain("secret internal detail");
    expect(screen.getByRole("button", { name: "errorBoundary.reload" })).toBeTruthy();
    // the details go to the console only
    expect(consoleError.mock.calls.some((call) => String(call[0]).includes("[NOBO] page failed to render"))).toBe(true);
  });

  it("recovers when the route changes", () => {
    const view = render(mount("/company/profile"));
    expect(screen.queryByText("page content")).toBeNull();
    shouldThrow = false;
    view.rerender(mount("/company/profile")); // same route: the card stays
    expect(screen.getByRole("alert")).toBeTruthy();
    view.rerender(mount("/sales"));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("page content")).toBeTruthy();
  });

  it("does not remount a working page when the route key changes (its state is kept)", () => {
    shouldThrow = false;
    function Counter() {
      const [count, setCount] = useState(0);
      return <button onClick={() => setCount((value) => value + 1)}>count {count}</button>;
    }
    const view = render(<ErrorBoundary resetKey="a"><Counter /></ErrorBoundary>);
    fireEvent.click(screen.getByRole("button"));
    view.rerender(<ErrorBoundary resetKey="b"><Counter /></ErrorBoundary>);
    expect(screen.getByRole("button").textContent).toBe("count 1");
  });

  it("reload button reloads the page", () => {
    const reload = vi.fn();
    const original = window.location;
    Object.defineProperty(window, "location", { configurable: true, value: { ...original, reload } });
    try {
      render(mount("/x"));
      fireEvent.click(screen.getByRole("button", { name: "errorBoundary.reload" }));
      expect(reload).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(window, "location", { configurable: true, value: original });
    }
  });
});
