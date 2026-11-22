import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, Settings } from "lucide-react";
import AppLayout from "../../components/AppLayout";
import { EmptyState, ErrorState, LoadingState } from "../../shared/components/ui";
import { useI18n } from "../../i18n/I18nContext";
import { useBranch } from "../../features/branches/context/BranchContext";
import { useCompany } from "../../features/companies/context/CompanyContext";
import { useHasPermission } from "../../features/companies/hooks/useCompanies";
import {
  useAllOpenKitchenTickets,
  useKitchenTicketActions,
  useKitchenTicketPrintJobs,
  useOperationalKitchenStations,
  usePrintJobsByDocumentId,
} from "../../features/kitchen/hooks/useKitchen";
import { KitchenTicketCard } from "../../features/kitchen/components/KitchenTicketCard";
import { ROUTES } from "../../utils/routes";

const KITCHEN_VIEW_PERMISSION = "Kitchen.View";
const KITCHEN_MANAGE_PERMISSION = "Kitchen.Manage";

// Card footprint used to work out how many orders fit on one screen.
const CARD_MIN_WIDTH = 300;
const CARD_HEIGHT = 420;
const GRID_GAP = 16;
// Room kept under the board for the pager and the page's bottom padding.
const BOARD_BOTTOM_RESERVE = 96;

// How many card columns / rows fit in the board's box, so one page is exactly one screen.
function useBoardCapacity(dependency) {
  const boardRef = useRef(null);
  const [capacity, setCapacity] = useState({ cols: 3, rows: 1 });

  useEffect(() => {
    const measure = () => {
      const board = boardRef.current;
      if (!board) return;

      const height = window.innerHeight - board.getBoundingClientRect().top - BOARD_BOTTOM_RESERVE;
      const cols = Math.max(1, Math.floor((board.clientWidth + GRID_GAP) / (CARD_MIN_WIDTH + GRID_GAP)));
      const rows = Math.max(1, Math.floor((height + GRID_GAP) / (CARD_HEIGHT + GRID_GAP)));
      setCapacity((current) => (current.cols === cols && current.rows === rows ? current : { cols, rows }));
    };

    measure();
    window.addEventListener("resize", measure);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    if (observer && boardRef.current) observer.observe(boardRef.current);

    return () => {
      window.removeEventListener("resize", measure);
      observer?.disconnect();
    };
  }, [dependency]);

  return [boardRef, capacity];
}

// Current time, refreshed every second, for the header clock and each ticket's waiting time.
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

// Big clock and today's date, in the UI language, Gregorian calendar, Latin digits, device time zone.
function KitchenClock({ now }) {
  const { lang } = useI18n();
  const locale = `${lang}-u-ca-gregory-nu-latn`;
  const date = new Date(now);
  return (
    <div className="text-end leading-tight">
      <div className="text-[26px] font-black tabular-nums text-ink">
        {new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", second: "2-digit" }).format(date)}
      </div>
      <div className="text-sm font-bold text-muted">
        {new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(date)}
      </div>
    </div>
  );
}

function SectionTab({ label, count, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex h-11 shrink-0 items-center gap-2 rounded-full border px-5 text-sm font-bold transition ${
        active
          ? "border-accent bg-accent text-white shadow-[var(--shadow-surface)]"
          : "border-line bg-surface text-muted hover:border-line-strong hover:bg-hover hover:text-ink"
      }`}
    >
      {label}
      <span
        className={`grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-xs font-black ${
          active ? "bg-white/25 text-white" : "bg-inset text-muted"
        }`}
      >
        {count}
      </span>
    </button>
  );
}

function Pager({ page, pageCount, onChange }) {
  const { t } = useI18n();
  if (pageCount <= 1) return null;

  const pages = Array.from({ length: pageCount }, (_, index) => index);
  const btn =
    "grid h-10 min-w-10 place-items-center rounded-xl border px-3 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <nav className="flex items-center justify-center gap-2" aria-label={t("kitchen.pager.navLabel")}>
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page === 0}
        aria-label={t("kitchen.pager.previousPage")}
        className={`${btn} border-line bg-surface text-muted hover:border-accent-line hover:text-ink`}
      >
        <ChevronRight size={18} />
      </button>
      {pages.map((index) => (
        <button
          key={index}
          type="button"
          onClick={() => onChange(index)}
          aria-current={index === page ? "page" : undefined}
          className={`${btn} ${
            index === page
              ? "border-accent bg-accent text-white"
              : "border-line bg-surface text-muted hover:border-accent-line hover:text-ink"
          }`}
        >
          {index + 1}
        </button>
      ))}
      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page === pageCount - 1}
        aria-label={t("kitchen.pager.nextPage")}
        className={`${btn} border-line bg-surface text-muted hover:border-accent-line hover:text-ink`}
      >
        <ChevronLeft size={18} />
      </button>
    </nav>
  );
}

export default function KitchenPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const [page, setPage] = useState(0);
  // "all", or the id of one section (= kitchen station) whose products this tab shows.
  const [sectionId, setSectionId] = useState("all");
  const [toast, setToast] = useState("");
  // Tickets the cook tapped as done. Hidden at once (before the API answers); they drop out of
  // the open list on the next poll anyway. Removed from this set again only if the API call fails.
  const [doneIds, setDoneIds] = useState(() => new Set());
  const now = useNow();
  const viewPermissionQuery = useHasPermission(currentCompanyId, KITCHEN_VIEW_PERMISSION);
  const managePermissionQuery = useHasPermission(currentCompanyId, KITCHEN_MANAGE_PERMISSION);
  const canLoadKitchen =
    Boolean(currentCompanyId) &&
    Boolean(currentBranchId) &&
    !viewPermissionQuery.isLoading &&
    !viewPermissionQuery.isError &&
    viewPermissionQuery.hasPermission;
  const stationsQuery = useOperationalKitchenStations(currentCompanyId, currentBranchId, canLoadKitchen);
  const stations = useMemo(() => stationsQuery.data || [], [stationsQuery.data]);

  // P9.2: kitchen ticket print status is read-only and additive -- GET .../print-jobs itself
  // requires Devices.View (a DIFFERENT permission from Kitchen.View/Manage), so it is only
  // requested at all once the viewer is confirmed to hold it; otherwise the whole section is
  // omitted from every card rather than surfacing a 403.
  const devicesViewPermissionQuery = useHasPermission(currentCompanyId, "Devices.View");
  const showPrintStatus = Boolean(devicesViewPermissionQuery.hasPermission);
  const kitchenPrintJobsQuery = useKitchenTicketPrintJobs(currentCompanyId, currentBranchId, canLoadKitchen && showPrintStatus);
  const printJobsByTicketId = usePrintJobsByDocumentId(kitchenPrintJobsQuery.data);

  // Every active station's open tickets, merged into one queue (oldest first).
  const board = useAllOpenKitchenTickets(currentCompanyId, currentBranchId, stations, canLoadKitchen);
  const allTickets = useMemo(
    () =>
      board.tickets
        .filter((ticket) => !doneIds.has(ticket.kitchenTicketId))
        .sort((a, b) => new Date(a.createdAtUtc).getTime() - new Date(b.createdAtUtc).getTime()),
    [board.tickets, doneIds],
  );
  const activeSectionId =
    sectionId === "all" || stations.some((station) => station.kitchenStationId === sectionId)
      ? sectionId
      : "all";
  const tickets = useMemo(
    () =>
      activeSectionId === "all"
        ? allTickets
        : allTickets.filter((ticket) => ticket.kitchenStationId === activeSectionId),
    [activeSectionId, allTickets],
  );
  const sectionCounts = useMemo(() => {
    const counts = {};
    for (const ticket of allTickets) {
      counts[ticket.kitchenStationId] = (counts[ticket.kitchenStationId] || 0) + 1;
    }
    return counts;
  }, [allTickets]);
  const selectSection = (id) => {
    setSectionId(id);
    setPage(0);
  };
  const { start: startMutation, ready: readyMutation } = useKitchenTicketActions(
    currentCompanyId,
    currentBranchId,
  );
  const canManage = !managePermissionQuery.isLoading && managePermissionQuery.hasPermission;

  const [boardRef, { cols, rows }] = useBoardCapacity(tickets.length);
  const pageSize = cols * rows;
  const pageCount = Math.max(1, Math.ceil(tickets.length / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const visibleTickets = tickets.slice(currentPage * pageSize, (currentPage + 1) * pageSize);

  const notify = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3000);
  };
  const handleLifecycleError = (error) => {
    if (
      error?.code === "KitchenTicket.InvalidStatusTransition" ||
      error?.code === "KitchenTicket.NotAvailable"
    ) {
      board.refetch();
    }

    notify(error?.message || t("kitchen.notice.lifecycleError"));
  };
  const setDone = (ticketId, done) =>
    setDoneIds((current) => {
      const next = new Set(current);
      if (done) next.add(ticketId);
      else next.delete(ticketId);
      return next;
    });
  // One tap = the order is done. The backend still walks New -> Preparing -> Ready, so a ticket
  // that was never started is started first, then marked ready, all behind the one tap.
  const completeTicket = async (ticket) => {
    if (!canManage) return;
    setDone(ticket.kitchenTicketId, true);
    const ids = { kitchenStationId: ticket.kitchenStationId, kitchenTicketId: ticket.kitchenTicketId };
    try {
      if (ticket.status === "New") await startMutation.mutateAsync(ids);
      await readyMutation.mutateAsync(ids);
    } catch (error) {
      setDone(ticket.kitchenTicketId, false);
      handleLifecycleError(error);
    }
  };

  const allFailed = board.stationCount > 0 && board.failedCount === board.stationCount;

  return (
    <AppLayout activePath={ROUTES.KITCHEN}>
      <main className="min-w-0 flex-1 p-3 sm:p-4 xl:p-5" dir="rtl">
        <div className="mx-auto max-w-[2200px] space-y-4">
          <header className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line pb-4">
            <h1 className="text-[26px] font-black text-ink">{t("kitchen.pageTitle")}</h1>
            <span style={{ color: "#fff" }} className="rounded-full bg-ink px-3 py-1 text-[15px] font-black">
              {t("kitchen.ordersCount", { count: allTickets.length })}
            </span>
            {canManage && <span className="text-sm text-muted">{t("kitchen.tapHint")}</span>}
            <div className="ms-auto flex items-center gap-3">
              <KitchenClock now={now} />
              <button
                type="button"
                onClick={() => navigate(ROUTES.KITCHEN_ADMIN)}
                aria-label={t("kitchen.action.configuration")}
                title={t("kitchen.action.configuration")}
                className="grid h-12 w-12 place-items-center rounded-xl border border-line bg-surface text-muted transition hover:bg-hover hover:text-ink"
              >
                <Settings size={20} />
              </button>
            </div>
          </header>

          {!currentCompanyId || !currentBranchId ? (
            <EmptyState
              title={t("kitchen.gate.selectCompanyBranch.title")}
              message={t("kitchen.gate.selectCompanyBranch.message")}
            />
          ) : viewPermissionQuery.isLoading ? (
            <LoadingState label={t("kitchen.gate.checkingAccess")} />
          ) : viewPermissionQuery.isError || !viewPermissionQuery.hasPermission ? (
            <EmptyState title={t("kitchen.gate.noPermission.title")} message={t("kitchen.gate.noPermission.message")} />
          ) : stationsQuery.isLoading ? (
            <LoadingState label={t("kitchen.loadingStations")} />
          ) : stationsQuery.isError ? (
            <ErrorState
              title={t("kitchen.stationsUnavailable.title")}
              message={t("kitchen.stationsUnavailable.message")}
            />
          ) : !stations.length ? (
            <EmptyState
              title={t("kitchen.emptyStations.title")}
              message={t("kitchen.emptyStations.message")}
            />
          ) : (
            <>
              {board.failedCount > 0 && !allFailed && (
                <p className="rounded-xl border border-warning/40 bg-warning-soft px-3 py-2 text-xs font-semibold text-warning">
                  {t("kitchen.partialLoadWarning")}
                </p>
              )}

              {stations.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
                <SectionTab
                  label={t("kitchen.allSectionsLabel")}
                  count={allTickets.length}
                  active={activeSectionId === "all"}
                  onClick={() => selectSection("all")}
                />
                {stations.map((station) => (
                  <SectionTab
                    key={station.kitchenStationId}
                    label={station.name}
                    count={sectionCounts[station.kitchenStationId] || 0}
                    active={activeSectionId === station.kitchenStationId}
                    onClick={() => selectSection(station.kitchenStationId)}
                  />
                ))}
              </div>
              )}

              <div ref={boardRef}>
                {board.isLoading ? (
                  <LoadingState label={t("kitchen.loadingTickets")} />
                ) : allFailed ? (
                  <ErrorState
                    title={t("kitchen.ticketsUnavailable.title")}
                    message={t("kitchen.ticketsUnavailable.message")}
                  />
                ) : !tickets.length ? (
                  <EmptyState
                    title={t("kitchen.emptyTickets.title")}
                    message={
                      activeSectionId === "all"
                        ? t("kitchen.emptyTickets.messageAll")
                        : t("kitchen.emptyTickets.messageSection")
                    }
                  />
                ) : (
                  <div
                    className="grid gap-4"
                    style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
                  >
                    {visibleTickets.map((ticket) => (
                      <KitchenTicketCard
                        key={ticket.kitchenTicketId}
                        ticket={ticket}
                        now={now}
                        canManage={canManage}
                        onComplete={completeTicket}
                        printJob={printJobsByTicketId.get(ticket.kitchenTicketId)}
                        showPrintStatus={showPrintStatus}
                      />
                    ))}
                  </div>
                )}
              </div>

              <Pager page={currentPage} pageCount={pageCount} onChange={setPage} />
            </>
          )}
        </div>

        {toast && (
          <div className="fixed bottom-5 left-1/2 z-[110] -translate-x-1/2 rounded-xl border border-accent-line bg-surface px-4 py-3 text-xs font-bold text-ink shadow-xl">
            {toast}
          </div>
        )}
      </main>
    </AppLayout>
  );
}
