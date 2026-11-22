import { Keyboard, MessagesSquare, Ticket } from "lucide-react";
import { useI18n } from "../i18n/I18nContext";
import { useShortcutContext } from "../features/shortcuts/useShortcuts";
import { useCurrentPlatformAccess } from "../features/platform/hooks/usePlatform";
import { ROUTES } from "../utils/routes";

// Everything support-related in one sidebar section: the support tickets page (NOBO platform staff
// only, like the rest of the CRM), the support assistant chat and the keyboard-shortcuts help (everyone).
export function SupportNavItems({ activePath, navigate, collapsed }) {
  const { t } = useI18n();
  const { openHelp } = useShortcutContext();
  const accessQuery = useCurrentPlatformAccess();
  const isPlatformStaff = Boolean(accessQuery.data?.isPlatformStaff);

  const items = [
    isPlatformStaff && { key: "tickets", icon: Ticket, label: t("nav.supportTickets"), onClick: () => navigate(ROUTES.CRM_SUPPORT), active: activePath === ROUTES.CRM_SUPPORT },
    { key: "assistant", icon: MessagesSquare, label: t("nav.supportAssistant"), onClick: () => navigate(ROUTES.SUPPORT_ASSISTANT), active: activePath === ROUTES.SUPPORT_ASSISTANT },
    { key: "shortcuts", icon: Keyboard, label: t("header.shortcuts"), onClick: openHelp, active: false },
  ].filter(Boolean);

  return items.map(({ key, icon: Icon, label, onClick, active }) => (
    <button
      key={key}
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      data-active={active}
      className="nobo-sb-item"
    >
      <Icon size={20} className="nobo-sb-icon" />
      {collapsed ? <span className="nobo-sb-tip">{label}</span> : <span className="nobo-sb-label">{label}</span>}
    </button>
  ));
}
