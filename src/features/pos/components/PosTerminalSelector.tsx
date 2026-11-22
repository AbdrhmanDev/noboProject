import { ArrowLeft, Monitor, RefreshCw } from "lucide-react";
import { EmptyState, ErrorState, PageLoader } from "../../../shared/components/ui";
import { useI18n } from "../../../i18n/I18nContext";
import { useBranch } from "../../branches/context/BranchContext";
import { useMyBranches } from "../../branches/hooks/useBranches";
import { useCompany } from "../../companies/context/CompanyContext";
import { usePos } from "../context/PosContext";
import { isTerminalEnterable, usePosTerminals } from "../hooks/usePosTerminals";
import type { PosTerminal } from "../types/pos.types";
import { shiftOpenDuration as openDuration, shiftOpenedAt as openedAt } from "../utils/shiftTime";

function TerminalCard({ terminal, onSelect }: { terminal: PosTerminal; onSelect: () => void }) {
  const { t, lang } = useI18n();
  const enterable = isTerminalEnterable(terminal.status);
  const shift = terminal.openShift;

  const state = !enterable
    ? { chip: "bg-warning-soft text-warning", label: t("pos.terminals.suspended") }
    : shift
      ? { chip: "bg-success-soft text-success", label: t("pos.terminals.shiftOpenFor", { duration: openDuration(shift.openedAtUtc, lang) }) }
      : { chip: "bg-inset text-muted", label: t("pos.terminals.noShift") };

  return (
    <button
      type="button"
      disabled={!enterable}
      onClick={onSelect}
      className={`flex min-h-[230px] flex-col gap-3.5 rounded-[18px] border bg-surface p-[18px] text-start transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent enabled:hover:shadow-md enabled:active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-75 ${
        enterable ? "border-accent/25 shadow-sm" : "border-line"
      }`}
    >
      <div className="flex items-center gap-3">
        <span className={`grid h-[52px] w-[52px] shrink-0 place-items-center rounded-[14px] ${enterable ? "bg-accent-soft text-accent" : "bg-inset text-subtle"}`}>
          <Monitor size={26} />
        </span>
        <div className="min-w-0">
          <div className="truncate text-[19px] font-black leading-snug text-ink">{terminal.name}</div>
          <bdi className="block truncate font-mono text-[13px] font-semibold text-subtle">{terminal.code}</bdi>
        </div>
      </div>

      <span className={`inline-flex items-center gap-2 self-start rounded-full px-3 py-1.5 text-sm font-extrabold ${state.chip}`}>
        <span className="h-2 w-2 rounded-full bg-current" aria-hidden="true" />
        {state.label}
      </span>

      <p className="text-sm leading-7 text-muted">
        {!enterable
          ? t("pos.terminals.suspendedHint")
          : shift
            ? t("pos.terminals.openedAt", { time: openedAt(shift.openedAtUtc, lang) })
            : t("pos.terminals.noShiftHint")}
      </p>

      {/* Inline colours: GlobalStyle's light-theme `button` rule forces dark text on descendants. */}
      <span
        style={enterable ? { color: shift ? "#fff" : "var(--color-accent)" } : undefined}
        className={`mt-auto flex h-[52px] items-center justify-center gap-2 rounded-xl text-base font-black ${
          !enterable ? "bg-inset text-subtle" : shift ? "bg-accent" : "bg-accent-soft"
        }`}
      >
        {!enterable ? t("pos.terminals.unavailable") : shift ? t("pos.terminals.continueShift") : t("pos.terminals.openShift")}
        {enterable && <ArrowLeft size={18} className="ltr:-scale-x-100" />}
      </span>
    </button>
  );
}

export function PosTerminalSelector() {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const { selectPosTerminal } = usePos();
  const { data: branches = [] } = useMyBranches(currentCompanyId);
  const { data: terminals, isLoading, isError, refetch, isFetching } = usePosTerminals(currentCompanyId, currentBranchId);

  if (isLoading) return <PageLoader label={t("pos.terminals.loading")} />;
  if (isError) return <ErrorState title={t("pos.terminals.loadError")} message={t("pos.terminals.loadErrorHint")} />;
  if (!terminals?.length) return <EmptyState title={t("pos.terminals.none")} message={t("pos.terminals.noneHint")} />;

  const branchName = branches.find((branch: { branchId: string }) => branch.branchId === currentBranchId)?.name;
  const activeCount = terminals.filter((terminal) => isTerminalEnterable(terminal.status)).length;

  return (
    <section className="mx-auto max-w-[1180px] px-1 py-4 sm:px-3">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-black text-ink">{t("pos.terminals.title")}</h1>
          <p className="mt-1 text-[15px] text-muted">
            {branchName && (
              <>
                {t("dash.branch")}: <bdi className="font-bold text-ink">{branchName}</bdi> ·{" "}
              </>
            )}
            {activeCount
              ? t("pos.terminals.activeCount", { active: activeCount, total: terminals.length })
              : t("pos.terminals.noneActive")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex h-12 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-[15px] font-bold text-ink transition hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw size={16} className={isFetching ? "animate-spin" : ""} />
          {t("pos.terminals.refresh")}
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {terminals.map((terminal) => (
          <TerminalCard key={terminal.posTerminalId} terminal={terminal} onSelect={() => selectPosTerminal(terminal.posTerminalId)} />
        ))}
      </div>
    </section>
  );
}
