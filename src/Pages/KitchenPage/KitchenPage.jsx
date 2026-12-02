import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, Settings, VolumeX } from "lucide-react";
import AppLayout from "../../components/AppLayout";
import { EmptyState, ErrorState, LoadingState } from "../../shared/components/ui";
import { useI18n } from "../../i18n/I18nContext";
import { useBranch } from "../../features/branches/context/BranchContext";
import { useMyBranches } from "../../features/branches/hooks/useBranches";
import { useCompany } from "../../features/companies/context/CompanyContext";
import { useHasPermission } from "../../features/companies/hooks/useCompanies";
import {
  useAllOpenKitchenTickets,
  useKitchenTicketActions,
  useKitchenTicketPrintJobs,
  useOperationalKitchenStations,
  usePrintJobsByDocumentId,
} from "../../features/kitchen/hooks/useKitchen";
import { useNewOrderAlarm } from "../../features/kitchen/hooks/useNewOrderAlarm";
import { KitchenTicketCard } from "../../features/kitchen/components/KitchenTicketCard";
import { ROUTES } from "../../utils/routes";
import "../../features/kitchen/styles/kitchen-board.css";

const KITCHEN_VIEW_PERMISSION = "Kitchen.View";
const KITCHEN_MANAGE_PERMISSION = "Kitchen.Manage";

// Check for new orders this often. The API has no push yet, so this is as "live" as it gets.
const POLL_MS = 5000;
// Smallest ticket the board lays out; the grid fits as many as these allow, then pages.
const CARD_MIN_WIDTH = 250;
const CARD_MIN_HEIGHT = 270;
const GRID_GAP = 12;
// Ticket header + button + paddings: the rest of the card height is left for its items.
const CARD_CHROME = 138;
// The item summary column only shows on wide screens.
const SIDE_MIN_BOARD_WIDTH = 1100;

const TARGET_OPTIONS = [5, 10, 15, 20, 25, 30, 45];
const TARGET_STORAGE_KEY = "nobo.kds.targetMinutes";
const DEFAULT_TARGET = 15;

const readStorage = (key) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};
const writeStorage = (key, value) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // storage unavailable: the value just isn't remembered
  }
};

// Current time, refreshed every second (clock, timers, alarm expiry).
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

// The board fills the screen from its top edge down; the grid inside is measured so one page is
// exactly what fits -- nothing on this screen scrolls.
function useBoardLayout(dependency) {
  const rootRef = useRef(null);
  const gridRef = useRef(null);
  const [layout, setLayout] = useState({ height: 600, width: 1200, cols: 3, rows: 2, cardHeight: 300 });

  useEffect(() => {
    const measure = () => {
      const root = rootRef.current;
      if (!root) return;
      const height = Math.max(460, Math.floor(window.innerHeight - root.getBoundingClientRect().top - 12));
      const grid = gridRef.current;
      const gridWidth = grid?.clientWidth || root.clientWidth;
      const gridHeight = grid?.clientHeight || height - 200;
      const cols = Math.max(1, Math.floor((gridWidth + GRID_GAP) / (CARD_MIN_WIDTH + GRID_GAP)));
      const rows = Math.max(1, Math.floor((gridHeight + GRID_GAP) / (CARD_MIN_HEIGHT + GRID_GAP)));
      const cardHeight = (gridHeight - GRID_GAP * (rows - 1)) / rows;
      setLayout((current) =>
        current.height === height &&
        current.width === root.clientWidth &&
        current.cols === cols &&
        current.rows === rows &&
        Math.abs(current.cardHeight - cardHeight) < 1
          ? current
          : { height, width: root.clientWidth, cols, rows, cardHeight },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (rootRef.current) observer.observe(rootRef.current);
    if (gridRef.current) observer.observe(gridRef.current);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [dependency]);

  return [rootRef, gridRef, layout];
}

// Orders finished today on this device. The API has no "ready today" count yet, so it is kept
// per branch and per day in this browser.
function useReadyToday(branchId, now) {
  const day = new Date(now).toDateString();
  const key = `nobo.kds.readyToday.${branchId || ""}.${day}`;
  const [state, setState] = useState(() => ({ key, count: Number(readStorage(key)) || 0 }));
  if (state.key !== key) setState({ key, count: Number(readStorage(key)) || 0 });
  const add = () =>
    setState((current) => {
      const count = current.count + 1;
      writeStorage(current.key, String(count));
      return { ...current, count };
    });
  return [state.key === key ? state.count : 0, add];
}

function KitchenClock({ now }) {
  const { lang } = useI18n();
  const locale = `${lang}-u-ca-gregory-nu-latn`;
  const date = new Date(now);
  return (
    <div className="kds-clock">
      <b>{new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", second: "2-digit" }).format(date)}</b>
      <span>{new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(date)}</span>
    </div>
  );
}

function TargetPicker({ value, onChange }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <div className="kds-target">
      {t("kitchen.board.target")}
      <button type="button" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
        {t("kitchen.board.minutes", { count: value })}
      </button>
      {open && (
        <div className="kds-target-menu" role="menu">
          {TARGET_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              role="menuitemradio"
              aria-pressed={option === value}
              onClick={() => {
                onChange(option);
                setOpen(false);
              }}
            >
              {t("kitchen.board.minutes", { count: option })}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// KDS Phase 1: New and Accepted are both "waiting" (seen or not, nobody started it yet).
const isWaiting = (ticket) => ticket.status === "New" || ticket.status === "Accepted";

function ItemSummary({ tickets }) {
  const { t } = useI18n();
  const [filter, setFilter] = useState("all");
  const rows = useMemo(() => {
    const totals = new Map();
    for (const ticket of tickets) {
      if (filter === "new" && !isWaiting(ticket)) continue;
      if (filter === "preparing" && isWaiting(ticket)) continue;
      for (const item of ticket.items) {
        const name =
          item.variantName && item.variantName !== item.productName
            ? `${item.productName} · ${item.variantName}`
            : item.productName;
        totals.set(name, (totals.get(name) || 0) + Number(item.quantity));
      }
    }
    return [...totals.entries()].sort((a, b) => b[1] - a[1]);
  }, [tickets, filter]);
  const hot = rows.length ? Math.max(2, rows[0][1]) : Infinity;

  return (
    <aside className="kds-side">
      <h2>{t("kitchen.board.summary")}</h2>
      <p>{t("kitchen.board.summaryHint")}</p>
      <div className="kds-seg">
        {["all", "new", "preparing"].map((value) => (
          <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>
            {t(`kitchen.board.filter.${value}`)}
          </button>
        ))}
      </div>
      <div className="kds-agg">
        {rows.length ? (
          rows.map(([name, quantity]) => (
            <div key={name} className={`kds-ag ${quantity >= hot ? "is-hot" : ""}`}>
              <span>{name}</span>
              <b>{quantity}</b>
            </div>
          ))
        ) : (
          <div className="kds-agg-empty">{t("kitchen.board.summaryEmpty")}</div>
        )}
      </div>
    </aside>
  );
}

function Pager({ page, pageCount, total, onChange }) {
  const { t } = useI18n();
  return (
    <nav className="kds-pager" aria-label={t("kitchen.pager.navLabel")}>
      <button
        type="button"
        className="kds-pg"
        onClick={() => onChange(page - 1)}
        disabled={page === 0}
        aria-label={t("kitchen.pager.previousPage")}
      >
        <ChevronRight size={18} strokeWidth={3} />
      </button>
      {Array.from({ length: pageCount }, (_, index) => (
        <button
          key={index}
          type="button"
          className="kds-pg"
          onClick={() => onChange(index)}
          aria-current={index === page ? "page" : undefined}
        >
          {index + 1}
        </button>
      ))}
      <button
        type="button"
        className="kds-pg is-next"
        onClick={() => onChange(page + 1)}
        disabled={page >= pageCount - 1}
        aria-label={t("kitchen.pager.nextPage")}
      >
        <ChevronLeft size={18} strokeWidth={3} />
      </button>
      <span className="kds-pinfo">{t("kitchen.board.pageInfo", { page: page + 1, pages: pageCount, count: total })}</span>
    </nav>
  );
}

export default function KitchenPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const { data: branches = [] } = useMyBranches(currentCompanyId);
  const branchName = branches.find((branch) => branch.branchId === currentBranchId)?.name;
  const now = useNow();
  const [page, setPage] = useState(0);
  // "all", or one station's id (orders reach each station through the kitchen routes setup).
  const [sectionId, setSectionId] = useState("all");
  // "all" | "new" | "preparing" | "late" -- the status counters double as filters.
  const [statusFilter, setStatusFilter] = useState("all");
  const [targetMinutes, setTargetMinutes] = useState(
    () => Number(readStorage(TARGET_STORAGE_KEY)) || DEFAULT_TARGET,
  );
  const [toast, setToast] = useState("");
  // Optimistic state while the API answers: started tickets show as preparing, ready ones leave.
  const [startedIds, setStartedIds] = useState(() => new Set());
  const [acceptedIds, setAcceptedIds] = useState(() => new Set());
  const [doneIds, setDoneIds] = useState(() => new Set());
  const [busyIds, setBusyIds] = useState(() => new Set());
  const [readyToday, addReadyToday] = useReadyToday(currentBranchId, now);

  const viewPermissionQuery = useHasPermission(currentCompanyId, KITCHEN_VIEW_PERMISSION);
  const managePermissionQuery = useHasPermission(currentCompanyId, KITCHEN_MANAGE_PERMISSION);
  const canLoadKitchen =
    Boolean(currentCompanyId) &&
    Boolean(currentBranchId) &&
    !viewPermissionQuery.isLoading &&
    !viewPermissionQuery.isError &&
    viewPermissionQuery.hasPermission;
  const canManage = !managePermissionQuery.isLoading && managePermissionQuery.hasPermission;
  const stationsQuery = useOperationalKitchenStations(currentCompanyId, currentBranchId, canLoadKitchen);
  const stations = useMemo(() => stationsQuery.data || [], [stationsQuery.data]);

  // Print status needs Devices.View (a different permission); without it the row is left out.
  const devicesViewPermissionQuery = useHasPermission(currentCompanyId, "Devices.View");
  const showPrintStatus = Boolean(devicesViewPermissionQuery.hasPermission);
  const kitchenPrintJobsQuery = useKitchenTicketPrintJobs(currentCompanyId, currentBranchId, canLoadKitchen && showPrintStatus);
  const printJobsByTicketId = usePrintJobsByDocumentId(kitchenPrintJobsQuery.data);

  const board = useAllOpenKitchenTickets(currentCompanyId, currentBranchId, stations, canLoadKitchen, POLL_MS);
  const allTickets = useMemo(
    () =>
      board.tickets
        .filter((ticket) => !doneIds.has(ticket.kitchenTicketId))
        .map((ticket) =>
          isWaiting(ticket) && startedIds.has(ticket.kitchenTicketId)
            ? { ...ticket, status: "Preparing" }
            : ticket.status === "New" && acceptedIds.has(ticket.kitchenTicketId)
              ? { ...ticket, status: "Accepted" }
              : ticket,
        ),
    [board.tickets, doneIds, startedIds, acceptedIds],
  );
  const { freshIds, soundReady } = useNewOrderAlarm(allTickets, !board.isLoading && stations.length > 0, now);

  const activeSectionId =
    sectionId === "all" || stations.some((station) => station.kitchenStationId === sectionId) ? sectionId : "all";
  const sectionTickets =
    activeSectionId === "all" ? allTickets : allTickets.filter((ticket) => ticket.kitchenStationId === activeSectionId);
  const isLate = (ticket) => now - new Date(ticket.createdAtUtc).getTime() >= targetMinutes * 60000;
  const counts = { new: 0, preparing: 0, late: 0 };
  for (const ticket of sectionTickets) {
    if (isLate(ticket)) counts.late += 1;
    else if (isWaiting(ticket)) counts.new += 1;
    else counts.preparing += 1;
  }
  const tickets = sectionTickets.filter((ticket) => {
    if (statusFilter === "all") return true;
    if (statusFilter === "late") return isLate(ticket);
    if (isLate(ticket)) return false;
    return statusFilter === "new" ? isWaiting(ticket) : !isWaiting(ticket);
  });
  const sectionCounts = {};
  for (const ticket of allTickets) {
    sectionCounts[ticket.kitchenStationId] = (sectionCounts[ticket.kitchenStationId] || 0) + 1;
  }

  const { start: startMutation, ready: readyMutation, accept: acceptMutation } = useKitchenTicketActions(currentCompanyId, currentBranchId);
  const requireAcceptByStation = new Map(stations.map((station) => [station.kitchenStationId, Boolean(station.requireAcceptStep)]));
  const toggleIn = (setter, id, on) =>
    setter((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const notify = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3000);
  };
  const handleLifecycleError = (error) => {
    if (error?.code === "KitchenTicket.InvalidStatusTransition" || error?.code === "KitchenTicket.NotAvailable") {
      board.refetch();
    }
    notify(error?.message || t("kitchen.notice.lifecycleError"));
  };
  const ids = (ticket) => ({ kitchenStationId: ticket.kitchenStationId, kitchenTicketId: ticket.kitchenTicketId });

  const startTicket = async (ticket) => {
    if (!canManage) return;
    const id = ticket.kitchenTicketId;
    toggleIn(setStartedIds, id, true);
    toggleIn(setBusyIds, id, true);
    try {
      await startMutation.mutateAsync(ids(ticket));
    } catch (error) {
      toggleIn(setStartedIds, id, false);
      handleLifecycleError(error);
    } finally {
      toggleIn(setBusyIds, id, false);
    }
  };
  const acceptTicket = async (ticket) => {
    if (!canManage) return;
    const id = ticket.kitchenTicketId;
    toggleIn(setAcceptedIds, id, true);
    toggleIn(setBusyIds, id, true);
    try {
      await acceptMutation.mutateAsync(ids(ticket));
    } catch (error) {
      toggleIn(setAcceptedIds, id, false);
      handleLifecycleError(error);
    } finally {
      toggleIn(setBusyIds, id, false);
    }
  };
  const readyTicket = async (ticket) => {
    if (!canManage) return;
    const id = ticket.kitchenTicketId;
    toggleIn(setDoneIds, id, true);
    try {
      await readyMutation.mutateAsync(ids(ticket));
      addReadyToday();
    } catch (error) {
      toggleIn(setDoneIds, id, false);
      handleLifecycleError(error);
    }
  };

  const changeTarget = (minutes) => {
    setTargetMinutes(minutes);
    writeStorage(TARGET_STORAGE_KEY, String(minutes));
  };
  const selectSection = (id) => {
    setSectionId(id);
    setPage(0);
  };
  const selectStatus = (value) => {
    setStatusFilter((current) => (current === value ? "all" : value));
    setPage(0);
  };

  const allFailed = board.stationCount > 0 && board.failedCount === board.stationCount;
  const ready = canLoadKitchen && !stationsQuery.isLoading && !stationsQuery.isError && stations.length > 0;

  let gate = null;
  if (!currentCompanyId || !currentBranchId) {
    gate = <EmptyState title={t("kitchen.gate.selectCompanyBranch.title")} message={t("kitchen.gate.selectCompanyBranch.message")} />;
  } else if (viewPermissionQuery.isLoading) {
    gate = <LoadingState label={t("kitchen.gate.checkingAccess")} />;
  } else if (viewPermissionQuery.isError || !viewPermissionQuery.hasPermission) {
    gate = <EmptyState title={t("kitchen.gate.noPermission.title")} message={t("kitchen.gate.noPermission.message")} />;
  } else if (stationsQuery.isLoading) {
    gate = <LoadingState label={t("kitchen.loadingStations")} />;
  } else if (stationsQuery.isError) {
    gate = <ErrorState title={t("kitchen.stationsUnavailable.title")} message={t("kitchen.stationsUnavailable.message")} />;
  } else if (!stations.length) {
    gate = <EmptyState title={t("kitchen.emptyStations.title")} message={t("kitchen.emptyStations.message")} />;
  }

  const [rootRef, gridRef, layout] = useBoardLayout(gate ? "gate" : board.isLoading ? "loading" : "board");
  const showSide = layout.width >= SIDE_MIN_BOARD_WIDTH;
  const pageSize = layout.cols * layout.rows;
  const pageCount = Math.max(1, Math.ceil(tickets.length / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  const visibleTickets = tickets.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const itemSpace = layout.cardHeight - CARD_CHROME;

  const stats = [
    { key: "new", color: "var(--kds-blue)", text: "#fff", value: counts.new },
    { key: "preparing", color: "var(--kds-yellow)", text: "var(--kds-ink)", value: counts.preparing },
    { key: "late", color: "var(--kds-pink)", text: "#fff", value: counts.late },
  ];

  return (
    <AppLayout activePath={ROUTES.KITCHEN}>
      <div ref={rootRef} className="kds-root" style={{ height: layout.height }}>
        <header className="kds-top">
          <div className="kds-logo" aria-hidden="true">
            <i style={{ background: "var(--kds-pink)" }} />
            <i style={{ background: "var(--kds-yellow)" }} />
            <i style={{ background: "var(--kds-blue)" }} />
            <i style={{ background: "var(--kds-green)" }} />
          </div>
          <h1 className="kds-title">
            {t("kitchen.board.title")}
            {branchName && <small>{branchName}</small>}
          </h1>
          {ready && stations.length > 1 && (
            <div className="kds-tabs">
              <button type="button" className="kds-tab" aria-pressed={activeSectionId === "all"} onClick={() => selectSection("all")}>
                {t("kitchen.board.allStations")} <b>{allTickets.length}</b>
              </button>
              {stations.map((station) => (
                <button
                  key={station.kitchenStationId}
                  type="button"
                  className="kds-tab"
                  aria-pressed={activeSectionId === station.kitchenStationId}
                  onClick={() => selectSection(station.kitchenStationId)}
                >
                  {station.name} <b>{sectionCounts[station.kitchenStationId] || 0}</b>
                </button>
              ))}
            </div>
          )}
          <div className="kds-top-end">
            {ready && !soundReady && (
              <span className="kds-chip is-sound">
                <VolumeX size={15} />
                {t("kitchen.board.soundLocked")}
              </span>
            )}
            {ready && (
              <span className={`kds-chip ${allFailed ? "is-off" : "is-live"}`}>
                <i />
                {allFailed ? t("kitchen.board.offline") : t("kitchen.board.live")}
              </span>
            )}
            <KitchenClock now={now} />
            <button
              type="button"
              className="kds-icon-btn"
              onClick={() => navigate(ROUTES.KITCHEN_ADMIN)}
              aria-label={t("kitchen.action.configuration")}
              title={t("kitchen.action.configuration")}
            >
              <Settings size={20} />
            </button>
          </div>
        </header>

        {gate ? (
          <div className="kds-main" style={{ gridRow: "2 / -1" }}>
            <div className="rounded-[14px] bg-white p-4">{gate}</div>
          </div>
        ) : (
          <>
            <div className="kds-strip">
              {stats.map((stat) => (
                <button
                  key={stat.key}
                  type="button"
                  className="kds-stat"
                  aria-pressed={statusFilter === stat.key}
                  onClick={() => selectStatus(stat.key)}
                >
                  <span className="n" style={{ background: stat.color, color: stat.text }}>
                    {stat.value}
                  </span>
                  {t(`kitchen.board.status.${stat.key}`)}
                </button>
              ))}
              <button type="button" className="kds-stat" disabled title={t("kitchen.board.readyTodayHint")}>
                <span className="n" style={{ background: "var(--kds-green)", color: "var(--kds-ink)" }}>
                  {readyToday}
                </span>
                {t("kitchen.board.status.readyToday")}
              </button>
              <TargetPicker value={targetMinutes} onChange={changeTarget} />
            </div>

            <div className="kds-main" style={{ gridTemplateColumns: showSide ? "minmax(0, 1fr) 260px" : "minmax(0, 1fr)" }}>
              <div
                ref={gridRef}
                className="kds-grid"
                style={{
                  gridTemplateColumns: `repeat(${layout.cols}, minmax(0, 1fr))`,
                  gridTemplateRows: `repeat(${layout.rows}, minmax(0, 1fr))`,
                }}
              >
                {board.isLoading ? (
                  <div className="kds-empty" style={{ gridColumn: "1 / -1", gridRow: "1 / -1" }}>
                    {t("kitchen.loadingTickets")}
                  </div>
                ) : allFailed ? (
                  <div className="kds-empty" style={{ gridColumn: "1 / -1", gridRow: "1 / -1" }}>
                    <b>{t("kitchen.ticketsUnavailable.title")}</b>
                    {t("kitchen.ticketsUnavailable.message")}
                  </div>
                ) : !tickets.length ? (
                  <div className="kds-empty" style={{ gridColumn: "1 / -1", gridRow: "1 / -1" }}>
                    <b>{t("kitchen.board.emptyTitle")}</b>
                    {t("kitchen.board.emptyMessage")}
                  </div>
                ) : (
                  visibleTickets.map((ticket) => (
                    <KitchenTicketCard
                      key={ticket.kitchenTicketId}
                      ticket={ticket}
                      now={now}
                      targetMinutes={targetMinutes}
                      isFresh={freshIds.has(ticket.kitchenTicketId)}
                      canManage={canManage}
                      busy={busyIds.has(ticket.kitchenTicketId)}
                      onStart={startTicket}
                      onReady={readyTicket}
                      onAccept={acceptTicket}
                      requireAccept={requireAcceptByStation.get(ticket.kitchenStationId)}
                      itemSpace={itemSpace}
                      printJob={printJobsByTicketId.get(ticket.kitchenTicketId)}
                      showPrintStatus={showPrintStatus}
                    />
                  ))
                )}
              </div>
              {showSide && <ItemSummary tickets={sectionTickets} />}
            </div>

            <Pager page={currentPage} pageCount={pageCount} total={tickets.length} onChange={setPage} />
          </>
        )}

        {toast && <div className="kds-toast">{toast}</div>}
        {board.failedCount > 0 && !allFailed && !toast && (
          <div className="kds-toast" style={{ background: "var(--kds-pink)" }}>
            {t("kitchen.partialLoadWarning")}
          </div>
        )}
      </div>

    </AppLayout>
  );
}
