import "./kit.css";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { BlockState, type BlockStatus } from "./BlockState";

export type KpiDelta = {
  current: number;
  previous: number | null | undefined;
  /** false for figures where a rise is bad (refunds). Default true. */
  goodWhenUp?: boolean;
  /** What it is compared with, e.g. "vs Tue last week, until 14:30". */
  label?: string;
  /** Shown instead of the change when there is nothing to compare with (previous 0 or empty). */
  noComparisonLabel?: string;
};

export type KpiTileProps = {
  label: string;
  /** Already formatted (number, money). */
  value: string;
  /** Extra text on hover (e.g. the figure without VAT). */
  title?: string;
  delta?: KpiDelta;
  status?: BlockStatus;
};

/** Percentage change, or null when there is nothing fair to compare with (no previous value, or 0). */
export function percentChange(current: number, previous: number | null | undefined): number | null {
  if (previous === null || previous === undefined || previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

// One headline figure with its change against a comparison period: an arrow, the percentage, and a tone
// that says whether the change is good (green) or bad (red) for this figure.
export function KpiTile({ label, value, title, delta, status = "ready" }: KpiTileProps) {
  const { t } = useI18n();
  const change = delta ? percentChange(delta.current, delta.previous) : null;
  const direction = change === null || Math.abs(change) < 0.05 ? "flat" : change > 0 ? "up" : "down";
  const good = direction === "flat" ? null : (direction === "up") === (delta?.goodWhenUp ?? true);
  const tone = good === null ? "text-subtle" : good ? "text-success" : "text-danger";
  const Icon = direction === "up" ? ArrowUpRight : direction === "down" ? ArrowDownRight : Minus;

  return (
    <div className="kit-frame kit-surface min-w-0 border border-line px-3 py-2.5" data-kpi={label}>
      <div className="truncate text-xs font-bold text-muted">{label}</div>
      <BlockState status={status} rows={1}>
        <div className="mt-0.5 flex items-baseline gap-2">
          <span className="kit-num truncate text-2xl font-bold text-ink" dir="ltr" title={title}>{value}</span>
        </div>
        {delta && (
          <div className={`mt-0.5 flex items-center gap-1 text-xs ${tone}`} data-direction={direction} data-good={good === null ? undefined : String(good)}>
            {change === null ? (
              <span className="truncate text-subtle" data-no-comparison>{delta.noComparisonLabel ?? t("kit.kpi.noComparison")}</span>
            ) : (
              <>
                <Icon size={13} aria-hidden="true" className="shrink-0" />
                <span className="kit-num" dir="ltr">{`${change > 0 ? "+" : ""}${change.toFixed(1)}%`}</span>
                <span className="truncate text-subtle">{delta.label ?? t("kit.kpi.vsPrevious")}</span>
              </>
            )}
          </div>
        )}
      </BlockState>
    </div>
  );
}
