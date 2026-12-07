import "./kit.css";
import type { LucideIcon } from "lucide-react";

export type SmartButton = {
  id: string;
  label: string;
  /** The number (or short value) shown big. */
  count: number | string;
  icon?: LucideIcon;
  onClick?: () => void;
};

// The row of counters on top of a record ("3 Invoices", "1 Delivery"): each opens the related records.
export function SmartButtons({ items }: { items: SmartButton[] }) {
  if (items.length === 0) return null;
  return (
    <div className="kit-frame flex flex-wrap">
      {items.map(({ id, label, count, icon: Icon, onClick }) => (
        <button
          key={id}
          type="button"
          onClick={onClick}
          disabled={!onClick}
          className="kit-focus flex min-w-[8.5rem] items-center gap-2.5 border-s border-line px-3 py-2 text-start transition enabled:hover:bg-hover disabled:cursor-default"
        >
          {Icon && <Icon size={22} className="shrink-0 text-accent" aria-hidden="true" />}
          <span className="min-w-0 leading-tight">
            <span className="kit-num block text-base font-bold text-ink" dir="ltr">{count}</span>
            <span className="block truncate text-xs text-muted">{label}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
