import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let dir = "rtl";
vi.mock("../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key), lang: "en", dir }),
}));

import { SidebarView } from "./SidebarView";
import { buildSidebar } from "./sidebarModel";
import { MOCK_ROLES, mockSidebarData } from "./mockAccess";
import { FLYOUT_CLOSE_DELAY_MS, FLYOUT_OPEN_DELAY_MS } from "./useSidebarHooks";

// entry id -> the pages under it (label keys), exactly as the user would find them
const shape = (role, context) =>
  Object.fromEntries(buildSidebar(MOCK_ROLES[role](), context).flatMap((section) => section.entries.map((entry) => [entry.id, entry.items.map((item) => item.labelKey)])));

const go = vi.fn();
const mouse = { pointerType: "mouse" };
const entry = (id) => document.querySelector(`[data-sb-entry="${id}"]`);
const menu = () => screen.queryByRole("menu");
const renderSidebar = (props = {}, data = mockSidebarData("max")) =>
  render(
    <aside className="nobo-sidebar">
      <SidebarView data={data} activePath="/dashboard" go={go} {...props} />
    </aside>,
  );

beforeEach(() => {
  dir = "rtl";
  go.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("who sees what (same rules as before, new places)", () => {
  it("platform owner + company owner with every app and flag: 12 entries, every page", () => {
    expect(shape("max")).toEqual({
      home: ["layout.home"],
      pos: ["nav.pos"],
      kitchen: ["nav.kitchenOperations", "nav.kitchenAnalytics", "nav.kitchenConfiguration"],
      restaurant: ["nav.restaurantFloor", "nav.restaurantReservations", "nav.restaurantConfiguration"],
      sales: ["nav.sales"],
      stock: ["nav.inventoryOperations", "nav.inventoryConfiguration", "nav.purchaseOrders", "nav.suppliers"],
      products: ["nav.catalog", "nav.pricing", "nav.tax", "nav.payments"],
      company: [
        "nav.branches", "nav.companyProfile", "nav.invoiceTemplates", "nav.usersAccess", "nav.approvalPolicies", "nav.approvals",
        "nav.devicesOverview", "nav.devicesList", "nav.edgeAgents", "nav.deviceDiscovery", "nav.devicePrinting",
      ],
      zatca: ["nav.generationUnits", "nav.companyComplianceSettings", "nav.complianceMonitoring"],
      platform: ["nav.platformOverview", "nav.platformStaff", "nav.platformRegistrations", "nav.platformZatca", "nav.platformFeatures"],
      crm: ["nav.platformCustomers", "nav.crmLeads", "nav.crmDeals", "nav.crmRegistrationPipeline", "nav.crmOnboarding", "nav.crmHealth", "nav.crmSubscriptions", "nav.crmUpsell"],
      support: ["nav.supportTickets", "nav.supportAssistant", "header.shortcuts"],
    });
    expect(Object.keys(shape("max")).length).toBe(12);
    expect(Object.keys(shape("max", { showRegistration: true }))).toEqual(["home", "registration", "pos", "kitchen", "restaurant", "sales", "stock", "products", "company", "zatca", "platform", "crm", "support"]);
  });

  it("company owner, no platform access, internal flags off: no platform / CRM / analytics / discovery / assistant", () => {
    expect(shape("owner")).toEqual({
      home: ["layout.home"],
      pos: ["nav.pos"],
      kitchen: ["nav.kitchenOperations", "nav.kitchenConfiguration"],
      restaurant: ["nav.restaurantFloor", "nav.restaurantReservations", "nav.restaurantConfiguration"],
      sales: ["nav.sales"],
      stock: ["nav.inventoryOperations", "nav.inventoryConfiguration", "nav.purchaseOrders", "nav.suppliers"],
      products: ["nav.catalog", "nav.pricing", "nav.tax", "nav.payments"],
      company: [
        "nav.branches", "nav.companyProfile", "nav.invoiceTemplates", "nav.usersAccess", "nav.approvalPolicies", "nav.approvals",
        "nav.devicesOverview", "nav.devicesList", "nav.edgeAgents", "nav.devicePrinting",
      ],
      zatca: ["nav.generationUnits", "nav.companyComplianceSettings", "nav.complianceMonitoring"],
      support: ["header.shortcuts"],
    });
  });

  it("cashier limited to their own orders: home, POS and the shortcuts help only (the Sales page stays hidden)", () => {
    expect(shape("cashier")).toEqual({ home: ["layout.home"], pos: ["nav.pos"], support: ["header.shortcuts"] });
    const sections = buildSidebar(MOCK_ROLES.cashier());
    expect(sections.map((section) => section.id)).toEqual(["home", "operations", "support"]); // empty sections go with their headings
    // one visible page: the entry goes straight to it, and the support entry takes that page's own name
    const support = sections.at(-1).entries[0];
    expect(support.direct.action).toBe("shortcuts");
    expect(support.labelKey).toBe("header.shortcuts");
  });

  it("an entry with one visible page keeps its own name and goes straight there", () => {
    const access = MOCK_ROLES.owner();
    const onlyOperations = { ...access, hasPermission: (permission) => permission === "Kitchen.View" };
    const kitchen = buildSidebar({ ...onlyOperations, isOwner: false }).flatMap((section) => section.entries).find((item) => item.id === "kitchen");
    expect(kitchen.labelKey).toBe("nav.kitchen");
    expect(kitchen.direct.to).toBe("/kitchen");
  });

  it("flags stay hidden while they load, and the approvals count sits on the page and on its entry", () => {
    const loading = buildSidebar({ ...MOCK_ROLES.max(), featureOn: (code) => !code });
    expect(loading.flatMap((section) => section.entries).some((item) => item.id === "zatca")).toBe(false);

    const company = buildSidebar(MOCK_ROLES.owner(), { badges: { approvals: 4 } }).flatMap((section) => section.entries).find((item) => item.id === "company");
    expect(company.badgeCount).toBe(4);
    expect(company.items.find((item) => item.labelKey === "nav.approvals").badgeCount).toBe(4);
    expect(company.items.filter((item) => item.badgeCount > 0).length).toBe(1);
  });
});

describe("flyout panels", () => {
  it("hover opens after the delay, and moving into the panel keeps it open", () => {
    vi.useFakeTimers();
    renderSidebar();
    fireEvent.pointerEnter(entry("kitchen"), mouse);
    act(() => vi.advanceTimersByTime(FLYOUT_OPEN_DELAY_MS - 1));
    expect(menu()).toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(menu().getAttribute("aria-label")).toBe("nav.kitchen");
    expect(entry("kitchen").getAttribute("aria-expanded")).toBe("true");

    // crossing the gap: leave the entry, reach the panel before the close delay runs out
    fireEvent.pointerLeave(entry("kitchen"), mouse);
    act(() => vi.advanceTimersByTime(FLYOUT_CLOSE_DELAY_MS - 1));
    expect(menu()).not.toBeNull();
    fireEvent.pointerEnter(menu(), mouse);
    act(() => vi.advanceTimersByTime(1000));
    expect(menu()).not.toBeNull();

    // leaving the panel for good closes it
    fireEvent.pointerLeave(menu(), mouse);
    act(() => vi.advanceTimersByTime(FLYOUT_CLOSE_DELAY_MS));
    expect(menu()).toBeNull();
    expect(entry("kitchen").getAttribute("aria-expanded")).toBe("false");
  });

  it("a pointer that only passes over an entry opens nothing; touch does not hover", () => {
    vi.useFakeTimers();
    renderSidebar();
    fireEvent.pointerEnter(entry("kitchen"), mouse);
    act(() => vi.advanceTimersByTime(100));
    fireEvent.pointerLeave(entry("kitchen"), mouse);
    act(() => vi.advanceTimersByTime(1000));
    expect(menu()).toBeNull();

    fireEvent.pointerEnter(entry("kitchen"), { pointerType: "touch" });
    act(() => vi.advanceTimersByTime(1000));
    expect(menu()).toBeNull();
  });

  it("one panel at a time: hovering another entry swaps it", () => {
    vi.useFakeTimers();
    renderSidebar();
    fireEvent.click(entry("kitchen"), { detail: 1 });
    expect(menu().getAttribute("aria-label")).toBe("nav.kitchen");
    fireEvent.pointerEnter(entry("company"), mouse);
    act(() => vi.advanceTimersByTime(FLYOUT_OPEN_DELAY_MS));
    expect(screen.getAllByRole("menu").length).toBe(1);
    expect(menu().getAttribute("aria-label")).toBe("nav.company");
  });

  it("a click opens at once and a second click closes; a click after hover keeps it open", () => {
    vi.useFakeTimers();
    renderSidebar();
    fireEvent.click(entry("restaurant"), { detail: 1 });
    expect(menu()).not.toBeNull();
    fireEvent.click(entry("restaurant"), { detail: 1 });
    expect(menu()).toBeNull();

    fireEvent.pointerEnter(entry("restaurant"), mouse);
    act(() => vi.advanceTimersByTime(FLYOUT_OPEN_DELAY_MS));
    fireEvent.click(entry("restaurant"), { detail: 1 });
    expect(menu()).not.toBeNull();
  });

  it("closes on Escape, on a click outside, on choosing a page and on a route change", () => {
    const view = renderSidebar();
    const openKitchen = () => fireEvent.click(entry("kitchen"), { detail: 1 });

    openKitchen();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(menu()).toBeNull();

    openKitchen();
    fireEvent.pointerDown(document.body);
    expect(menu()).toBeNull();

    openKitchen();
    fireEvent.click(within(menu()).getByRole("menuitem", { name: "nav.kitchenConfiguration" }));
    expect(go).toHaveBeenCalledWith("/kitchen/admin");
    expect(menu()).toBeNull();

    openKitchen();
    view.rerender(
      <aside className="nobo-sidebar">
        <SidebarView data={mockSidebarData("max")} activePath="/sales" go={go} />
      </aside>,
    );
    expect(menu()).toBeNull();
  });

  it("an entry with a single page navigates directly and has no popup", () => {
    renderSidebar();
    expect(entry("sales").hasAttribute("aria-haspopup")).toBe(false);
    fireEvent.click(entry("sales"));
    expect(go).toHaveBeenCalledWith("/sales");
    expect(menu()).toBeNull();
    expect(entry("kitchen").getAttribute("aria-haspopup")).toBe("menu");
  });

  it("the shortcuts help opens its dialog instead of a page", () => {
    const onOpenShortcuts = vi.fn();
    renderSidebar({}, mockSidebarData("max", { onOpenShortcuts }));
    fireEvent.click(entry("support"), { detail: 1 });
    fireEvent.click(within(menu()).getByRole("menuitem", { name: "header.shortcuts" }));
    expect(onOpenShortcuts).toHaveBeenCalledTimes(1);
    expect(go).not.toHaveBeenCalled();
  });

  it("highlights the current page's entry and its item in the panel", () => {
    renderSidebar({ activePath: "/kitchen/admin" });
    expect(entry("kitchen").getAttribute("data-active")).toBe("true");
    expect(entry("restaurant").getAttribute("data-active")).toBe("false");
    fireEvent.click(entry("kitchen"), { detail: 1 });
    const current = within(menu()).getAllByRole("menuitem").filter((item) => item.getAttribute("aria-current") === "page");
    expect(current.map((item) => item.textContent)).toEqual(["nav.kitchenConfiguration"]);
    // a direct entry carries aria-current itself
    cleanup();
    renderSidebar({ activePath: "/sales" });
    expect(entry("sales").getAttribute("aria-current")).toBe("page");
  });

  it("a long panel is split: groups side by side, one long group in two columns; the badge shows on entry and page", () => {
    renderSidebar();
    fireEvent.click(entry("company"), { detail: 1 });
    expect(within(menu()).getAllByRole("group").map((group) => group.getAttribute("aria-label"))).toEqual(["nav.company", "nav.devices"]);
    expect(within(menu()).getAllByRole("menuitem").length).toBe(11);
    expect(within(entry("company")).getByLabelText('sidebar.pendingApprovals {"count":3}').textContent).toBe("3");
    expect(within(within(menu()).getByRole("menuitem", { name: /nav\.approvals/ })).getByText("3")).toBeTruthy();

    fireEvent.click(entry("crm"), { detail: 1 });
    const list = menu().querySelector(".nobo-sb-flyout-list");
    expect(list.getAttribute("data-columns")).toBe("2");
    expect(list.style.getPropertyValue("--sb-rows")).toBe("4");
  });
});

describe("keyboard", () => {
  it("arrows walk the entries and wrap", () => {
    renderSidebar();
    entry("home").focus();
    fireEvent.keyDown(entry("home"), { key: "ArrowDown" });
    expect(document.activeElement).toBe(entry("pos"));
    fireEvent.keyDown(entry("pos"), { key: "ArrowUp" });
    fireEvent.keyDown(entry("home"), { key: "ArrowUp" });
    expect(document.activeElement).toBe(entry("support"));
    fireEvent.keyDown(entry("support"), { key: "Home" });
    expect(document.activeElement).toBe(entry("home"));
    fireEvent.keyDown(entry("home"), { key: "End" });
    expect(document.activeElement).toBe(entry("support"));
  });

  it("RTL: ArrowLeft opens the panel and focuses its first page; ArrowRight goes back to the entry", () => {
    renderSidebar();
    entry("kitchen").focus();
    fireEvent.keyDown(entry("kitchen"), { key: "ArrowRight" });
    expect(menu()).toBeNull(); // the wrong way in RTL
    fireEvent.keyDown(entry("kitchen"), { key: "ArrowLeft" });
    const items = within(menu()).getAllByRole("menuitem");
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(items[0], { key: "ArrowDown" });
    expect(document.activeElement).toBe(items[1]);
    fireEvent.keyDown(items[1], { key: "End" });
    expect(document.activeElement).toBe(items[2]);
    fireEvent.keyDown(items[2], { key: "ArrowDown" });
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(items[0], { key: "ArrowRight" });
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(entry("kitchen"));
  });

  it("LTR: the arrows are mirrored", () => {
    dir = "ltr";
    renderSidebar();
    entry("kitchen").focus();
    fireEvent.keyDown(entry("kitchen"), { key: "ArrowLeft" });
    expect(menu()).toBeNull();
    fireEvent.keyDown(entry("kitchen"), { key: "ArrowRight" });
    const first = within(menu()).getAllByRole("menuitem")[0];
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(first, { key: "ArrowLeft" });
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(entry("kitchen"));
  });

  it("Enter / Space (a click without a pointer) opens and focuses the panel; Escape returns the focus; a mouse click does not move it", () => {
    renderSidebar();
    entry("restaurant").focus();
    fireEvent.click(entry("restaurant"), { detail: 0 });
    expect(document.activeElement).toBe(within(menu()).getAllByRole("menuitem")[0]);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(entry("restaurant"));

    fireEvent.click(entry("kitchen"), { detail: 1 });
    expect(document.activeElement).toBe(entry("restaurant"));
    // pages in the panel are reached with the arrows, not Tab
    expect(within(menu()).getAllByRole("menuitem").every((item) => item.tabIndex === -1)).toBe(true);
  });

  it("opening on the current page's entry focuses the current page", () => {
    renderSidebar({ activePath: "/kitchen/admin" });
    entry("kitchen").focus();
    fireEvent.keyDown(entry("kitchen"), { key: "ArrowLeft" });
    expect(document.activeElement.textContent).toBe("nav.kitchenConfiguration");
  });
});

describe("collapsed rail, drawer and bottom block", () => {
  it("collapsed: a group opens its panel with the entry's name as a header; expanded panels have no header", () => {
    renderSidebar({ collapsed: true });
    fireEvent.click(entry("kitchen"), { detail: 1 });
    expect(menu().querySelector(".nobo-sb-flyout-title").textContent).toBe("nav.kitchen");
    expect(go).not.toHaveBeenCalled();
    cleanup();
    renderSidebar();
    fireEvent.click(entry("kitchen"), { detail: 1 });
    expect(menu().querySelector(".nobo-sb-flyout-title")).toBeNull();
  });

  it("collapsed: one avatar button opens a panel with the user, company / branch switches, full dates, status, shortcuts and logout", () => {
    const actions = { onLogout: vi.fn(), onOpenShortcuts: vi.fn(), onSwitchCompany: vi.fn(), onSwitchBranch: vi.fn() };
    renderSidebar({ collapsed: true }, mockSidebarData("max", actions));
    expect(screen.queryByRole("button", { name: "header.logout" })).toBeNull();
    fireEvent.click(entry("__user"));
    const panel = screen.getByRole("group", { name: "owner@noboburger.test" });
    expect(panel.textContent).toContain("NOBO Burger - Riyadh");
    expect(panel.textContent).toContain("RUH-MAIN");
    expect(panel.textContent).toContain("layout.systemStatus: layout.allServices");
    expect(panel.querySelector(".nobo-sb-panel-dates").children.length).toBe(3); // time, full Gregorian, full Hijri
    fireEvent.click(within(panel).getByRole("button", { name: "sidebar.switchBranch" }));
    expect(actions.onSwitchBranch).toHaveBeenCalledTimes(1);
    fireEvent.click(entry("__user"));
    fireEvent.click(within(screen.getByRole("group", { name: "owner@noboburger.test" })).getByRole("button", { name: "header.logout" }));
    expect(actions.onLogout).toHaveBeenCalledTimes(1);
  });

  it("expanded: user, shortcuts and logout buttons, company / branch with switches only when offered, one date line with the full forms as its title", () => {
    const actions = { onLogout: vi.fn(), onOpenShortcuts: vi.fn(), onSwitchCompany: undefined, onSwitchBranch: vi.fn() };
    renderSidebar({}, mockSidebarData("owner", actions));
    // (this user also has the shortcuts help as a menu entry; the bottom block has its own button)
    const footer = within(document.querySelector(".nobo-sb-footer"));
    fireEvent.click(footer.getByRole("button", { name: "header.shortcuts" }));
    fireEvent.click(footer.getByRole("button", { name: "header.logout" }));
    expect(actions.onOpenShortcuts).toHaveBeenCalledTimes(1);
    expect(actions.onLogout).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "sidebar.switchCompany" })).toBeNull(); // only one company to be in
    fireEvent.click(screen.getByRole("button", { name: "sidebar.switchBranch" }));
    expect(actions.onSwitchBranch).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "owner@noboburger.test" }));
    expect(go).toHaveBeenCalledWith("/profile");
    expect(screen.getByRole("img", { name: "layout.systemStatus: layout.allServices" })).toBeTruthy();

    const clock = document.querySelector(".nobo-sb-clock");
    expect(clock.textContent.split(" · ").length).toBe(3);
    expect(clock.getAttribute("title").split("\n").length).toBe(2);
    expect(clock.getAttribute("title")).toMatch(/AH/);
  });

  it("drawer: groups open inline, with no side panel and no hover", () => {
    vi.useFakeTimers();
    renderSidebar({ variant: "drawer" });
    fireEvent.pointerEnter(entry("kitchen"), mouse);
    act(() => vi.advanceTimersByTime(1000));
    expect(menu()).toBeNull();
    expect(screen.queryByText("nav.kitchenConfiguration")).toBeNull();
    fireEvent.click(entry("kitchen"));
    expect(menu()).toBeNull();
    expect(entry("kitchen").getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(screen.getByText("nav.kitchenConfiguration"));
    expect(go).toHaveBeenCalledWith("/kitchen/admin");
    // headings are plain text, not buttons
    expect(screen.getByText("nav.section.operations").closest("button")).toBeNull();
  });
});

describe("after a new login", () => {
  it("the menu follows the access it is given, with no reload: cashier -> owner -> cashier", () => {
    const view = renderSidebar({}, mockSidebarData("cashier"));
    const ids = () => [...document.querySelectorAll(".nobo-sb-nav [data-sb-entry]")].map((button) => button.dataset.sbEntry);
    expect(ids()).toEqual(["home", "pos", "support"]);
    const rerender = (role) =>
      view.rerender(
        <aside className="nobo-sidebar">
          <SidebarView data={mockSidebarData(role)} activePath="/dashboard" go={go} />
        </aside>,
      );
    rerender("owner");
    expect(ids()).toEqual(["home", "pos", "kitchen", "restaurant", "sales", "stock", "products", "company", "zatca", "support"]);
    rerender("cashier");
    expect(ids()).toEqual(["home", "pos", "support"]);
  });
});

describe("headings never make the sidebar scroll", () => {
  const withHeights = (clientHeight, needed, run) => {
    const scroll = Object.getOwnPropertyDescriptor(Element.prototype, "scrollHeight");
    const client = Object.getOwnPropertyDescriptor(Element.prototype, "clientHeight");
    Object.defineProperty(Element.prototype, "scrollHeight", { configurable: true, get() { return this.classList?.contains("nobo-sb-nav") ? Math.max(needed[this.dataset.fit], clientHeight) : 0; } });
    Object.defineProperty(Element.prototype, "clientHeight", { configurable: true, get() { return this.classList?.contains("nobo-sb-nav") ? clientHeight : 0; } });
    try {
      run();
    } finally {
      Object.defineProperty(Element.prototype, "scrollHeight", scroll);
      Object.defineProperty(Element.prototype, "clientHeight", client);
    }
  };
  const needed = { 0: 582, 1: 522, 2: 470 }; // text headings, thin dividers, tighter rows
  const fit = () => document.querySelector(".nobo-sb-nav").dataset.fit;

  it("keeps the text while it fits, falls back to dividers, then to tighter rows", () => {
    withHeights(600, needed, () => { renderSidebar(); expect(fit()).toBe("0"); });
    cleanup();
    withHeights(582, needed, () => { renderSidebar(); expect(fit()).toBe("0"); }); // exactly fits
    cleanup();
    withHeights(581, needed, () => { renderSidebar(); expect(fit()).toBe("1"); });
    cleanup();
    withHeights(500, needed, () => { renderSidebar(); expect(fit()).toBe("2"); });
  });

  it("is measured again when the entries change", () => {
    withHeights(581, needed, () => {
      const view = renderSidebar({}, mockSidebarData("max"));
      expect(fit()).toBe("1");
      needed[0] = 300; // a much shorter menu
      view.rerender(
        <aside className="nobo-sidebar">
          <SidebarView data={mockSidebarData("cashier")} activePath="/dashboard" go={go} />
        </aside>,
      );
      expect(fit()).toBe("0");
      needed[0] = 582;
    });
  });
});
