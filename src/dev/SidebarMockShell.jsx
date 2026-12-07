// DEV ONLY: the frame of dev/sidebar-mock.html (see sidebarMock.jsx).
import { useState } from "react";
import { ChevronsLeft } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";
import NoboLogo from "../components/NoboLogo";
import logoDark from "../assets/nobo-logo-dark.png";
import logoLight from "../assets/nobo-logo-light.png";
import { SidebarView } from "../components/sidebar/SidebarView";
import { mockSidebarData } from "../components/sidebar/mockAccess";

export function SidebarMockShell({ params }) {
  const { dir, t } = useI18n();
  const [collapsed, setCollapsed] = useState(params.get("collapsed") === "1");
  const [activePath, setActivePath] = useState(params.get("at") || "/dashboard");
  const data = mockSidebarData(params.get("role") || "max", { showRegistration: params.get("reg") === "1" });

  return (
    <div dir={dir} className="nobo-root">
      <div className="bg-space flex min-h-screen w-full flex-row text-white">
        {/* Same markup as AppLayout's desktop sidebar. */}
        <aside className="nobo-sidebar flex flex-col" data-collapsed={collapsed}>
          <div className="nobo-sb-top">
            {collapsed ? (
              <span className="nobo-sb-mark" aria-hidden="true">
                <img src={logoDark} alt="" className="nobo-logo-dark" />
                <img src={logoLight} alt="" className="nobo-logo-light" />
              </span>
            ) : (
              <NoboLogo className="nobo-sb-logo" />
            )}
            <button type="button" onClick={() => setCollapsed((value) => !value)} aria-label={t("layout.collapseSidebar")} className="nobo-sb-toggle">
              <ChevronsLeft size={16} />
            </button>
          </div>
          <SidebarView data={data} collapsed={collapsed} activePath={activePath} go={setActivePath} />
        </aside>
        <main className="min-w-0 flex-1 p-6 text-sm" style={{ color: "var(--nobo-text)" }}>
          <p>Sidebar mock — role: {params.get("role") || "max"} — active page: <span dir="ltr">{activePath}</span></p>
        </main>
      </div>
    </div>
  );
}
