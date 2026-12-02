import { Timer } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { ticketCountdown } from "../utils/countdown";
import { shortOrderNumber, variantSuffix } from "../utils/kitchenText";
import { ticketAction, ticketStage, ticketTypeLabel } from "../utils/ticketStage";

export function TicketItem({ item, measuring = false }) {
  const suffix = variantSuffix(item.productName, item.variantName);
  const note = item.kitchenNote || item.note;
  return (
    <div className="kds-it" data-kds-item={measuring ? "" : undefined}>
      <span className="q">{Number(item.quantity)}</span>
      <span className="nm">
        <span className="pn">
          {item.productName}
          {suffix && <span className="v"> {suffix}</span>}
        </span>
        {item.modifiers?.length > 0 && (
          <span className="m">
            +{" "}
            {item.modifiers
              .map((modifier) => (modifier.quantity > 1 ? `${modifier.modifierOptionName} ×${modifier.quantity}` : modifier.modifierOptionName))
              .join(" · ")}
          </span>
        )}
        {note && <span className="ln">{note}</span>}
      </span>
    </div>
  );
}

/**
 * One kitchen ticket. The order number is the biggest thing on it; the order note sits right under
 * the header (the chef reads it before cooking); each item shows a big quantity, the name, the
 * variant only when it adds something, its add-ons on one line and its own note. One big button
 * moves it on; tapping anywhere else opens the details overlay.
 *
 * `shown` / `hidden` come from the board's packing: a card taller than a column shows the items that
 * fit and "+N more".
 */
export function KitchenTicketCard({
  ticket,
  now,
  targetMinutes,
  requireAccept = false,
  canManage,
  busy,
  onAction,
  onOpen,
  shown = Infinity,
  hidden = 0,
  isFresh = false,
  measuring = false,
}) {
  const { t } = useI18n();
  const cancelled = ticket.status === "Cancelled";
  const countdown = ticketCountdown(ticket.createdAtUtc, targetMinutes, now);
  const stage = ticketStage(ticket, countdown.late);
  const action = cancelled ? null : ticketAction(ticket, requireAccept);
  const items = Number.isFinite(shown) ? ticket.items.slice(0, shown) : ticket.items;
  const number = shortOrderNumber(ticket.orderNumber) || `#${ticket.kitchenTicketId.slice(-4).toUpperCase()}`;

  return (
    <article
      className={`kds-card ${stage} ${isFresh ? "is-fresh" : ""}`}
      onClick={() => !measuring && onOpen?.(ticket)}
      role="button"
      tabIndex={measuring ? -1 : 0}
      aria-label={t("kitchen.card.open", { number })}
      onKeyDown={(event) => {
        if (!measuring && (event.key === "Enter" || event.key === " ") && event.target === event.currentTarget) {
          event.preventDefault();
          onOpen?.(ticket);
        }
      }}
    >
      <header className="kds-ch">
        <bdi className="no">{number}</bdi>
        <span className="meta">
          <span className="type">{ticketTypeLabel(ticket, t)}</span>
          {cancelled ? (
            <span className="cd">{t("kitchen.card.cancelled")}</span>
          ) : (
            <span className={`cd ${countdown.late ? "is-over" : ""}`}>
              <Timer size={15} strokeWidth={2.6} />
              <bdi>{countdown.label}</bdi>
            </span>
          )}
        </span>
      </header>

      {ticket.kitchenNote && <div className="kds-onote">{ticket.kitchenNote}</div>}

      <div className="kds-items">
        {items.map((item) => (
          <TicketItem key={item.kitchenTicketItemId} item={item} measuring={measuring} />
        ))}
        {hidden > 0 && <div className="kds-more">{t("kitchen.board.moreItems", { count: hidden })}</div>}
      </div>

      {action && (
        <button
          type="button"
          className={`kds-act is-${action}`}
          disabled={!canManage || busy}
          title={canManage ? undefined : t("kitchen.card.noManage")}
          onClick={(event) => {
            event.stopPropagation();
            onAction?.(ticket, action);
          }}
        >
          {t(`kitchen.board.${action}`)}
        </button>
      )}
    </article>
  );
}
