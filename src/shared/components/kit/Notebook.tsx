import "./kit.css";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { isRtl } from "./listUtils";

export type NotebookTab = { id: string; label: string; content: ReactNode; disabled?: boolean };

export type NotebookProps = {
  tabs: NotebookTab[];
  /** Tab to open first (default: the first one). */
  defaultTab?: string;
  /** Pass with onTabChange when the page must own the open tab (e.g. keep it in the URL). */
  activeTab?: string;
  onTabChange?: (id: string) => void;
  label?: string;
};

// Tabs inside a record. Arrow keys move between tabs (following the reading direction), Home / End jump
// to the first / last; only the open tab is in the Tab order.
export function Notebook({ tabs, defaultTab, activeTab, onTabChange, label }: NotebookProps) {
  const baseId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [internal, setInternal] = useState(defaultTab ?? tabs.find((tab) => !tab.disabled)?.id ?? "");
  const wanted = activeTab ?? internal;
  const current = tabs.find((tab) => tab.id === wanted && !tab.disabled) ?? tabs.find((tab) => !tab.disabled);

  const select = (id: string) => {
    if (activeTab === undefined) setInternal(id);
    onTabChange?.(id);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const enabled = tabs.filter((tab) => !tab.disabled);
    const index = enabled.findIndex((tab) => tab.id === current?.id);
    if (index === -1) return;
    const forward = isRtl(event.currentTarget) ? "ArrowLeft" : "ArrowRight";
    const backward = isRtl(event.currentTarget) ? "ArrowRight" : "ArrowLeft";
    let next = -1;
    if (event.key === forward) next = (index + 1) % enabled.length;
    else if (event.key === backward) next = (index - 1 + enabled.length) % enabled.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = enabled.length - 1;
    if (next === -1) return;
    event.preventDefault();
    select(enabled[next].id);
    listRef.current?.querySelector<HTMLElement>(`[data-tab="${enabled[next].id}"]`)?.focus();
  };

  return (
    <div className="kit-frame">
      <div ref={listRef} role="tablist" aria-label={label} onKeyDown={onKeyDown} className="flex flex-wrap border-b border-line-strong">
        {tabs.map((tab) => {
          const selected = tab.id === current?.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`${baseId}-tab-${tab.id}`}
              data-tab={tab.id}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              disabled={tab.disabled}
              onClick={() => select(tab.id)}
              className={`kit-focus -mb-px border border-b-0 px-3.5 py-1.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                selected ? "border-line-strong kit-surface text-ink" : "border-transparent text-accent hover:bg-hover"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {current && (
        <div role="tabpanel" id={`${baseId}-panel-${current.id}`} aria-labelledby={`${baseId}-tab-${current.id}`} tabIndex={0} className="kit-focus pt-3">
          {current.content}
        </div>
      )}
    </div>
  );
}
