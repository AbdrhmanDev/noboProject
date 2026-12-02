import { Printer, Timer } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { PrintJobStatusBadge } from "../../devices/components/PrintJobStatusBadge";

// Rough pixel heights (see kitchen-board.css) so the card shows only the items that fit -- it
// never scrolls. An item row is the quantity box plus the gap; add-ons and a note add a line each.
const ITEM_ROW = 33;
const EXTRA_LINE = 12;
const NOTE_LINE = 20;
const MORE_LINE = 20;
const PRINT_LINE = 20;
const ORDER_NOTE = 32;
const itemNote = (item) => item.kitchenNote || item.note;
const itemHeight = (item) => ITEM_ROW + (item.modifiers.length ? EXTRA_LINE : 0) + (itemNote(item) ? NOTE_LINE : 0);

function elapsedLabel(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${String(minutes).padStart(2, "0")}:${seconds}`;
}

/**
 * One kitchen order on the board. The header colour is its stage: blue = new, yellow = preparing,
 * pink = past the target preparation time. The timer counts from when the order reached the
 * kitchen. The button moves it on: "Start preparing" (New) and then "Ready" (Preparing), which
 * takes it off the board.
 *
 * `itemSpace` is the height (px) left for items; the ones that don't fit collapse into "+ N more".
 */
export function KitchenTicketCard({
  ticket,
  now,
  targetMinutes,
  isFresh,
  canManage,
  busy,
  onStart,
  onReady,
  onAccept,
  requireAccept = false,
  itemSpace,
  printJob,
  showPrintStatus = false,
}) {
  const { t } = useI18n();
  const elapsed = now - new Date(ticket.createdAtUtc).getTime();
  const lateMinutes = Math.floor(elapsed / 60000) - targetMinutes;
  const isLate = lateMinutes >= 0;
  // KDS Phase 1: an Accepted ticket has been seen but not started -- it still looks "new" and its
  // button starts it. A New ticket at a station that requires the accept step is accepted first.
  const isNew = ticket.status === "New" || ticket.status === "Accepted";
  const needsAccept = ticket.status === "New" && requireAccept;
  const stage = isLate ? "is-late" : isNew ? "is-new" : "is-preparing";
  const table = ticket.restaurantTable;
  const code = ticket.orderNumber || `#${ticket.kitchenTicketId.slice(-4).toUpperCase()}`;
  const typeLabel = t(`kitchen.type.${ticket.fulfillmentType}`);
  const cashierName = ticket.createdByName || ticket.cashierName;
  const orderNote = ticket.kitchenNote || ticket.note;

  // The print row only shows when this ticket has a kitchen print job (and the viewer may see it):
  // on a screen this tight, a "no print job" line on every card would only take item space.
  const hasPrintRow = showPrintStatus && Boolean(printJob);
  const budget = itemSpace - (orderNote ? ORDER_NOTE : 0) - (hasPrintRow ? PRINT_LINE : 0);
  const shown = [];
  let used = 0;
  for (const [index, item] of ticket.items.entries()) {
    const height = itemHeight(item);
    const reserve = index < ticket.items.length - 1 ? MORE_LINE : 0;
    if (shown.length && used + height + reserve > budget) break;
    shown.push(item);
    used += height;
  }
  const hidden = ticket.items.length - shown.length;

  let status = "";
  if (isLate) status = t("kitchen.board.lateBy", { minutes: lateMinutes + 1 });
  else if (isNew) status = t("kitchen.board.status.new");
  else if (cashierName) status = t("kitchen.card.cashier", { name: cashierName });

  return (
    <article className={`kds-card ${stage} ${isFresh ? "is-fresh" : ""}`}>
      <div className="kds-ch">
        <span className="id">
          {table ? `${t("kitchen.card.table")} ${table.code}` : typeLabel}
        </span>
        <span className="tm">
          <Timer size={18} strokeWidth={2.6} />
          {elapsedLabel(elapsed)}
        </span>
        <span className="sub">
          <bdi>{code}</bdi>
          {table ? ` · ${typeLabel}` : ""}
        </span>
        <span className="sub2">{status}</span>
      </div>

      <div className="kds-items">
        {shown.map((item) => (
          <div key={item.kitchenTicketItemId} className="kds-it">
            <span className="q">{Number(item.quantity)}</span>
            <span className="min-w-0">
              {item.productName}
              {item.variantName && item.variantName !== item.productName && (
                <span className="v"> · {item.variantName}</span>
              )}
              {item.modifiers.length > 0 && (
                <span className="m">+ {item.modifiers.map((modifier) => modifier.modifierOptionName).join(" · ")}</span>
              )}
              {itemNote(item) && <span className="note">{itemNote(item)}</span>}
            </span>
          </div>
        ))}
      </div>
      {hidden > 0 && <div className="kds-more">{t("kitchen.board.moreItems", { count: hidden })}</div>}
      {orderNote && <div className="kds-order-note">{t("kitchen.card.orderNote", { note: orderNote })}</div>}
      {hasPrintRow && (
        <div className="kds-print">
          <Printer size={12} />
          {t("printing.kitchenTicket.label")}
          <PrintJobStatusBadge status={printJob.status} transport={printJob.transport} />
        </div>
      )}

      <button
        type="button"
        className="kds-act"
        disabled={!canManage || busy}
        title={canManage ? undefined : t("kitchen.card.noManage")}
        onClick={() => (needsAccept ? onAccept?.(ticket) : isNew ? onStart(ticket) : onReady(ticket))}
      >
        {needsAccept ? t("kitchen.board.accept") : isNew ? t("kitchen.board.start") : t("kitchen.board.ready")}
      </button>
    </article>
  );
}
