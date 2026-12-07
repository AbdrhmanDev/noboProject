import "./kit.css";
import type { ReactNode } from "react";
import { useI18n } from "../../../i18n/I18nContext";
import { Pager, type PagerProps } from "./Pager";
import { SearchBar, type SearchBarProps } from "./SearchBar";
import { ViewSwitcher, type ViewSwitcherProps } from "./ViewSwitcher";

export type Breadcrumb = { label: string; href?: string; onClick?: () => void };

export type ControlPanelProps = {
  /** The last one is the current page (plain text); earlier ones are links. */
  breadcrumbs: Breadcrumb[];
  /** Main buttons, e.g. <Button variant="primary">New</Button>. */
  actions?: ReactNode;
  search?: SearchBarProps;
  views?: ViewSwitcherProps;
  pager?: PagerProps;
};

// The bar on top of every back-office screen: actions + breadcrumbs at the start, search in the middle,
// pager + view switcher at the end. Every part is optional; all state belongs to the page.
export function ControlPanel({ breadcrumbs, actions, search, views, pager }: ControlPanelProps) {
  const { t } = useI18n();

  return (
    <div className="kit-frame flex flex-wrap items-center gap-x-4 gap-y-2 border border-line kit-surface px-4 py-2">
      <div className="flex min-w-0 items-center gap-3">
        {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
        <nav aria-label={t("kit.breadcrumbs")} className="min-w-0">
          <ol className="flex min-w-0 flex-wrap items-center gap-1.5 text-base">
            {breadcrumbs.map((crumb, index) => {
              const last = index === breadcrumbs.length - 1;
              return (
                <li key={`${crumb.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
                  {index > 0 && <span className="text-subtle" aria-hidden="true">/</span>}
                  {last ? (
                    <span aria-current="page" className="truncate font-bold text-ink">{crumb.label}</span>
                  ) : crumb.href ? (
                    <a href={crumb.href} onClick={crumb.onClick} className="kit-focus truncate rounded text-accent hover:underline">{crumb.label}</a>
                  ) : crumb.onClick ? (
                    <button type="button" onClick={crumb.onClick} className="kit-focus truncate rounded text-accent hover:underline">{crumb.label}</button>
                  ) : (
                    <span className="truncate text-muted">{crumb.label}</span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      </div>

      {search && <div className="order-last flex w-full min-w-0 md:order-none md:w-auto md:max-w-xl md:flex-1 md:basis-64"><SearchBar {...search} /></div>}

      {(pager || views) && (
        <div className="ms-auto flex shrink-0 items-center gap-3">
          {pager && <Pager {...pager} />}
          {views && <ViewSwitcher {...views} />}
        </div>
      )}
    </div>
  );
}
