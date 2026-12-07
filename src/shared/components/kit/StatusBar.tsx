import "./kit.css";
import { useI18n } from "../../../i18n/I18nContext";

export type Stage = { id: string; label: string };

export type StatusBarProps = {
  stages: Stage[];
  /** Id of the stage the record is in. */
  current: string;
  /** Makes the other stages buttons. Leave out for a read-only bar. */
  onStageClick?: (id: string) => void;
  /** An off-path state (Cancelled, Rejected): shown alone instead of the stages. */
  exception?: string;
  label?: string;
};

// Where a record is in its life: arrow-shaped stages, the current one filled.
export function StatusBar({ stages, current, onStageClick, exception, label }: StatusBarProps) {
  const { t } = useI18n();

  if (exception) {
    return (
      <span role="status" className="rounded border border-danger bg-danger-soft px-3 py-1 text-sm font-bold text-danger">
        {exception}
      </span>
    );
  }

  return (
    <ol className="flex flex-wrap" aria-label={label ?? t("kit.status.label")}>
      {stages.map((stage) => {
        const isCurrent = stage.id === current;
        const tone = isCurrent ? "bg-[var(--brand-blue-strong)] text-white" : "kit-raised text-muted";
        return (
          <li key={stage.id} aria-current={isCurrent ? "step" : undefined} data-stage={stage.id} className="flex">
            {onStageClick && !isCurrent ? (
              <button
                type="button"
                onClick={() => onStageClick(stage.id)}
                className={`kit-stage kit-focus py-1 text-sm font-bold transition hover:bg-hover hover:text-ink ${tone}`}
              >
                {stage.label}
              </button>
            ) : (
              <span className={`kit-stage py-1 text-sm font-bold ${tone}`}>{stage.label}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
