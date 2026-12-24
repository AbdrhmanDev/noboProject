import { ChefHat, Printer } from "lucide-react";
import { useI18n } from "../../../../i18n/I18nContext";

// Open check: "send the new items to the kitchen" (the next round) and "print the pre-bill". Shown on a confirmed dine-in check only.
export function OpenCheckActions({ pendingCount, canSend, isSending, onSend, canPrintBill, isPrintingBill, onPrintBill }) {
  const { t } = useI18n();
  return (
    <div className="mb-2 flex gap-2" data-testid="open-check-actions">
      {pendingCount > 0 && (
        <button
          type="button"
          disabled={!canSend || isSending}
          onClick={onSend}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-pos-primary-strong font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ChefHat size={18} />
          {isSending ? "…" : t("pos.openCheck.send", { count: pendingCount })}
        </button>
      )}
      {canPrintBill && (
        <button
          type="button"
          disabled={isPrintingBill}
          onClick={onPrintBill}
          className={`flex h-12 items-center justify-center gap-2 rounded-xl border border-pos-border bg-pos-card font-bold transition disabled:opacity-50 ${pendingCount > 0 ? "px-3" : "flex-1"}`}
        >
          <Printer size={17} />
          {isPrintingBill ? "…" : t("pos.openCheck.printBill")}
        </button>
      )}
    </div>
  );
}
