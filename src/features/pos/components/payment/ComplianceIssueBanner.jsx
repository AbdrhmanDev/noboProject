import { useState } from "react";
import { CircleAlert, RefreshCw } from "lucide-react";
import { useI18n } from "../../../../i18n/I18nContext";
import { rePrepareInvoiceCompliance } from "../../../payments/api/paymentsApi";

// Phase 2a (KSA Phase 2): the sale is paid but its ZATCA document could not be prepared (signed, with its QR), so NOTHING was printed.
// "Re-prepare" is idempotent and never prints; once it succeeds the cashier uses the normal receipt reprint below.
export function ComplianceIssueBanner({ companyId, branchId, issue, onResolved }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [current, setCurrent] = useState(issue);

  const rePrepare = async () => {
    setBusy(true);
    try {
      const result = await rePrepareInvoiceCompliance(companyId, branchId, current.invoiceId);
      if (result.status === "PreparationFailed") {
        setCurrent({ ...current, errorCode: result.errorCode, errorMessage: result.errorMessage });
      } else {
        onResolved(result);
      }
    } catch (error) {
      setCurrent({ ...current, errorCode: error?.code, errorMessage: error?.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div role="alert" className="mb-3 flex items-start gap-3 rounded-pos-lg border-2 border-pos-danger/60 bg-pos-card p-3 text-pos-text">
      <CircleAlert size={20} className="mt-0.5 shrink-0 text-pos-danger-text" />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="font-bold">{t("pos.compliance.preparationFailed.title")}</div>
        <div className="text-sm">{t("pos.compliance.preparationFailed.body")}</div>
        {current.errorCode && <div className="pos-num text-xs text-pos-muted">{current.errorCode}</div>}
        <button
          type="button"
          onClick={rePrepare}
          disabled={busy}
          className="mt-1 inline-flex items-center gap-2 rounded-pos border border-pos-border bg-pos-bg px-3 py-2 text-sm font-bold disabled:opacity-50"
        >
          <RefreshCw size={16} className={busy ? "animate-spin" : ""} />
          {busy ? t("pos.compliance.rePreparing") : t("pos.compliance.rePrepare")}
        </button>
      </div>
    </div>
  );
}
