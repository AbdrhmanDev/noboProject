import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeftRight, ChevronDown, ChevronLeft, Keyboard, LogOut, UserRound } from "lucide-react";
import { useI18n } from "../../i18n/I18nContext";
import { ROUTES } from "../../utils/routes";
import { buildSidebar, isEntryActive } from "./sidebarModel";
import { formatDateLine } from "./dateLine";
import { useFitLevel, useFlyout, useMinuteClock } from "./useSidebarHooks";

const USER_PANEL = "__user";
// One group with more pages than this is laid out in two columns, so a panel never needs to scroll.
const TWO_COLUMNS_FROM = 7;

// The sidebar's navigation and bottom block. It draws what `data` holds (see useSidebarData) and nothing else,
// so the same component serves the desktop sidebar, the mobile drawer and the mock page used for measurements.
//   variant "desktop": top-level entries only; an entry with several pages opens a flyout panel beside the
//                      sidebar (hover after a short delay, click, or keyboard). Never scrolls.
//   variant "drawer":  the same entries, expanding inline (touch screens: no hover, no room for a side panel).
export function SidebarView({ data, collapsed = false, variant = "desktop", activePath, go }) {
  const { t, lang, dir } = useI18n();
  const isDrawer = variant === "drawer";
  const iconOnly = collapsed && !isDrawer;
  const sections = buildSidebar(data.access, { showRegistration: data.showRegistration, badges: data.badges });
  const entries = sections.flatMap((section) => section.entries);
  const ShortcutHint = data.ShortcutHint;

  const navRef = useRef(null);
  const flyout = useFlyout();
  const { open, close } = flyout;
  const openEntry = open && open.id !== USER_PANEL ? entries.find((entry) => entry.id === open.id) : null;
  const openAccent = openEntry ? sections.find((section) => section.entries.includes(openEntry))?.accent : undefined;
  const [inlineOpen, setInlineOpen] = useState(() => new Set());

  // Headings give way before the sidebar scrolls (see useFitLevel). The drawer may scroll, so it keeps them.
  useFitLevel(navRef, [iconOnly, isDrawer, lang, entries.map((entry) => entry.id).join(","), sections.length]);

  const now = useMinuteClock();
  const dateLine = formatDateLine(now, lang);
  const statusText = `${t("layout.systemStatus")}: ${t("layout.allServices")}`;

  const focusEntry = (id) => navRef.current?.closest(".nobo-sidebar")?.querySelector(`[data-sb-entry="${id}"]`)?.focus();

  const activate = (item) => {
    close();
    go(item.to);
  };

  // Close on a route change, when the sidebar folds / unfolds, and when the window is resized.
  useEffect(() => {
    close();
  }, [activePath, collapsed, close]);
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!event.target.closest?.(".nobo-sb-flyout, [data-sb-entry]")) close();
    };
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      const insidePanel = Boolean(document.activeElement?.closest?.(".nobo-sb-flyout"));
      const id = open.id;
      close();
      if (insidePanel) focusEntry(id);
    };
    const onResize = () => close();
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
    };
  }, [open, close]);

  // Arrow keys walk the entries; the arrow that points away from the sidebar opens the entry's panel.
  const onNavKeyDown = (event) => {
    const button = event.target.closest?.("[data-sb-entry]");
    if (!button || isDrawer) return;
    const buttons = [...navRef.current.querySelectorAll("[data-sb-entry]")];
    const index = buttons.indexOf(button);
    const openKey = dir === "rtl" ? "ArrowLeft" : "ArrowRight";
    let target = -1;
    if (event.key === "ArrowDown") target = (index + 1) % buttons.length;
    else if (event.key === "ArrowUp") target = (index - 1 + buttons.length) % buttons.length;
    else if (event.key === "Home") target = 0;
    else if (event.key === "End") target = buttons.length - 1;
    else if (event.key === openKey && button.getAttribute("aria-haspopup")) {
      event.preventDefault();
      flyout.show(button.dataset.sbEntry, "keyboard");
      return;
    }
    if (target === -1) return;
    event.preventDefault();
    buttons[target].focus();
  };

  const badge = (count) => (count > 0 ? <span className="nobo-sb-count" aria-label={t("sidebar.pendingApprovals", { count })}>{count > 99 ? "99+" : count}</span> : null);

  const renderEntry = (entry) => {
    const active = isEntryActive(entry, activePath);
    const Icon = entry.icon;
    const label = t(entry.labelKey);
    const hasPanel = !entry.direct;

    if (!hasPanel) {
      return (
        <button
          key={entry.id}
          type="button"
          data-sb-entry={entry.id}
          onClick={() => activate(entry.direct)}
          onPointerEnter={(event) => event.pointerType === "mouse" && open && flyout.leave()}
          aria-label={label}
          aria-current={active ? "page" : undefined}
          data-active={active}
          className="nobo-sb-item"
        >
          <Icon size={20} className="nobo-sb-icon" />
          {iconOnly ? <span className="nobo-sb-tip">{label}</span> : <span className="nobo-sb-label">{label}</span>}
          {!iconOnly && badge(entry.badgeCount)}
          {!iconOnly && ShortcutHint && (entry.direct.shortcutAction || entry.shortcutAction) && <ShortcutHint action={entry.direct.shortcutAction || entry.shortcutAction} />}
        </button>
      );
    }

    if (isDrawer) {
      const expanded = inlineOpen.has(entry.id) || active;
      return (
        <div key={entry.id}>
          <button
            type="button"
            data-sb-entry={entry.id}
            onClick={() =>
              setInlineOpen((current) => {
                const next = new Set(current);
                if (!next.delete(entry.id)) next.add(entry.id);
                return next;
              })
            }
            aria-expanded={expanded}
            data-active={active}
            data-expanded={expanded}
            className="nobo-sb-item"
          >
            <Icon size={20} className="nobo-sb-icon" />
            <span className="nobo-sb-label">{label}</span>
            {badge(entry.badgeCount)}
            <ChevronDown size={16} className="nobo-sb-chevron" aria-hidden="true" />
          </button>
          {expanded && (
            <div className="nobo-sb-sub">
              {entry.groups.map((group) => (
                <div key={group.id} className="nobo-sb-sub-group">
                  {entry.groups.length > 1 && group.titleKey && <div className="nobo-sb-sub-title">{t(group.titleKey)}</div>}
                  {group.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => activate(item)}
                      aria-current={item.to === activePath ? "page" : undefined}
                      data-active={item.to === activePath}
                      className="nobo-sb-item"
                    >
                      <item.icon size={16} className="nobo-sb-icon" />
                      <span className="nobo-sb-label">{t(item.labelKey)}</span>
                      {badge(item.badgeCount)}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    const isOpen = open?.id === entry.id;
    return (
      <button
        key={entry.id}
        type="button"
        data-sb-entry={entry.id}
        // detail 0 = the click came from the keyboard (Enter / Space): the panel then takes the focus.
        onClick={(event) => flyout.toggle(entry.id, event.detail === 0 ? "keyboard" : "click")}
        onPointerEnter={(event) => event.pointerType === "mouse" && flyout.hoverEntry(entry.id)}
        onPointerLeave={(event) => event.pointerType === "mouse" && flyout.leave()}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? `nobo-sb-flyout-${entry.id}` : undefined}
        data-active={active}
        data-open={isOpen}
        className="nobo-sb-item"
      >
        <Icon size={20} className="nobo-sb-icon" />
        {!iconOnly && <span className="nobo-sb-label">{label}</span>}
        {iconOnly ? entry.badgeCount > 0 && <span className="nobo-sb-count-dot" aria-hidden="true" /> : badge(entry.badgeCount)}
        {!iconOnly && ShortcutHint && entry.shortcutAction && <ShortcutHint action={entry.shortcutAction} />}
        {!iconOnly && <ChevronLeft size={14} className="nobo-sb-more" aria-hidden="true" />}
      </button>
    );
  };

  const contextRow = (name, onSwitch, switchLabel) =>
    name ? (
      <span className="nobo-sb-context-item">
        <span className="nobo-sb-context-name" dir="auto" title={name}>{name}</span>
        {onSwitch && (
          <button type="button" onClick={() => { close(); onSwitch(); }} aria-label={switchLabel} title={switchLabel} className="nobo-sb-iconbtn" data-size="sm">
            <ArrowLeftRight size={13} aria-hidden="true" />
          </button>
        )}
      </span>
    ) : null;

  const avatar = (
    <span className="nobo-sb-avatar">
      {data.user.initial}
      <span className="nobo-sb-dot" role="img" aria-label={statusText} title={statusText} />
    </span>
  );

  return (
    <>
      <nav ref={navRef} className="nobo-sb-nav scrollbar-none" aria-label={t("layout.menu")} onKeyDown={onNavKeyDown}>
        {sections.map((section) => (
          <div key={section.id} className="nobo-sb-section" data-accent={section.accent}>
            {section.titleKey && (
              <div className="nobo-sb-heading">
                <span className="nobo-sb-heading-text">{t(section.titleKey)}</span>
                <span className="nobo-sb-heading-rule" aria-hidden="true" />
              </div>
            )}
            <div className="nobo-sb-items">{section.entries.map(renderEntry)}</div>
          </div>
        ))}
      </nav>

      {openEntry && (
        <Flyout
          key={openEntry.id}
          entry={openEntry}
          accent={openAccent}
          anchor={() => navRef.current?.querySelector(`[data-sb-entry="${openEntry.id}"]`)}
          showTitle={iconOnly}
          focusOnOpen={open.via === "keyboard"}
          activePath={activePath}
          dir={dir}
          ShortcutHint={ShortcutHint}
          badge={badge}
          onActivate={activate}
          onClose={() => { close(); focusEntry(openEntry.id); }}
          onPointerEnter={flyout.hoverPanel}
          onPointerLeave={flyout.leave}
        />
      )}

      <div className="nobo-sb-footer">
        {iconOnly ? (
          <button
            type="button"
            data-sb-entry={USER_PANEL}
            onClick={() => flyout.toggle(USER_PANEL, "click")}
            aria-label={data.user.email || t("profile.title")}
            aria-haspopup="true"
            aria-expanded={open?.id === USER_PANEL}
            className="nobo-sb-profile"
          >
            {avatar}
          </button>
        ) : (
          <>
            <div className="nobo-sb-user">
              <button type="button" onClick={() => go(ROUTES.PROFILE)} aria-label={data.user.email || t("profile.title")} className="nobo-sb-profile">
                {avatar}
                {data.user.email && <span className="nobo-sb-who-mail">{data.user.email}</span>}
              </button>
              <button type="button" onClick={data.onOpenShortcuts} aria-label={t("header.shortcuts")} title={t("header.shortcuts")} className="nobo-sb-iconbtn">
                <Keyboard size={16} aria-hidden="true" />
              </button>
              <button type="button" onClick={data.onLogout} aria-label={t("header.logout")} title={t("header.logout")} className="nobo-sb-iconbtn" data-tone="danger">
                <LogOut size={16} aria-hidden="true" />
              </button>
            </div>
            {(data.companyName || data.branchName) && (
              <div className="nobo-sb-context">
                {contextRow(data.companyName, data.onSwitchCompany, t("sidebar.switchCompany"))}
                {contextRow(data.branchName, data.onSwitchBranch, t("sidebar.switchBranch"))}
              </div>
            )}
            <div className="nobo-sb-clock" title={`${dateLine.gregorianFull}\n${dateLine.hijriFull}`}>{dateLine.short}</div>
          </>
        )}
      </div>

      {open?.id === USER_PANEL && iconOnly && (
        <FlyoutShell
          id="nobo-sb-flyout-user"
          anchor={() => navRef.current?.closest(".nobo-sidebar")?.querySelector(`[data-sb-entry="${USER_PANEL}"]`)}
          dir={dir}
          role="group"
          label={data.user.email || t("profile.title")}
        >
          <div className="nobo-sb-flyout-title">{data.user.email}</div>
          {(data.companyName || data.branchName) && (
            <div className="nobo-sb-context" data-stacked="true">
              {contextRow(data.companyName, data.onSwitchCompany, t("sidebar.switchCompany"))}
              {contextRow(data.branchName, data.onSwitchBranch, t("sidebar.switchBranch"))}
            </div>
          )}
          <div className="nobo-sb-panel-dates">
            <strong>{dateLine.clock}</strong>
            <span>{dateLine.gregorianFull}</span>
            <span>{dateLine.hijriFull}</span>
          </div>
          <div className="nobo-sb-panel-status"><span className="nobo-sb-dot" aria-hidden="true" />{statusText}</div>
          <div className="nobo-sb-flyout-list">
            <button type="button" className="nobo-sb-item" onClick={() => { close(); go(ROUTES.PROFILE); }}>
              <UserRound size={16} className="nobo-sb-icon" />
              <span className="nobo-sb-label">{t("profile.title")}</span>
            </button>
            <button type="button" className="nobo-sb-item" onClick={() => { close(); data.onOpenShortcuts?.(); }}>
              <Keyboard size={16} className="nobo-sb-icon" />
              <span className="nobo-sb-label">{t("header.shortcuts")}</span>
            </button>
            <button type="button" className="nobo-sb-item" data-tone="danger" onClick={() => { close(); data.onLogout?.(); }}>
              <LogOut size={16} className="nobo-sb-icon" />
              <span className="nobo-sb-label">{t("header.logout")}</span>
            </button>
          </div>
        </FlyoutShell>
      )}
    </>
  );
}

// The panel's box: fixed beside the sidebar at its anchor's height, then pulled back inside the viewport.
function FlyoutShell({ id, anchor, dir, role, label, children, panelRef, ...rest }) {
  const ownRef = useRef(null);
  const ref = panelRef || ownRef;

  useLayoutEffect(() => {
    const panel = ref.current;
    const anchorElement = anchor();
    const sidebar = anchorElement?.closest(".nobo-sidebar");
    if (!panel || !anchorElement || !sidebar) return;
    const margin = 8;
    const sidebarRect = sidebar.getBoundingClientRect();
    const anchorRect = anchorElement.getBoundingClientRect();
    if (dir === "rtl") {
      // `right` is measured from the viewport without its scrollbar, so use clientWidth, not innerWidth: on a
      // page that scrolls the panel would otherwise stand a scrollbar's width away from the sidebar.
      panel.style.right = `${Math.round(document.documentElement.clientWidth - sidebarRect.left)}px`;
      panel.style.left = "auto";
    } else {
      panel.style.left = `${Math.round(sidebarRect.right)}px`;
      panel.style.right = "auto";
    }
    const height = panel.getBoundingClientRect().height;
    const top = Math.max(margin, Math.min(anchorRect.top, document.documentElement.clientHeight - height - margin));
    panel.style.top = `${Math.round(top)}px`;
  });

  return (
    <div ref={ref} id={id} role={role} aria-label={label} className="nobo-sb-flyout" {...rest}>
      {children}
    </div>
  );
}

function Flyout({ entry, accent, anchor, showTitle, focusOnOpen, activePath, dir, ShortcutHint, badge, onActivate, onClose, onPointerEnter, onPointerLeave }) {
  const { t } = useI18n();
  const panelRef = useRef(null);
  const singleGroup = entry.groups.length === 1;

  useEffect(() => {
    if (!focusOnOpen) return;
    const items = panelRef.current?.querySelectorAll('[role="menuitem"]');
    if (!items?.length) return;
    ([...items].find((item) => item.getAttribute("aria-current")) || items[0]).focus();
  }, [focusOnOpen]);

  const onKeyDown = (event) => {
    const items = [...panelRef.current.querySelectorAll('[role="menuitem"]')];
    const index = items.indexOf(document.activeElement);
    const backKey = dir === "rtl" ? "ArrowRight" : "ArrowLeft";
    let target = -1;
    if (event.key === "ArrowDown") target = (index + 1) % items.length;
    else if (event.key === "ArrowUp") target = (index - 1 + items.length) % items.length;
    else if (event.key === "Home") target = 0;
    else if (event.key === "End") target = items.length - 1;
    else if (event.key === backKey || event.key === "Tab") {
      // Back to the entry. (Escape is handled once, for the whole sidebar.)
      event.preventDefault();
      onClose();
      return;
    }
    if (target === -1) return;
    event.preventDefault();
    items[target].focus();
  };

  return (
    <FlyoutShell
      id={`nobo-sb-flyout-${entry.id}`}
      panelRef={panelRef}
      anchor={anchor}
      dir={dir}
      role="menu"
      label={t(entry.labelKey)}
      data-accent={accent}
      onKeyDown={onKeyDown}
      onPointerEnter={(event) => event.pointerType === "mouse" && onPointerEnter()}
      onPointerLeave={(event) => event.pointerType === "mouse" && onPointerLeave()}
    >
      {showTitle && <div className="nobo-sb-flyout-title">{t(entry.labelKey)}</div>}
      <div className="nobo-sb-flyout-groups">
        {entry.groups.map((group) => {
          const twoColumns = singleGroup && group.items.length >= TWO_COLUMNS_FROM;
          return (
            <div key={group.id} className="nobo-sb-flyout-group" role="group" aria-label={group.titleKey ? t(group.titleKey) : undefined}>
              {!singleGroup && group.titleKey && <div className="nobo-sb-flyout-heading">{t(group.titleKey)}</div>}
              <div className="nobo-sb-flyout-list" style={twoColumns ? { "--sb-rows": Math.ceil(group.items.length / 2) } : undefined} data-columns={twoColumns ? 2 : 1}>
                {group.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    tabIndex={-1}
                    onClick={() => onActivate(item)}
                    aria-current={item.to === activePath ? "page" : undefined}
                    data-active={item.to === activePath}
                    className="nobo-sb-item"
                  >
                    <item.icon size={16} className="nobo-sb-icon" />
                    <span className="nobo-sb-label">{t(item.labelKey)}</span>
                    {badge(item.badgeCount)}
                    {ShortcutHint && item.shortcutAction && <ShortcutHint action={item.shortcutAction} />}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </FlyoutShell>
  );
}
