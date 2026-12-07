import "./kit.css";
import { BarChart3, KanbanSquare, List, Table2, type LucideIcon } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";

export type ViewId = "list" | "kanban" | "graph" | "pivot";

export type ViewSwitcherProps = {
  /** Only the views this page has, in the order to show them. */
  views: ViewId[];
  current: ViewId;
  onChange: (view: ViewId) => void;
};

const ICONS: Record<ViewId, LucideIcon> = { list: List, kanban: KanbanSquare, graph: BarChart3, pivot: Table2 };

// One pressed button per view. A page with a single view shows nothing.
export function ViewSwitcher({ views, current, onChange }: ViewSwitcherProps) {
  const { t } = useI18n();
  if (views.length < 2) return null;

  return (
    <div className="kit-frame flex overflow-hidden rounded-md border border-line-strong" role="group" aria-label={t("kit.views.label")}>
      {views.map((view, index) => {
        const Icon = ICONS[view];
        const active = view === current;
        return (
          <button
            key={view}
            type="button"
            onClick={() => onChange(view)}
            aria-pressed={active}
            aria-label={t(`kit.views.${view}`)}
            title={t(`kit.views.${view}`)}
            className={`kit-focus grid h-7 w-8 place-items-center transition ${index > 0 ? "border-s border-line-strong" : ""} ${
              active ? "bg-accent-soft text-accent" : "text-muted hover:bg-hover"
            }`}
          >
            <Icon size={15} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
