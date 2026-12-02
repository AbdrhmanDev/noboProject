import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BellOff, ClipboardList, History, LogOut, Maximize, Minimize, Settings, Volume2, VolumeX } from "lucide-react";
import { EmptyState, ErrorState, LoadingState } from "../../shared/components/ui";
import { useI18n } from "../../i18n/I18nContext";
import { useBranch } from "../../features/branches/context/BranchContext";
import { useMyBranches } from "../../features/branches/hooks/useBranches";
import { useCompany } from "../../features/companies/context/CompanyContext";
import { useHasPermission } from "../../features/companies/hooks/useCompanies";
import {
  useAllOpenKitchenTickets,
  useKitchenReadyToday,
  useKitchenTicketActions,
  useKitchenTicketPrintJobs,
  useOperationalKitchenStations,
  usePrintJobsByDocumentId,
  useRecentKitchenTickets,
} from "../../features/kitchen/hooks/useKitchen";
import { useNewOrderAlarm } from "../../features/kitchen/hooks/useNewOrderAlarm";
import { useFullscreen, useKitchenMute, useLateAlarm, useStationPin } from "../../features/kitchen/hooks/useKitchenScreen";
import { KitchenTicketCard } from "../../features/kitchen/components/KitchenTicketCard";
import { KdsPacked } from "../../features/kitchen/components/KdsPacked";
import {
  ItemSummaryOverlay,
  KdsStartOverlay,
  KitchenSettingsOverlay,
  RecentTicketsOverlay,
  TicketDetailsOverlay,
} from "../../features/kitchen/components/KdsOverlays";
import { ticketCountdown } from "../../features/kitchen/utils/countdown";
import { unlockKitchenAudio } from "../../features/kitchen/utils/kdsAudio";
import { ROUTES } from "../../utils/routes";
import "../../features/kitchen/styles/kitchen-board.css";

const KITCHEN_VIEW_PERMISSION = "Kitchen.View";
const KITCHEN_MANAGE_PERMISSION = "Kitchen.Manage";
// Open tickets: every 5 s. Recent (finished / cancelled): every 10 s. Ready today: every 60 s.
// (Polling; push via SignalR is a follow-up.)
const POLL_MS = 5000;
// A ticket cancelled after the kitchen had seen it stays on the board, struck through, this long.
const CANCELLED_VISIBLE_MS = 60 * 1000;
const DEFAULT_TARGET = 15;

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

function KitchenClock({ now }) {
  const { lang } = useI18n();
  return (
    <b className="kds-clock">
      {new Intl.DateTimeFormat(`${lang}-u-ca-gregory-nu-latn`, { hour: "numeric", minute: "2-digit", second: "2-digit" }).format(new Date(now))}
    </b>
  );
}

const mmss = (ms) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

/**
 * KDS Phase 2: the kitchen screen. Full screen (no app sidebar or top bar), one compact top bar, and a
 * board that packs as many tickets as fit into columns -- nothing on this screen ever scrolls (see
 * KdsPacked). A device can be pinned to one station (?station=CODE or Settings). Timers count down
 * from each ticket's station target; the late alarm and the new-order bell are Web Audio sounds that
 * start after the first tap (the board itself loads and updates without one).
 */
export default function KitchenPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const { data: branches = [] } = useMyBranches(currentCompanyId);
  const branchName = branches.find((branch) => branch.branchId === currentBranchId)?.name;
  const now = useNow();
  const fullscreen = useFullscreen();
  const mute = useKitchenMute(now);

  const [sectionId, setSectionId] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [overlay, setOverlay] = useState(null);   // { type: "ticket", id } | { type: "recent" | "summary" | "settings" }
  const [started, setStarted] = useState(false);
  const [toast, setToast] = useState("");
  const [startedIds, setStartedIds] = useState(() => new Set());
  const [acceptedIds, setAcceptedIds] = useState(() => new Set());
  const [doneIds, setDoneIds] = useState(() => new Set());
  const [busyIds, setBusyIds] = useState(() => new Set());

  const viewPermissionQuery = useHasPermission(currentCompanyId, KITCHEN_VIEW_PERMISSION);
  const managePermissionQuery = useHasPermission(currentCompanyId, KITCHEN_MANAGE_PERMISSION);
  const canLoadKitchen =
    Boolean(currentCompanyId) && Boolean(currentBranchId) && !viewPermissionQuery.isLoading && !viewPermissionQuery.isError && viewPermissionQuery.hasPermission;
  const canManage = !managePermissionQuery.isLoading && managePermissionQuery.hasPermission;
  const stationsQuery = useOperationalKitchenStations(currentCompanyId, currentBranchId, canLoadKitchen);
  const stations = useMemo(() => stationsQuery.data || [], [stationsQuery.data]);
  const { pinned, pin, unpin } = useStationPin(currentBranchId, stations);
  const shownStations = useMemo(() => (pinned ? [pinned] : stations), [pinned, stations]);
  const stationById = useMemo(() => new Map(stations.map((station) => [station.kitchenStationId, station])), [stations]);
  const targetOf = useCallback((ticket) => stationById.get(ticket.kitchenStationId)?.targetPrepMinutes ?? DEFAULT_TARGET, [stationById]);

  const devicesViewPermissionQuery = useHasPermission(currentCompanyId, "Devices.View");
  const showPrintStatus = Boolean(devicesViewPermissionQuery.hasPermission);
  const kitchenPrintJobsQuery = useKitchenTicketPrintJobs(currentCompanyId, currentBranchId, canLoadKitchen && showPrintStatus);
  const printJobsByTicketId = usePrintJobsByDocumentId(kitchenPrintJobsQuery.data);

  const board = useAllOpenKitchenTickets(currentCompanyId, currentBranchId, shownStations, canLoadKitchen, POLL_MS);
  const recent = useRecentKitchenTickets(currentCompanyId, currentBranchId, shownStations, canLoadKitchen);
  const readyTodayQuery = useKitchenReadyToday(currentCompanyId, currentBranchId, canLoadKitchen);

  // optimistic state while the API answers
  const openTickets = useMemo(
    () =>
      board.tickets
        .filter((ticket) => !doneIds.has(ticket.kitchenTicketId))
        .map((ticket) =>
          (ticket.status === "New" || ticket.status === "Accepted") && startedIds.has(ticket.kitchenTicketId)
            ? { ...ticket, status: "Preparing" }
            : ticket.status === "New" && acceptedIds.has(ticket.kitchenTicketId)
              ? { ...ticket, status: "Accepted" }
              : ticket,
        ),
    [board.tickets, doneIds, startedIds, acceptedIds],
  );
  const { freshIds, soundReady } = useNewOrderAlarm(openTickets, !board.isLoading && stations.length > 0, now, mute.muted);

  // cancelled after the kitchen had seen it: on the board for 60 s, struck through
  const cancelledTickets = useMemo(
    () => recent.filter((ticket) => ticket.status === "Cancelled" && ticket.cancelledAtUtc && now - new Date(ticket.cancelledAtUtc).getTime() < CANCELLED_VISIBLE_MS),
    [recent, now],
  );
  const finishedTickets = useMemo(() => recent.filter((ticket) => ticket.status !== "Cancelled"), [recent]);

  const activeSectionId = pinned ? pinned.kitchenStationId : sectionId === "all" || stationById.has(sectionId) ? sectionId : "all";
  const inSection = (ticket) => activeSectionId === "all" || ticket.kitchenStationId === activeSectionId;
  const sectionOpen = openTickets.filter(inSection);
  const isLate = (ticket) => ticketCountdown(ticket.createdAtUtc, targetOf(ticket), now).late;
  const counts = { new: 0, preparing: 0, late: 0 };
  for (const ticket of sectionOpen) {
    if (isLate(ticket)) counts.late += 1;
    else if (ticket.status === "New") counts.new += 1;
    else counts.preparing += 1;
  }
  const filtered = sectionOpen.filter((ticket) => {
    if (statusFilter === "all") return true;
    if (statusFilter === "late") return isLate(ticket);
    if (isLate(ticket)) return false;
    return statusFilter === "new" ? ticket.status === "New" : ticket.status !== "New";
  });
  const boardTickets = (statusFilter === "all" ? [...filtered, ...cancelledTickets.filter(inSection)] : filtered).sort(
    (a, b) => new Date(a.createdAtUtc).getTime() - new Date(b.createdAtUtc).getTime(),
  );
  const lateIds = openTickets.filter(isLate).map((ticket) => ticket.kitchenTicketId);
  useLateAlarm({ lateIds, cancelledIds: cancelledTickets.map((ticket) => ticket.kitchenTicketId), now, mutedUntil: mute.mutedUntil, soundReady });

  const readyToday = readyTodayQuery.data
    ? activeSectionId === "all"
      ? readyTodayQuery.data.total
      : readyTodayQuery.data.stations.find((station) => station.kitchenStationId === activeSectionId)?.count ?? 0
    : null;
  const sectionCounts = {};
  for (const ticket of openTickets) sectionCounts[ticket.kitchenStationId] = (sectionCounts[ticket.kitchenStationId] || 0) + 1;

  const actions = useKitchenTicketActions(currentCompanyId, currentBranchId);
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
  const ids = (ticket) => ({ kitchenStationId: ticket.kitchenStationId, kitchenTicketId: ticket.kitchenTicketId });
  const runAction = async (ticket, action) => {
    if (!canManage) return;
    const id = ticket.kitchenTicketId;
    const optimistic = action === "accept" ? setAcceptedIds : action === "start" ? setStartedIds : setDoneIds;
    toggleIn(optimistic, id, true);
    toggleIn(setBusyIds, id, true);
    try {
      await actions[action].mutateAsync(ids(ticket));
      if (action === "ready") readyTodayQuery.refetch();
      if (overlay?.type === "ticket" && action === "ready") setOverlay(null);
    } catch (error) {
      toggleIn(optimistic, id, false);
      if (["KitchenTicket.InvalidStatusTransition", "KitchenTicket.NotAvailable", "KitchenTicket.AcceptRequired"].includes(error?.code)) board.refetch();
      notify(error?.message || t("kitchen.notice.lifecycleError"));
    } finally {
      toggleIn(setBusyIds, id, false);
    }
  };
  const recallTicket = async (ticket) => {
    if (!canManage) return;
    const id = ticket.kitchenTicketId;
    toggleIn(setBusyIds, id, true);
    try {
      await actions.recall.mutateAsync(ids(ticket));
      toggleIn(setDoneIds, id, false);
      notify(t("kitchen.recent.recalled", { number: ticket.orderNumber || "" }));
    } catch (error) {
      notify(error?.code === "KitchenTicket.RecallWindowExpired" ? t("kitchen.recent.windowExpired") : error?.message || t("kitchen.notice.lifecycleError"));
    } finally {
      toggleIn(setBusyIds, id, false);
    }
  };

  const start = async () => {
    setStarted(true);
    fullscreen.enter();
    await unlockKitchenAudio();
  };

  const allFailed = board.stationCount > 0 && board.failedCount === board.stationCount;
  let gate = null;
  if (!currentCompanyId || !currentBranchId) gate = <EmptyState title={t("kitchen.gate.selectCompanyBranch.title")} message={t("kitchen.gate.selectCompanyBranch.message")} />;
  else if (viewPermissionQuery.isLoading) gate = <LoadingState label={t("kitchen.gate.checkingAccess")} />;
  else if (viewPermissionQuery.isError || !viewPermissionQuery.hasPermission) gate = <EmptyState title={t("kitchen.gate.noPermission.title")} message={t("kitchen.gate.noPermission.message")} />;
  else if (stationsQuery.isLoading) gate = <LoadingState label={t("kitchen.loadingStations")} />;
  else if (stationsQuery.isError) gate = <ErrorState title={t("kitchen.stationsUnavailable.title")} message={t("kitchen.stationsUnavailable.message")} />;
  else if (!stations.length) gate = <EmptyState title={t("kitchen.emptyStations.title")} message={t("kitchen.emptyStations.message")} />;

  const activeStation = activeSectionId === "all" ? null : stationById.get(activeSectionId);
  const stats = [
    { key: "new", className: "is-new", value: counts.new },
    { key: "preparing", className: "is-preparing", value: counts.preparing },
    { key: "late", className: "is-late", value: counts.late },
  ];

  // board entries: the card is rendered by KdsPacked, which decides how many items fit
  const entries = boardTickets.map((ticket) => ({
    key: ticket.kitchenTicketId,
    render: ({ shown, hidden, measuring }) => (
      <KitchenTicketCard
        ticket={ticket}
        now={now}
        targetMinutes={targetOf(ticket)}
        requireAccept={Boolean(stationById.get(ticket.kitchenStationId)?.requireAcceptStep)}
        canManage={canManage}
        busy={busyIds.has(ticket.kitchenTicketId)}
        onAction={runAction}
        onOpen={(target) => setOverlay({ type: "ticket", id: target.kitchenTicketId })}
        shown={shown}
        hidden={hidden}
        isFresh={freshIds.has(ticket.kitchenTicketId)}
        measuring={measuring}
      />
    ),
  }));
  const signature = boardTickets
    .map((ticket) => `${ticket.kitchenTicketId}:${ticket.status}:${ticket.kitchenNote || ""}:${ticket.items.map((item) => `${item.quantity}${item.kitchenNote || ""}${item.modifiers?.length || 0}`).join(",")}`)
    .join("|") + `|${canManage}`;

  const openTicket = overlay?.type === "ticket" ? [...openTickets, ...cancelledTickets].find((ticket) => ticket.kitchenTicketId === overlay.id) : null;
  const mutedLeft = mute.mutedUntil - now;

  return (
    <div className="kds-root" dir="auto">
      <header className="kds-top">
        <div className="kds-logo" aria-hidden="true"><i className="b1" /><i className="b2" /><i className="b3" /><i className="b4" /></div>
        <h1 className="kds-title">
          {pinned ? <span className="kds-pinned-name">{pinned.name}</span> : t("kitchen.board.title")}
          {!pinned && branchName && <small>{branchName}</small>}
        </h1>

        {!gate && !pinned && stations.length > 1 && (
          <div className="kds-tabs">
            <button type="button" className="kds-tab" aria-pressed={activeSectionId === "all"} onClick={() => setSectionId("all")}>
              {t("kitchen.board.allStations")} <b>{openTickets.length}</b>
            </button>
            {stations.map((station) => (
              <button key={station.kitchenStationId} type="button" className="kds-tab" aria-pressed={activeSectionId === station.kitchenStationId} onClick={() => setSectionId(station.kitchenStationId)}>
                {station.name} <b>{sectionCounts[station.kitchenStationId] || 0}</b>
              </button>
            ))}
          </div>
        )}

        {!gate && (
          <div className="kds-stats">
            {stats.map((stat) => (
              <button key={stat.key} type="button" className={`kds-stat ${stat.className}`} aria-pressed={statusFilter === stat.key} onClick={() => setStatusFilter((current) => (current === stat.key ? "all" : stat.key))} title={t(`kitchen.board.status.${stat.key}`)}>
                <span className="n">{stat.value}</span>
                <span className="l">{t(`kitchen.board.status.${stat.key}`)}</span>
              </button>
            ))}
            <span className="kds-stat is-ready" title={t("kitchen.board.readyTodayHint")}>
              <span className="n">{readyToday ?? "–"}</span>
              <span className="l">{t("kitchen.board.status.readyToday")}</span>
            </span>
            <span className="kds-target-ro" title={t("kitchen.board.targetHint")}>
              {activeStation ? t("kitchen.board.targetMinutes", { minutes: activeStation.targetPrepMinutes ?? DEFAULT_TARGET }) : t("kitchen.board.targetPerStation")}
            </span>
          </div>
        )}

        <div className="kds-top-end">
          {!soundReady ? (
            <button type="button" className="kds-chip is-off" onClick={start}><VolumeX size={16} />{t("kitchen.board.soundLocked")}</button>
          ) : mute.muted ? (
            <button type="button" className="kds-chip is-muted" onClick={mute.unmute} title={t("kitchen.sound.unmute")}><BellOff size={16} />{t("kitchen.sound.mutedFor", { time: mmss(mutedLeft) })}</button>
          ) : (
            <button type="button" className="kds-chip is-on" onClick={mute.mute} title={t("kitchen.sound.mute5")}><Volume2 size={16} />{t("kitchen.sound.on")}</button>
          )}
          {!gate && (
            <span className={`kds-live ${allFailed ? "is-off" : ""}`} title={allFailed ? t("kitchen.board.offline") : t("kitchen.board.live")}><i /></span>
          )}
          <KitchenClock now={now} />
          {!gate && (
            <>
              <button type="button" className="kds-icon-btn" onClick={() => setOverlay({ type: "recent" })} title={t("kitchen.recent.title")} aria-label={t("kitchen.recent.title")}><History size={20} /></button>
              <button type="button" className="kds-icon-btn" onClick={() => setOverlay({ type: "summary" })} title={t("kitchen.summary.title")} aria-label={t("kitchen.summary.title")}><ClipboardList size={20} /></button>
              <button type="button" className="kds-icon-btn" onClick={() => setOverlay({ type: "settings" })} title={t("kitchen.settings.title")} aria-label={t("kitchen.settings.title")}><Settings size={20} /></button>
            </>
          )}
          <button type="button" className="kds-icon-btn" onClick={fullscreen.toggle} title={fullscreen.active ? t("kitchen.fullscreen.exit") : t("kitchen.fullscreen.enter")} aria-label={fullscreen.active ? t("kitchen.fullscreen.exit") : t("kitchen.fullscreen.enter")}>
            {fullscreen.active ? <Minimize size={20} /> : <Maximize size={20} />}
          </button>
          <button type="button" className="kds-icon-btn" onClick={() => { fullscreen.exit(); navigate(ROUTES.DASHBOARD); }} title={t("kitchen.exit")} aria-label={t("kitchen.exit")}><LogOut size={20} /></button>
        </div>
      </header>

      <main className="kds-main">
        {gate ? (
          <div className="kds-gate">{gate}</div>
        ) : board.isLoading ? (
          <div className="kds-empty">{t("kitchen.loadingTickets")}</div>
        ) : allFailed ? (
          <div className="kds-empty"><b>{t("kitchen.ticketsUnavailable.title")}</b>{t("kitchen.ticketsUnavailable.message")}</div>
        ) : (
          <KdsPacked
            entries={entries}
            signature={signature}
            minColumnWidth={240}
            gap={10}
            resetKey={`${activeSectionId}:${statusFilter}`}
            className="kds-board"
            emptyContent={<div className="kds-empty"><b>{t("kitchen.board.emptyTitle")}</b>{t("kitchen.board.emptyMessage")}</div>}
          />
        )}
      </main>

      {openTicket && (
        <TicketDetailsOverlay
          ticket={openTicket}
          now={now}
          targetMinutes={targetOf(openTicket)}
          requireAccept={Boolean(stationById.get(openTicket.kitchenStationId)?.requireAcceptStep)}
          canManage={canManage}
          busy={busyIds.has(openTicket.kitchenTicketId)}
          onAction={runAction}
          onClose={() => setOverlay(null)}
          printJob={printJobsByTicketId.get(openTicket.kitchenTicketId)}
          showPrintStatus={showPrintStatus}
        />
      )}
      {overlay?.type === "recent" && (
        <RecentTicketsOverlay tickets={[...finishedTickets, ...recent.filter((ticket) => ticket.status === "Cancelled")].filter(inSection)} canManage={canManage} busyIds={busyIds} onRecall={recallTicket} onClose={() => setOverlay(null)} />
      )}
      {overlay?.type === "summary" && <ItemSummaryOverlay tickets={filtered} onClose={() => setOverlay(null)} />}
      {overlay?.type === "settings" && (
        <KitchenSettingsOverlay
          stations={stations}
          pinned={pinned}
          canManage={canManage}
          onPin={(station) => { pin(station); setOverlay(null); }}
          onUnpin={() => { unpin(); setOverlay(null); }}
          onOpenAdmin={() => { fullscreen.exit(); navigate(ROUTES.KITCHEN_ADMIN); }}
          onClose={() => setOverlay(null)}
        />
      )}

      {!started && !gate && <KdsStartOverlay onStart={start} />}
      {toast && <div className="kds-toast">{toast}</div>}
      {board.failedCount > 0 && !allFailed && !toast && <div className="kds-toast is-warn">{t("kitchen.partialLoadWarning")}</div>}
    </div>
  );
}
