import "./kit.css";
import type { ReactNode } from "react";

export type TotalsRow = { id: string; label: string; value: ReactNode };

export type TotalsSummaryProps = {
  /** Subtotal, discount, VAT ... */
  rows: TotalsRow[];
  /** The last, bold line. */
  total: { label: string; value: ReactNode };
};

// The totals block under a document's lines, at the end of the row; amounts are always left-to-right.
export function TotalsSummary({ rows, total }: TotalsSummaryProps) {
  return (
    <dl className="kit-frame ms-auto w-full max-w-xs text-sm">
      {rows.map((row) => (
        <div key={row.id} className="flex items-baseline justify-between gap-6 py-0.5">
          <dt className="text-muted">{row.label}</dt>
          <dd className="kit-num text-ink" dir="ltr">{row.value}</dd>
        </div>
      ))}
      <div className="mt-1 flex items-baseline justify-between gap-6 border-t border-line-strong pt-1.5">
        <dt className="text-base font-bold text-ink">{total.label}</dt>
        <dd className="kit-num text-lg font-bold text-ink" dir="ltr">{total.value}</dd>
      </div>
    </dl>
  );
}
