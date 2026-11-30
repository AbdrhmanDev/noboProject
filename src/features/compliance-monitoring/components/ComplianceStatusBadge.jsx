import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Send, X } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { formatDateTime } from "../../../shared/utils/formatters";
import { rePrepareInvoiceCompliance, requestInvoiceClearance } from "../../payments/api/paymentsApi";
import { orderComplianceQueryKey } from "../hooks/useOrderCompliance";

// ZATCA monitoring (M1): one badge vocabulary for every screen. The badge comes from the server's summary of invoice_compliance_states
// (never the XML); "late" is a flag on an unfinished document past its deadline. The actions call the existing endpoints, which enforce
// the permissions and rules; the buttons only appear where the server says the action applies.
const TONES = {
  NotRequired: "border-line bg-raised text-muted",
  Pending: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  PreparationFailed: "border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-300",
  Reported: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  Cleared: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  AcceptedWithWarnings: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  Rejected: "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300",
  Unresolved: "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300",
};

function Row({ label, value, ltr = false }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="flex justify-between gap-3 py-1 text-xs">
      <span className="text-muted">{label}</span>
      <span className="text-end font-semibold text-ink" dir={ltr ? "ltr" : undefined}>{value}</span>
    </div>
  );
}

function ComplianceDialog({ companyId, branchId, salesOrderId, document: doc, compliance: c, onClose }) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const time = (value) => (value ? formatDateTime(value) : null);

  const run = async (action) => {
    setBusy(true);
    setNotice("");
    try {
      if (action === "prepare") await rePrepareInvoiceCompliance(companyId, branchId, doc.invoiceId);
      else await requestInvoiceClearance(companyId, branchId, doc.invoiceId);
      setNotice(t("zatcaStatus.actionDone"));
    } catch (failure) {
      // the HTTP client hands back the server's { code, message }
      setNotice([t("zatcaStatus.actionFailed"), failure?.message, failure?.code ? `(${failure.code})` : ""].filter(Boolean).join(" "));
    } finally {
      setBusy(false);
      queryClient.invalidateQueries({ queryKey: orderComplianceQueryKey(companyId, branchId, salesOrderId) });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" data-testid="zatca-status-dialog">
      <div className="w-full max-w-md rounded-xl bg-surface p-4 shadow-xl">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="text-sm font-black text-ink">
            <span dir="ltr">{doc.invoiceNumber}</span> · {t(`zatcaStatus.badge.${c.badge}`)}
          </div>
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-lg border border-line text-muted" aria-label={t("zatcaStatus.close")}>
            <X size={15} />
          </button>
        </div>

        {c.badge === "NotRequired" ? (
          <p className="text-xs text-muted">{t("zatcaStatus.notRequiredHint")}</p>
        ) : (
          <div className="divide-y divide-line">
            <Row label={t("zatcaStatus.process")} value={c.process ? t(`zatcaStatus.process.${c.process}`) : null} />
            <Row label={t("zatcaStatus.zatcaStatus")} value={c.lastZatcaStatus} ltr />
            <Row label={t("zatcaStatus.zatcaCode")} value={c.lastZatcaCode || c.lastPreparationErrorCode} ltr />
            <Row label={t("zatcaStatus.attempts")} value={c.submissionAttempts || c.preparationAttempts || null} />
            <Row label={t("zatcaStatus.preparedAt")} value={time(c.preparedAtUtc)} />
            <Row label={t("zatcaStatus.firstSubmittedAt")} value={time(c.firstSubmittedAtUtc)} />
            <Row label={t("zatcaStatus.completedAt")} value={time(c.completedAtUtc)} />
            <Row label={t("zatcaStatus.nextAttemptAt")} value={time(c.nextAttemptAtUtc)} />
            <Row label={t("zatcaStatus.deadline")} value={time(c.deadlineUtc)} />
          </div>
        )}

        {(c.lastZatcaMessage || c.lastPreparationErrorMessage) && (
          <p className="mt-3 rounded-lg border border-line bg-raised p-2 text-xs text-ink" dir="auto" data-testid="zatca-message">
            {c.lastZatcaMessage || c.lastPreparationErrorMessage}
          </p>
        )}
        {c.warnings?.length > 0 && (
          <div className="mt-3">
            <div className="mb-1 text-xs font-bold text-amber-700 dark:text-amber-300">{t("zatcaStatus.warnings")}</div>
            <ul className="space-y-1">
              {c.warnings.map((warning) => (
                <li key={warning} className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-ink" dir="ltr">{warning}</li>
              ))}
            </ul>
          </div>
        )}
        {c.badge === "Rejected" && <p className="mt-3 text-xs text-rose-700 dark:text-rose-300">{t("zatcaStatus.rejectedHint")}</p>}
        {c.badge === "Unresolved" && <p className="mt-3 text-xs text-violet-700 dark:text-violet-300">{t("zatcaStatus.unresolvedHint")}</p>}

        {(c.canRePrepare || c.canRetryClearance) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {c.canRePrepare && (
              <button type="button" disabled={busy} onClick={() => run("prepare")}
                className="flex h-9 items-center gap-2 rounded-lg bg-accent px-3 text-xs font-bold text-white disabled:opacity-50">
                <RefreshCw size={14} /> {t("zatcaStatus.rePrepare")}
              </button>
            )}
            {c.canRetryClearance && (
              <button type="button" disabled={busy} onClick={() => run("clearance")}
                className="flex h-9 items-center gap-2 rounded-lg bg-accent px-3 text-xs font-bold text-white disabled:opacity-50">
                <Send size={14} /> {t("zatcaStatus.retryClearance")}
              </button>
            )}
          </div>
        )}
        {notice && <p className="mt-2 text-xs text-muted" role="status">{notice}</p>}
      </div>
    </div>
  );
}

export function ComplianceStatusBadge({ companyId, branchId, salesOrderId, document: doc, compliance: c }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  if (!c) return null;

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} data-testid="zatca-badge"
        className={`inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[11px] font-bold ${TONES[c.badge] || TONES.Pending}`}>
        {t(`zatcaStatus.badge.${c.badge}`)}
        {c.isLate && <span className="rounded-full bg-rose-600 px-1.5 text-[10px] text-white">{t("zatcaStatus.late")}</span>}
        {c.isSimulation && <span className="text-[10px] opacity-70">· {t("zatcaStatus.simulation")}</span>}
      </button>
      {open && <ComplianceDialog companyId={companyId} branchId={branchId} salesOrderId={salesOrderId} document={doc} compliance={c} onClose={() => setOpen(false)} />}
    </>
  );
}
