import { useEffect } from "react";
import { X } from "lucide-react";
import { useI18n } from "../../../../i18n/I18nContext";

// POS cart. From md up it is a large dialog in the middle of the screen (lines on one side,
// totals and actions on the other -- see OrderSidebar); below md it is a full-width bottom sheet.
// It stays mounted while closed (inert + hidden) so OrderSidebar keeps its local state.
// The overlay is a light scrim and only exists for click-outside-to-close.
export function OrderBottomSheet({ open, onClose, children }) {
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return undefined;

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-[90] bg-black/15 transition-opacity duration-200 motion-reduce:transition-none ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("pos.cart.sheetTitle")}
        // Below md: a full-width bottom sheet that slides up. From md up: a large dialog in the
        // middle of the screen (two columns, see OrderSidebar) that fades and scales in.
        className={`fixed inset-x-0 bottom-0 z-[95] flex max-h-[88dvh] flex-col overflow-hidden rounded-t-2xl border border-pos-border bg-pos-card shadow-2xl transition-[translate,scale,opacity] duration-200 ease-out motion-reduce:transition-none
          md:inset-auto md:left-1/2 md:top-1/2 md:h-[min(700px,calc(100dvh-2rem))] md:max-h-none md:w-[min(1040px,calc(100vw-2rem))] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[20px]
          ${open ? "translate-y-0 md:scale-100 md:opacity-100" : "translate-y-full md:pointer-events-none md:scale-95 md:opacity-0"}`}
        // Keeps the (collapsed) sheet out of the tab/focus order and off-screen readers while
        // closed, without unmounting it -- unmounting would drop OrderSidebar's own local state
        // (e.g. its scroll position) every time the cashier closes the cart.
        inert={!open}
      >
        <div className="flex shrink-0 items-center justify-center border-b border-pos-border px-4 py-2 sm:hidden">
          <span aria-hidden="true" className="h-1.5 w-12 rounded-full bg-pos-border" />
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("pos.cart.close")}
          className="absolute end-3 top-8 z-10 grid h-10 w-10 place-items-center rounded-xl border border-pos-border bg-pos-card text-pos-muted transition md:end-5 md:top-5 md:h-11 md:w-11"
        >
          <X size={18} />
        </button>
        <div className="min-h-0 flex-1 overflow-y-auto scrollbar-none md:overflow-hidden">{children}</div>
      </div>
    </>
  );
}
