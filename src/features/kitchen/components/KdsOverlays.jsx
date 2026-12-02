import { useMemo } from "react";
import { Hand, Pin, PinOff, X } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { PrintJobStatusBadge } from "../../devices/components/PrintJobStatusBadge";
import { KdsPacked } from "./KdsPacked";
import { TicketItem } from "./KitchenTicketCard";
import { ticketAction, ticketStage, ticketTypeLabel } from "../utils/ticketStage";
import { ticketCountdown } from "../utils/countdown";
import { shortOrderNumber, variantSuffix } from "../utils/kitchenText";

// A full-screen kitchen overlay: fixed to the viewport, never scrolls (its content is a KdsPacked).
export function KdsOverlay({ title, onClose, children, actions = null, tone = "" }) {
  const { t } = useI18n();
  return (
    <div className="kds-overlay" role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined} onClick={onClose}>
      <div className={`kds-sheet ${tone}`} onClick={(event) => event.stopPropagation()}>
        <header className="kds-sheet-head">
          <div className="kds-sheet-title">{title}</div>
          {actions}
          <button type="button" className="kds-icon-btn" onClick={onClose} aria-label={t("kitchen.overlay.close")}>
            <X size={22} />
          </button>
        </header>
        <div className="kds-sheet-body">{children}</div>
      </div>
    </div>
  );
}

const fmtTime = (value, lang) =>
  value ? new Intl.DateTimeFormat(`${lang}-u-nu-latn`, { hour: "numeric", minute: "2-digit" }).format(new Date(value)) : "—";

// Everything about one ticket: all items (paged to fit), notes, timestamps and the action button.
export function TicketDetailsOverlay({ ticket, now, targetMinutes, requireAccept, canManage, busy, onAction, onClose, printJob, showPrintStatus }) {
  const { t, lang } = useI18n();
  const countdown = ticketCountdown(ticket.createdAtUtc, targetMinutes, now);
  const stage = ticketStage(ticket, countdown.late);
  const action = ticket.status === "Cancelled" ? null : ticketAction(ticket, requireAccept);
  const entries = useMemo(
    () => ticket.items.map((item) => ({ key: item.kitchenTicketItemId, render: () => <div className="kds-detail-item"><TicketItem item={item} /></div> })),
    [ticket.items],
  );
  const signature = ticket.items.map((item) => `${item.kitchenTicketItemId}:${item.quantity}:${item.kitchenNote || ""}`).join("|");
  return (
    <KdsOverlay
      onClose={onClose}
      tone={stage}
      title={
        <span className="kds-detail-title">
          <bdi className="no">{shortOrderNumber(ticket.orderNumber)}</bdi>
          <span>{ticketTypeLabel(ticket, t)}</span>
          <span className={`cd ${countdown.late ? "is-over" : ""}`}><bdi>{ticket.status === "Cancelled" ? t("kitchen.card.cancelled") : countdown.label}</bdi></span>
        </span>
      }
    >
      <div className="kds-detail">
        <div className="kds-detail-facts">
          <span>{t("kitchen.detail.station")}: <b>{ticket.kitchenStationName}</b></span>
          <span>{t("kitchen.detail.received")}: <b>{fmtTime(ticket.createdAtUtc, lang)}</b></span>
          {ticket.acceptedAtUtc && <span>{t("kitchen.detail.accepted")}: <b>{fmtTime(ticket.acceptedAtUtc, lang)}</b></span>}
          {ticket.startedAtUtc && <span>{t("kitchen.detail.started")}: <b>{fmtTime(ticket.startedAtUtc, lang)}</b></span>}
          {ticket.createdByName && <span>{t("kitchen.detail.cashier")}: <b>{ticket.createdByName}</b></span>}
          {ticket.recallCount > 0 && <span>{t("kitchen.detail.recalled", { count: ticket.recallCount })}</span>}
          {showPrintStatus && printJob && (
            <span className="kds-detail-print">{t("printing.kitchenTicket.label")} <PrintJobStatusBadge status={printJob.status} transport={printJob.transport} /></span>
          )}
        </div>
        {ticket.kitchenNote && <div className="kds-onote is-big">{ticket.kitchenNote}</div>}
        <KdsPacked entries={entries} signature={signature} minColumnWidth={300} resetKey={ticket.kitchenTicketId} className="kds-detail-items" />
        {action && (
          <button type="button" className={`kds-act is-${action} is-wide`} disabled={!canManage || busy} onClick={() => onAction(ticket, action)}>
            {t(`kitchen.board.${action}`)}
          </button>
        )}
      </div>
    </KdsOverlay>
  );
}

// Recently finished (Ready/Served within the recall window) with Recall; recent cancellations too.
export function RecentTicketsOverlay({ tickets, canManage, busyIds, onRecall, onClose }) {
  const { t, lang } = useI18n();
  const entries = useMemo(
    () =>
      tickets
        .slice()
        .sort((a, b) => new Date(b.readyAtUtc || b.cancelledAtUtc || b.createdAtUtc) - new Date(a.readyAtUtc || a.cancelledAtUtc || a.createdAtUtc))
        .map((ticket) => ({
          key: ticket.kitchenTicketId,
          render: () => (
            <div className={`kds-recent ${ticket.status === "Cancelled" ? "is-cancelled" : ""}`}>
              <div className="kds-recent-head">
                <bdi className="no">{shortOrderNumber(ticket.orderNumber)}</bdi>
                <span className="st">{t(`kitchen.status.${ticket.status.toLowerCase()}`)}</span>
              </div>
              <div className="kds-recent-sub">
                {ticket.kitchenStationName} · {ticket.status === "Cancelled" ? fmtTime(ticket.cancelledAtUtc, lang) : fmtTime(ticket.servedAtUtc || ticket.readyAtUtc, lang)}
              </div>
              <div className="kds-recent-items">
                {ticket.items.map((item) => `${Number(item.quantity)}× ${item.productName}${variantSuffix(item.productName, item.variantName) ? " " + variantSuffix(item.productName, item.variantName) : ""}`).join("، ")}
              </div>
              {ticket.status !== "Cancelled" && (
                <button type="button" className="kds-act is-recall" disabled={!canManage || busyIds.has(ticket.kitchenTicketId)} onClick={() => onRecall(ticket)}>
                  {t("kitchen.board.recall")}
                </button>
              )}
            </div>
          ),
        })),
    [tickets, canManage, busyIds, onRecall, t, lang],
  );
  const signature = tickets.map((ticket) => `${ticket.kitchenTicketId}:${ticket.status}:${busyIds.has(ticket.kitchenTicketId)}`).join("|");
  return (
    <KdsOverlay title={t("kitchen.recent.title")} onClose={onClose}>
      <KdsPacked
        entries={entries}
        signature={signature}
        minColumnWidth={260}
        resetKey="recent"
        emptyContent={<div className="kds-empty"><b>{t("kitchen.recent.empty")}</b></div>}
      />
    </KdsOverlay>
  );
}

// What to cook now, summed by item over the tickets on screen.
export function ItemSummaryOverlay({ tickets, onClose }) {
  const { t } = useI18n();
  const rows = useMemo(() => {
    const totals = new Map();
    for (const ticket of tickets) {
      for (const item of ticket.items) {
        const suffix = variantSuffix(item.productName, item.variantName);
        const name = suffix ? `${item.productName} ${suffix}` : item.productName;
        totals.set(name, (totals.get(name) || 0) + Number(item.quantity));
      }
    }
    return [...totals].sort((a, b) => b[1] - a[1]);
  }, [tickets]);
  const entries = rows.map(([name, quantity]) => ({
    key: name,
    render: () => (
      <div className="kds-sum-row">
        <span className="q">{quantity}</span>
        <span>{name}</span>
      </div>
    ),
  }));
  return (
    <KdsOverlay title={t("kitchen.summary.title")} onClose={onClose}>
      <KdsPacked entries={entries} signature={rows.map(([n, q]) => `${n}:${q}`).join("|")} minColumnWidth={260} gap={6} resetKey="summary"
        emptyContent={<div className="kds-empty"><b>{t("kitchen.board.emptyTitle")}</b></div>} />
    </KdsOverlay>
  );
}

// This device: pin it to one station (or show all), and each station's target time (read-only).
export function KitchenSettingsOverlay({ stations, pinned, onPin, onUnpin, onClose, onOpenAdmin, canManage }) {
  const { t } = useI18n();
  return (
    <KdsOverlay title={t("kitchen.settings.title")} onClose={onClose}>
      <div className="kds-settings">
        <p className="kds-settings-hint">{t("kitchen.settings.pinHint")}</p>
        <div className="kds-settings-list">
          {stations.map((station) => {
            const isPinned = pinned?.kitchenStationId === station.kitchenStationId;
            return (
              <button key={station.kitchenStationId} type="button" className="kds-settings-station" aria-pressed={isPinned} onClick={() => onPin(station)}>
                <Pin size={18} />
                <b>{station.name}</b>
                <span>{station.code}</span>
                <span className="tgt">{t("kitchen.board.targetMinutes", { minutes: station.targetPrepMinutes ?? 15 })}</span>
                {station.requireAcceptStep && <span className="acc">{t("kitchen.settings.acceptStep")}</span>}
              </button>
            );
          })}
        </div>
        <div className="kds-settings-actions">
          <button type="button" className="kds-btn" disabled={!pinned} onClick={onUnpin}>
            <PinOff size={18} /> {t("kitchen.settings.unpin")}
          </button>
          {canManage && (
            <button type="button" className="kds-btn" onClick={onOpenAdmin}>
              {t("kitchen.action.configuration")}
            </button>
          )}
        </div>
        <p className="kds-settings-hint">{t("kitchen.settings.urlHint")}</p>
      </div>
    </KdsOverlay>
  );
}

// Shown on load over the live board (semi-transparent, the board keeps updating underneath): browsers
// keep sound off until someone taps, and full screen needs a tap too.
export function KdsStartOverlay({ onStart }) {
  const { t } = useI18n();
  return (
    <button type="button" className="kds-start" onClick={onStart}>
      <span className="kds-start-box">
        <Hand size={44} />
        <b>{t("kitchen.start.title")}</b>
        <span>{t("kitchen.start.subtitle")}</span>
      </span>
    </button>
  );
}
