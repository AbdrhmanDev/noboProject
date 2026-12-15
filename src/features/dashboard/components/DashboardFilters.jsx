import { useI18n } from "../../../i18n/I18nContext";
import { PERIODS } from "../utils/dashboardPeriods";

export const ALL_BRANCHES = "all";

// Branch (only when the user has more than one) and period. Both are this page's own choice; the branch
// the rest of the app works in is not changed by them.
export function DashboardFilters({ branches, branchId, onBranchChange, period, onPeriodChange }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap items-center gap-2">
      {branches.length > 1 && (
        <label className="flex items-center gap-2 text-sm text-muted">
          <span className="font-bold">{t("dash.filter.branch")}</span>
          <select
            value={branchId}
            onChange={(event) => onBranchChange(event.target.value)}
            className="kit-frame min-h-9 border border-line bg-surface px-2 text-sm font-bold text-ink"
            data-testid="dash-branch"
          >
            <option value={ALL_BRANCHES}>{t("dash.filter.allBranches")}</option>
            {branches.map((branch) => (
              <option key={branch.branchId} value={branch.branchId}>{branch.name}</option>
            ))}
          </select>
        </label>
      )}
      <div className="kit-frame flex gap-0.5 border border-line bg-surface p-0.5" role="group" aria-label={t("dash.period")}>
        {PERIODS.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => onPeriodChange(value)}
            aria-pressed={period === value}
            // Inline colour: GlobalStyle's light-theme `button` rule would otherwise win over the class.
            style={period === value ? { color: "var(--nobo-canvas)" } : undefined}
            className={`min-h-8 rounded px-3 text-sm font-bold transition ${period === value ? "bg-ink" : "text-muted hover:bg-hover hover:text-ink"}`}
          >
            {t(`dash.period.${value}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
