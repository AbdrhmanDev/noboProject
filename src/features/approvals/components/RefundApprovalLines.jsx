import { useI18n } from "../../../i18n/I18nContext";

// Phase 2c: the items and quantities a refund approval returns -- what the manager approves (older payment-amount requests have none).
export function RefundApprovalLines({ lines, tone = "app" }) {
  const { t } = useI18n();
  if (!lines || lines.length === 0) return null;
  const box = tone === "pos"
    ? "rounded-xl border border-white/10 bg-white/[0.025] p-3 text-[11px] text-slate-300"
    : "rounded-xl border border-line bg-raised p-3 text-sm text-ink";
  const label = tone === "pos" ? "mb-1 text-slate-500" : "mb-1 text-xs font-semibold text-subtle";
  return (
    <div className={box} data-testid="refund-approval-lines">
      <div className={label}>{t("approvals.detail.returnedItems")}</div>
      <ul className="space-y-0.5">
        {lines.map((line) => (
          <li key={line.originalInvoiceLineId} className="flex justify-between gap-3">
            <span className="truncate">
              {line.productName}
              {line.variantName && line.variantName !== line.productName ? ` · ${line.variantName}` : ""}
            </span>
            <span className="font-bold">× {line.quantity}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
