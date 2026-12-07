import "./kit.css";
import { useI18n } from "../../../i18n/I18nContext";

export type ActivityEvent = {
  id: string;
  /** Who did it. The avatar shows the first letter. */
  who: string;
  /** When, already formatted by the page. */
  at: string;
  text: string;
};

export type ActivityLogProps = {
  events: ActivityEvent[];
  title?: string;
  emptyLabel?: string;
};

// The record's history, newest first as given. Read-only: what happened, by whom, when.
export function ActivityLog({ events, title, emptyLabel }: ActivityLogProps) {
  const { t } = useI18n();
  const heading = title ?? t("kit.activity.title");

  return (
    <aside aria-label={heading} className="kit-frame border border-line kit-surface">
      <h2 className="border-b border-line px-4 py-2 text-sm font-bold text-ink">{heading}</h2>
      {events.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-subtle">{emptyLabel ?? t("kit.activity.empty")}</p>
      ) : (
        <ol className="divide-y divide-line">
          {events.map((event) => (
            <li key={event.id} className="flex gap-3 px-4 py-3">
              <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-bold text-accent">
                {[...event.who.trim()][0]?.toUpperCase() ?? "?"}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-sm font-bold text-ink">{event.who}</span>
                  <time className="kit-num text-xs text-subtle" dir="ltr">{event.at}</time>
                </div>
                <p className="mt-0.5 whitespace-pre-line break-words text-sm text-muted">{event.text}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}
