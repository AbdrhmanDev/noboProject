// DEV ONLY (opened as /dev/sidebar-mock.html on the Vite dev server; not part of the production build).
// The real sidebar with made-up users, to measure and look at it without a backend or a login.
//   ?role=max|owner|cashier  &reg=1 (adds the registration entry)  &collapsed=1  &lang=ar|en|es|de
//   &at=/sales (the active page)  &open=company (opens that entry's panel)  &theme=dark
import { createRoot } from "react-dom/client";
import "../index.css";
import { I18nProvider } from "../i18n/I18nProvider";
import { SidebarMockShell } from "./SidebarMockShell";

const params = new URLSearchParams(window.location.search);
if (params.get("lang")) {
  try {
    localStorage.setItem("nobo-lang", params.get("lang"));
  } catch {
    // ignore
  }
}
if (params.get("theme") === "dark") document.documentElement.removeAttribute("data-theme");

createRoot(document.getElementById("root")).render(
  <I18nProvider>
    <SidebarMockShell params={params} />
  </I18nProvider>,
);

// ?open=<entry id>: open that entry's panel once the page has rendered (for screenshots).
if (params.get("open")) {
  window.setTimeout(() => document.querySelector(`[data-sb-entry="${params.get("open")}"]`)?.click(), 400);
}
