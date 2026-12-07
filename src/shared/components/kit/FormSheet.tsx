import "./kit.css";
import type { ReactNode } from "react";

export type FormSheetProps = {
  /** Record title, e.g. the order number. */
  title?: ReactNode;
  /** Small line above the title, e.g. "Sales order". */
  eyebrow?: ReactNode;
  /** SmartButtons, shown at the end of the sheet's top edge. */
  smartButtons?: ReactNode;
  children: ReactNode;
};

// The "sheet": the record's paper on the grey canvas. Everything about one record sits inside it.
export function FormSheet({ title, eyebrow, smartButtons, children }: FormSheetProps) {
  return (
    <section className="kit-frame mx-auto w-full max-w-5xl border border-line kit-surface shadow-[var(--shadow-surface)]">
      {smartButtons && <div className="flex justify-end border-b border-line">{smartButtons}</div>}
      <div className="space-y-5 px-6 py-5">
        {(title || eyebrow) && (
          <header>
            {eyebrow && <div className="text-xs font-bold text-subtle">{eyebrow}</div>}
            {title && <h1 className="text-3xl font-bold text-ink">{title}</h1>}
          </header>
        )}
        {children}
      </div>
    </section>
  );
}

export type FormHeaderProps = {
  /** Action buttons (Confirm, Print, Cancel ...), at the start. */
  actions?: ReactNode;
  /** The StatusBar, at the end. */
  status?: ReactNode;
};

// The strip above the sheet: what you can do with the record, and where it is in its life.
export function FormHeader({ actions, status }: FormHeaderProps) {
  return (
    <div className="kit-frame flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line kit-surface px-4 py-2">
      <div className="flex flex-wrap items-center gap-1.5">{actions}</div>
      {status}
    </div>
  );
}
