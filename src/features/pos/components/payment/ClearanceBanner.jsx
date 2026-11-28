import { useEffect, useRef, useState } from "react";
import { CircleAlert, CircleCheck, Loader2, RefreshCw } from "lucide-react";
import { useI18n } from "../../../../i18n/I18nContext";
import { requestInvoiceClearance } from "../../../payments/api/paymentsApi";

// Phase 2b (KSA Phase 2, Standard / B2B): the sale is paid and its tax invoice must be CLEARED by ZATCA before it prints (its QR comes from
// the cleared invoice). The clearance is requested once, automatically, the moment this banner appears ("sending to ZATCA..."); the server
// waits up to 90 s. Outcomes:
//   cleared         -> the receipt print was requested by the server; done.
//   in progress     -> someone else (the background worker) is sending it right now; "check again".
//   rejected        -> ZATCA refused it: shown with its error; nothing prints.
//   anything else   -> not confirmed yet: the server keeps trying in the background; meanwhile the "order summary - NOT a tax invoice"
//                      slip may be printed from the receipt panel below.
export function ClearanceBanner({ companyId, branchId, issue, onCleared }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [failure, setFailure] = useState(null);
  const started = useRef(false);

  const clear = async () => {
    setBusy(true);
    setFailure(null);
    try {
      const outcome = await requestInvoiceClearance(companyId, branchId, issue.invoiceId);
      setResult(outcome);
      if (outcome.cleared) onCleared?.(outcome);
    } catch (error) {
      setFailure({ code: error?.code, message: error?.message });
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    clear();
    // run once per invoice (the parent keys this component by invoice id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (busy) {
    return (
      <div role="status" aria-live="polite" className="mb-3 flex items-center gap-3 rounded-pos-lg border-2 border-pos-border bg-pos-card p-3 text-pos-text">
        <Loader2 size={20} className="shrink-0 animate-spin" />
        <div className="min-w-0 flex-1">
          <div className="font-bold">{t("pos.clearance.sending")}</div>
          <div className="text-sm text-pos-muted">{t("pos.clearance.sendingHint")}</div>
        </div>
      </div>
    );
  }

  if (result?.cleared) {
    return (
      <div role="status" className="mb-3 flex items-center gap-3 rounded-pos-lg border-2 border-emerald-500/40 bg-pos-card p-3 text-pos-text">
        <CircleCheck size={20} className="shrink-0 text-emerald-400" />
        <div className="font-bold">{t(result.receiptPrintRequested ? "pos.clearance.clearedPrinting" : "pos.clearance.cleared")}</div>
      </div>
    );
  }

  const rejected = result?.status === "Rejected";
  const titleKey = rejected
    ? "pos.clearance.rejected"
    : result?.inProgress
      ? "pos.clearance.inProgress"
      : "pos.clearance.notConfirmed";
  const code = failure?.code || result?.errorCode;
  const message = failure?.message || result?.errorMessage;

  return (
    <div role="alert" className="mb-3 flex items-start gap-3 rounded-pos-lg border-2 border-pos-danger/60 bg-pos-card p-3 text-pos-text">
      <CircleAlert size={20} className="mt-0.5 shrink-0 text-pos-danger-text" />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="font-bold">{t(titleKey)}</div>
        {!rejected && <div className="text-sm">{t("pos.clearance.slipHint")}</div>}
        {code && <div className="pos-num text-xs text-pos-muted">{code}</div>}
        {rejected && message && <div className="text-xs text-pos-muted">{message}</div>}
        {!rejected && (
          <button
            type="button"
            onClick={clear}
            className="mt-1 inline-flex items-center gap-2 rounded-pos border border-pos-border bg-pos-bg px-3 py-2 text-sm font-bold"
          >
            <RefreshCw size={16} />
            {t("pos.clearance.checkAgain")}
          </button>
        )}
      </div>
    </div>
  );
}
