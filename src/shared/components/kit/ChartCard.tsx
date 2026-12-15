import "./kit.css";
import type { ReactNode } from "react";
import { BlockState, type BlockStatus } from "./BlockState";

export type ChartCardProps = {
  title: string;
  /** Legend or small controls, at the end of the title row. */
  actions?: ReactNode;
  status?: BlockStatus;
  emptyMessage?: string;
  errorMessage?: string;
  /** Height of the chart area in px (the card adds its title row), or "fill": the card takes the height its
   *  parent gives it and the body scrolls inside (a dashboard row that fills the window). */
  height?: number | "fill";
  children?: ReactNode;
};

// A titled block for a chart (or any compact content) with its own loading / empty / error state.
export function ChartCard({ title, actions, status = "ready", emptyMessage, errorMessage, height = 180, children }: ChartCardProps) {
  const fill = height === "fill";
  return (
    <section className={`kit-frame kit-surface flex min-w-0 flex-col border border-line ${fill ? "h-full min-h-0" : ""}`} aria-label={title}>
      <header className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
        <h2 className="truncate text-sm font-bold text-ink">{title}</h2>
        {actions && <div className="flex shrink-0 items-center gap-2 text-xs text-muted">{actions}</div>}
      </header>
      <div className={`min-h-0 px-3 py-2 ${fill ? "flex-1 overflow-y-auto" : ""}`} style={fill ? undefined : { height }} data-fill={fill || undefined}>
        <BlockState status={status} emptyMessage={emptyMessage} errorMessage={errorMessage} rows={4}>
          {children}
        </BlockState>
      </div>
    </section>
  );
}

// Colours for charts, read from the theme tokens so charts follow light / dark.
export const chartColors = {
  primary: "var(--brand-blue)",
  comparison: "var(--nobo-subtle)",
  grid: "var(--nobo-line)",
  axis: "var(--nobo-subtle)",
  positive: "var(--brand-green)",
  negative: "var(--brand-pink)",
};
