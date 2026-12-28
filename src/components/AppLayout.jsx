import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { ChevronsLeft, Menu, X } from "lucide-react";
import NoboLogo from "./NoboLogo";
import logoDark from "../assets/nobo-logo-dark.png";
import logoLight from "../assets/nobo-logo-light.png";
import "../shared/components/odoo/odoo.css";
import { useI18n } from "../i18n/I18nContext";
import { ROUTES } from "../utils/routes";
import { SidebarView } from "./sidebar/SidebarView";
import { useSidebarData } from "./sidebar/useSidebarData";
import { ErrorBoundary, PageErrorCard } from "./ErrorBoundary";
import { useCompany } from "../features/companies/context/CompanyContext";
import { useMyCompanies } from "../features/companies/hooks/useCompanies";
import { setBusinessTimeZone } from "../shared/utils/businessDay";

const SIDEBAR_COLLAPSE_STORAGE_KEY = "nobo-sidebar-collapsed";
// Pages drawn flat, without borders or box backgrounds (see styles/borderless.css): kitchen,
// restaurant, purchases, suppliers, inventory (+ admin), sales and the catalog / pricing / tax /
// payment-method setup pages.
// The POS keeps its own look.
const BORDERLESS_ROUTE_PREFIXES = [
  ROUTES.KITCHEN,
  "/restaurant/",
  ROUTES.CATALOG_ADMIN,
  ROUTES.PRICING_ADMIN,
  ROUTES.TAX_ADMIN,
  ROUTES.PAYMENT_METHODS_ADMIN,
  ROUTES.PURCHASES,
  ROUTES.SUPPLIERS,
  ROUTES.INVENTORY,
  ROUTES.SALES,
];

// Pages that keep their cards but lose every border, with their own dark-mode background (see
// styles/noborder.css): the dashboard.
const NO_BORDER_ROUTE_PREFIXES = [ROUTES.DASHBOARD];

// `kit`: the page is built on shared/components/kit and keeps NOBO's own tokens (no `odoo-root`).
// `fill`: from 1024px up the page is exactly as tall as the window and does not scroll; the page decides
//         which of its parts scrolls (kit list pages: only the list body). Below 1024px it scrolls normally.
export default function AppLayout({ children, onLogout, kit = false, fill = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const activePath = (location?.hash && location.hash.replace("#", "")) || location?.pathname || ROUTES.DASHBOARD;
  const isPos = activePath === ROUTES.POS;
  const isBorderless = BORDERLESS_ROUTE_PREFIXES.some((prefix) => activePath.startsWith(prefix));
  const isNoBorder = NO_BORDER_ROUTE_PREFIXES.some((prefix) => activePath.startsWith(prefix));
  // Report review item أ: the pages' default periods are the current company's days (shared/utils/businessDay). Set before the page
  // body renders (it is this layout's child), so the reports' first state already uses it.
  const { currentCompanyId } = useCompany();
  const { data: myCompanies } = useMyCompanies(Boolean(currentCompanyId));
  setBusinessTimeZone(myCompanies?.find((company) => company.companyId === currentCompanyId)?.timeZone);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      const stored = localStorage.getItem(SIDEBAR_COLLAPSE_STORAGE_KEY);
      if (stored !== null) return stored === "true";
    } catch {
      // localStorage unavailable — fall through to the route-based default
    }
    return activePath === ROUTES.POS;
  });
  const toggleCollapsed = () => {
    setCollapsed((current) => {
      const next = !current;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSE_STORAGE_KEY, String(next));
      } catch {
        // localStorage unavailable — preference just won't persist
      }
      return next;
    });
  };
  const { t, dir } = useI18n();
  // Everything the sidebar shows (menu access, user, company / branch, counters). `onLogout` lets a page
  // (the POS) run its own logout steps.
  const sidebarData = useSidebarData();
  const sidebar = onLogout ? { ...sidebarData, onLogout } : sidebarData;

  // Mobile (below lg): the same sidebar as a slide-in drawer, opened from the top bar's menu
  // button. Any navigation from inside it closes it first.
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const navigateFromDrawer = (to) => {
    setMobileNavOpen(false);
    navigate(to);
  };
  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setMobileNavOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileNavOpen]);

  return (
    <div
      dir={dir}
      // --app-sidebar-w: the sidebar's CURRENT real width, exposed as a CSS var on this shared
      // ancestor (sidebar and <main> are flex siblings, so neither can read the other's own scoped
      // --sb-w/--sb-w-collapsed directly) so fixed-position POS elements anchored to the physical
      // right edge (FloatingOrderButton, PosStatusBar, OrderBottomSheet -- all deliberately anchored
      // to the physical side, not the logical one, per their own RTL-vs-chat-widget convention) can
      // offset themselves past it instead of rendering on top of it. Only set in `rtl`: that's the
      // only direction where the sidebar (first flex child, so visually at the inline-start side)
      // actually lands on the physical right where those elements anchor -- in `ltr` the sidebar
      // would be on the left instead, nowhere near them, so no offset is needed there.
      // nobo-shell: see sidebar.css -- the shell must not be a scroll container, so the sticky sidebar stays put.
      className={`bg-space nobo-shell min-h-screen w-full text-white flex flex-col lg:flex-row ${
        dir === "rtl" ? (collapsed ? "lg:[--app-sidebar-w:64px]" : "lg:[--app-sidebar-w:240px]") : ""
      }`}
    >
      {/* sidebar (RTL: sits on the right; the CSS is logical, so it mirrors with dir) */}
      <aside className="nobo-sidebar hidden lg:flex flex-col" data-collapsed={collapsed}>
        <div className="nobo-sb-top">
          {collapsed ? (
            <span className="nobo-sb-mark" aria-hidden="true">
              {/* Both crops are mounted; sidebar.css shows the one matching the sidebar's theme. */}
              <img src={logoDark} alt="" className="nobo-logo-dark" />
              <img src={logoLight} alt="" className="nobo-logo-light" />
            </span>
          ) : (
            <NoboLogo className="nobo-sb-logo" />
          )}
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? t("layout.expandSidebar") : t("layout.collapseSidebar")}
            aria-expanded={!collapsed}
            className="nobo-sb-toggle"
          >
            <ChevronsLeft size={16} />
            {collapsed && <span className="nobo-sb-tip">{t("layout.expandSidebar")}</span>}
          </button>
        </div>

        {/* Floating edge handle: pinned to the sidebar's own edge at mid-height, so it is always in reach. Same
            toggle as the one in the header; the chevron turns to say which way the sidebar will move. */}
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? t("layout.expandSidebar") : t("layout.collapseSidebar")}
          aria-expanded={!collapsed}
          className="nobo-sb-edge"
        >
          <ChevronsLeft size={16} />
        </button>

        {/* Its own boundary: a sidebar error never touches the page (a POS cart, the KDS board ...). */}
        <ErrorBoundary name="sidebar" resetKey={activePath}>
          <SidebarView data={sidebar} collapsed={collapsed} activePath={activePath} go={navigate} />
        </ErrorBoundary>
      </aside>

      {/* Mobile drawer (below lg): the same sidebar, always expanded, sliding in over a backdrop.
          Kept mounted so the slide can animate both ways; `inert` while closed keeps it out of
          tab order and screen readers. */}
      <div
        className="nobo-sidebar-backdrop"
        data-open={mobileNavOpen}
        onClick={() => setMobileNavOpen(false)}
        aria-hidden="true"
      />
      <aside
        id="nobo-mobile-nav"
        className="nobo-sidebar nobo-sidebar-drawer flex flex-col"
        data-collapsed="false"
        data-open={mobileNavOpen}
        aria-label={t("layout.menu")}
        inert={!mobileNavOpen}
      >
        <div className="nobo-sb-top">
          <NoboLogo className="nobo-sb-logo" />
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label={t("layout.closeMenu")}
            className="nobo-sb-toggle"
          >
            <X size={16} />
          </button>
        </div>
        <ErrorBoundary name="sidebar" resetKey={activePath}>
          <SidebarView data={sidebar} variant="drawer" activePath={activePath} go={navigateFromDrawer} />
        </ErrorBoundary>
      </aside>

      {/* main */}
      {/* Every back-office page takes the Odoo look (`odoo-root`: Odoo colour tokens, black buttons,
          see shared/components/odoo/odoo.css). The POS keeps its own touch-first design.
          A page built on shared/components/kit passes `kit`: it keeps NOBO's own tokens (no `odoo-root`). */}
      <main className={`min-w-0 flex-1 overflow-x-hidden ${fill ? "nobo-main-fill" : ""} ${isPos ? "p-1.5" : `${kit ? "" : "odoo-root "}p-3 sm:p-4 md:p-6`} ${isBorderless ? "nobo-borderless" : ""} ${isPos ? "nobo-pos-flat" : ""} ${isNoBorder ? "nobo-noborder" : ""}`}>
        {/* Mobile top bar (below lg): the menu button that opens the drawer, plus the logo. It
            replaces the old horizontal scrolling row of nav buttons. */}
        <div className={`flex items-center gap-2 lg:hidden ${isPos ? "mb-1.5" : "mb-3"}`}>
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label={t("layout.openMenu")}
            aria-expanded={mobileNavOpen}
            aria-controls="nobo-mobile-nav"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-gray-200 transition hover:bg-white/10"
          >
            <Menu size={20} />
          </button>
          <NoboLogo className="h-7 w-auto" />
        </div>
      
        {/* A page that fails to render shows an error card here; the sidebar keeps working and going to another
            page clears it. */}
        <ErrorBoundary name="page" resetKey={activePath} fallback={<PageErrorCard />}>
          {children}
        </ErrorBoundary>
      </main>
    </div>
  );
}
