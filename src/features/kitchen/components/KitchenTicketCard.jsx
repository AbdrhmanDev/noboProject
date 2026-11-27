import { Check, CircleSlash, Printer } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { PrintJobErrorMessage } from "../../devices/components/PrintJobErrorMessage";
import { PrintJobStatusBadge } from "../../devices/components/PrintJobStatusBadge";

// Order type chip at the top of every ticket.
const FULFILLMENT_TONES = {
  DineIn: "bg-accent-soft text-accent",
  Takeaway: "bg-success-soft text-success",
  Delivery: "bg-warning-soft text-warning",
};

// A ticket counts as "new" (blue frame + badge) for its first two minutes on the board.
const NEW_FOR_MS = 2 * 60 * 1000;
// Older than this and the age turns red, so a waiting order stands out.
const LATE_AFTER_MINUTES = 10;

function ticketAge(createdAtUtc, now, lang) {
  const minutes = Math.max(0, Math.floor((now - new Date(createdAtUtc).getTime()) / 60000));
  if (!Number.isFinite(minutes)) return { minutes: 0, label: "--" };
  if (minutes < 1) return { minutes, label: null };
  const [value, unit] = minutes < 60 ? [minutes, "minute"] : [Math.floor(minutes / 60), "hour"];
  return { minutes, label: new Intl.NumberFormat(lang, { style: "unit", unit, unitDisplay: "short" }).format(value) };
}

/**
 * One kitchen order. The whole card is the button: one tap means "done", and the page takes it
 * off the board (KitchenPage.completeTicket). Shows the order type and table, how long it has
 * been waiting, every item with its size and add-ons, and -- when the API sends them -- the
 * cashier's name, a note per item and a note for the whole order.
 *
 * `printJob` is this ticket's own kitchen print job, matched by the page; `showPrintStatus` is
 * false when the viewer lacks Devices.View, and the print row is left out.
 */
export function KitchenTicketCard({ ticket, now, canManage, onComplete, printJob, showPrintStatus = false }) {
  const { t, lang } = useI18n();
  const table = ticket.restaurantTable;
  const cashierName = ticket.createdByName || ticket.cashierName;
  const orderNote = ticket.kitchenNote || ticket.note;
  const age = ticketAge(ticket.createdAtUtc, now, lang);
  const isNew = now - new Date(ticket.createdAtUtc).getTime() < NEW_FOR_MS;
  const typeLabel = t(`kitchen.type.${ticket.fulfillmentType}`);

  return (
    <button
      type="button"
      onClick={() => onComplete(ticket)}
      disabled={!canManage}
      aria-label={t("kitchen.card.doneLabel", { order: table ? table.code : ticket.kitchenTicketId.slice(-4) })}
      className={`relative flex h-[420px] w-full flex-col overflow-hidden rounded-[18px] border bg-surface text-start shadow-[var(--shadow-surface)] transition enabled:active:scale-[.98] disabled:cursor-default ${
        isNew ? "border-2 border-accent ring-4 ring-accent/15" : "border-line"
      }`}
    >
      {isNew && (
        <span
          style={{ color: "#fff" }}
          className="absolute left-1/2 top-0 -translate-x-1/2 rounded-b-[10px] bg-accent px-3 py-0.5 text-xs font-black"
        >
          {t("kitchen.card.new")}
        </span>
      )}

      <div className="flex w-full items-center justify-between gap-3 border-b border-line px-4 py-3">
        {table ? (
          <span className="flex items-baseline gap-1.5">
            <span className="text-sm font-bold text-muted">{t("kitchen.card.table")}</span>
            <bdi className="text-[28px] font-black leading-none text-ink">{table.code}</bdi>
          </span>
        ) : (
          <bdi className="text-[26px] font-black leading-none text-ink">#{ticket.kitchenTicketId.slice(-4).toUpperCase()}</bdi>
        )}
        <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-black ${FULFILLMENT_TONES[ticket.fulfillmentType] || "bg-inset text-muted"}`}>
          {typeLabel}
        </span>
      </div>

      <div className="flex w-full items-center justify-between gap-3 px-4 pt-2 text-[13px] font-bold text-muted">
        <span className="truncate">{cashierName ? t("kitchen.card.cashier", { name: cashierName }) : ""}</span>
        <span className={`shrink-0 ${age.minutes >= LATE_AFTER_MINUTES ? "text-danger" : ""}`}>
          {age.label ? t("kitchen.card.since", { duration: age.label }) : t("kitchen.card.justNow")}
        </span>
      </div>

      {showPrintStatus && (
        <div className="w-full px-4 pt-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-subtle">
            {printJob ? (
              <>
                <Printer size={12} />
                {t("printing.kitchenTicket.label")}
                <PrintJobStatusBadge status={printJob.status} transport={printJob.transport} />
              </>
            ) : (
              <>
                <CircleSlash size={12} />
                {t("printing.kitchenTicket.unavailable")}
              </>
            )}
          </div>
          {printJob?.status === "Failed" && (
            <div className="mt-1">
              <PrintJobErrorMessage printJob={printJob} />
            </div>
          )}
        </div>
      )}

      <div className="grid min-h-0 w-full flex-1 content-start gap-3 overflow-y-auto px-4 py-3 scrollbar-none">
        {ticket.items.map((item) => (
          <div key={item.kitchenTicketItemId} className="grid grid-cols-[38px_minmax(0,1fr)] gap-2.5">
            <span
              style={{ color: "#fff" }}
              className="grid h-[38px] place-items-center rounded-[10px] bg-ink text-lg font-black"
            >
              {Number(item.quantity)}
            </span>
            <div className="min-w-0">
              <div className="text-[17px] font-black leading-snug text-ink">
                {item.productName}
                {item.variantName && item.variantName !== item.productName && (
                  <span className="text-[13px] font-bold text-muted"> · {item.variantName}</span>
                )}
              </div>
              {item.modifiers.length > 0 && (
                <div className="text-sm font-extrabold leading-6 text-accent">
                  + {item.modifiers.map((modifier) => modifier.modifierOptionName).join(" · ")}
                </div>
              )}
              {item.note && (
                <div className="mt-1 rounded-lg bg-warning-soft px-2.5 py-1 text-sm font-black text-warning">{item.note}</div>
              )}
            </div>
          </div>
        ))}
      </div>

      {orderNote && (
        <div className="mx-4 mb-2.5 rounded-[10px] border border-dashed border-warning/50 bg-warning-soft px-3 py-2 text-sm font-black text-warning">
          {t("kitchen.card.orderNote", { note: orderNote })}
        </div>
      )}

      <div
        className={`flex w-full items-center justify-center gap-2 border-t border-line py-3 text-[15px] font-black ${
          canManage ? "bg-success-soft/60 text-success" : "bg-inset text-subtle"
        }`}
      >
        {canManage ? (
          <>
            <Check size={18} strokeWidth={3} />
            {t("kitchen.card.tapWhenDone")}
          </>
        ) : (
          t("kitchen.card.noManage")
        )}
      </div>
    </button>
  );
}
