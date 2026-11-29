import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { PosModal } from "../PosModal";
import { formatMoney } from "../../../../shared/utils/formatters";
import { useI18n } from "../../../../i18n/I18nContext";
import { getRefundableLines, previewLineRefund, refundOrderLines } from "../../../payments/api/paymentsApi";
import { lineRefundErrorText as errorText } from "./lineRefundErrors";

// Phase 2c -- refund by lines. The cashier picks the items and quantities to return (or "refund everything"); the server computes the credit
// note for exactly those lines and the refund equal to it (read-only here, never typed), split across the order's payments when needed.
// A cashier who may not refund gets an approval request that reserves the chosen quantities.

function newKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? `line-refund-${crypto.randomUUID()}` : `line-refund-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function LineRefundDialog({ companyId, branchId, salesOrderId, preferredPaymentId, posShiftId, canRefundDirectly, onClose, onNoInvoice, onDone }) {
  const { t } = useI18n();
  const [quantities, setQuantities] = useState({});
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [idempotencyKey] = useState(newKey);

  const refundable = useQuery({
    queryKey: ["lineRefund", "refundable", companyId, branchId, salesOrderId],
    queryFn: () => getRefundableLines(companyId, branchId, salesOrderId),
    enabled: Boolean(companyId && branchId && salesOrderId),
    retry: false,
  });
  const data = refundable.data;

  useEffect(() => {
    if (data && !data.hasInvoice) onNoInvoice?.();
  }, [data, onNoInvoice]);

  const selected = useMemo(
    () => Object.entries(quantities).filter(([, quantity]) => quantity > 0).map(([originalInvoiceLineId, quantity]) => ({ originalInvoiceLineId, quantity })),
    [quantities],
  );
  const selectionKey = selected.map((line) => `${line.originalInvoiceLineId}:${line.quantity}`).join("|");

  const preview = useQuery({
    queryKey: ["lineRefund", "preview", salesOrderId, selectionKey, preferredPaymentId],
    queryFn: () => previewLineRefund(companyId, branchId, salesOrderId, selected, preferredPaymentId || null),
    enabled: Boolean(data?.hasInvoice) && selected.length > 0,
    retry: false,
  });

  const currency = data?.currencyCode || preview.data?.currencyCode || "SAR";
  const digits = data?.currencyMinorUnitDigits ?? 2;
  const money = (value) => formatMoney(value, currency, digits);
  const lines = data?.lines ?? [];
  const nothingLeft = lines.length > 0 && lines.every((line) => line.remainingQuantity <= 0);

  const setQuantity = (line, value) => {
    const next = Math.max(0, Math.min(line.remainingQuantity, value));
    setQuantities((current) => ({ ...current, [line.originalInvoiceLineId]: next }));
    setError("");
  };
  const selectAll = () => {
    setQuantities(Object.fromEntries(lines.filter((line) => line.remainingQuantity > 0).map((line) => [line.originalInvoiceLineId, line.remainingQuantity])));
    setError("");
  };

  const submit = async () => {
    if (selected.length === 0) return setError(t("pos.lineRefund.chooseItems"));
    if (!reason.trim()) return setError(t("pos.lineRefund.reasonRequired"));
    if (!preview.data) return;
    if (preview.data.requiresOpenShift && !posShiftId) return setError(t("pos.lineRefund.error.PosShift.RequiredForCashRefund"));
    setIsSubmitting(true);
    setError("");
    try {
      const outcome = await refundOrderLines(companyId, branchId, salesOrderId, idempotencyKey, {
        lines: selected,
        preferredPaymentId: preferredPaymentId || null,
        posShiftId: posShiftId || null,
        reason: reason.trim(),
      });
      onDone?.(outcome);
    } catch (failure) {
      setError(errorText(t, failure));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PosModal title={t("pos.lineRefund.title")} subtitle={data?.invoiceNumber || ""} onClose={onClose} size="lg">
      <div className="space-y-3" data-testid="line-refund-dialog">
        {refundable.isLoading && <p className="text-xs text-slate-400">{t("pos.lineRefund.loading")}</p>}
        {refundable.isError && <p className="text-xs text-rose-300">{errorText(t, refundable.error)}</p>}

        {data?.hasInvoice && (
          <>
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">{t("pos.lineRefund.chooseItems")}</span>
              <button type="button" onClick={selectAll} disabled={nothingLeft}
                className="rounded-lg border border-white/15 px-2.5 py-1 text-xs font-bold text-slate-100 disabled:opacity-40">
                {t("pos.lineRefund.refundAll")}
              </button>
            </div>

            <ul className="divide-y divide-white/10 rounded-xl border border-white/10">
              {lines.map((line) => {
                const quantity = quantities[line.originalInvoiceLineId] || 0;
                return (
                  <li key={line.originalInvoiceLineId} className="flex items-center justify-between gap-2 p-2.5">
                    <div className="min-w-0 text-xs">
                      <div className="font-bold text-slate-100">{line.productName}{line.variantName && line.variantName !== line.productName ? ` · ${line.variantName}` : ""}</div>
                      <div className="text-[11px] text-slate-500">
                        {t("pos.lineRefund.lineInfo", { sold: line.quantity, returned: line.creditedQuantity, left: line.remainingQuantity })}
                        {line.reservedQuantity > 0 && <span className="ms-1 text-amber-300">· {t("pos.lineRefund.reserved", { quantity: line.reservedQuantity })}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button type="button" aria-label={t("pos.lineRefund.less")} onClick={() => setQuantity(line, quantity - 1)} disabled={quantity <= 0}
                        className="grid h-8 w-8 place-items-center rounded-lg border border-white/15 disabled:opacity-30"><Minus size={14} /></button>
                      <span className="w-8 text-center text-sm font-bold" data-testid={`qty-${line.originalInvoiceLineId}`}>{quantity}</span>
                      <button type="button" aria-label={t("pos.lineRefund.more")} onClick={() => setQuantity(line, quantity + 1)} disabled={quantity >= line.remainingQuantity}
                        className="grid h-8 w-8 place-items-center rounded-lg border border-white/15 disabled:opacity-30"><Plus size={14} /></button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {selected.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-white/10 bg-white/[0.025] p-3 text-xs">
                {preview.isLoading && <p className="text-slate-400">{t("pos.lineRefund.calculating")}</p>}
                {preview.isError && <p className="text-rose-300">{errorText(t, preview.error)}</p>}
                {preview.data && (
                  <>
                    <div className="flex justify-between text-slate-400"><span>{t("pos.lineRefund.net")}</span><span>{money(preview.data.netAmount)}</span></div>
                    <div className="flex justify-between text-slate-400"><span>{t("pos.lineRefund.vat")}</span><span>{money(preview.data.taxAmount)}</span></div>
                    <div className="flex justify-between border-t border-white/10 pt-1.5 text-sm font-black text-slate-100">
                      <span>{t("pos.lineRefund.refundAmount")}</span><span data-testid="refund-amount">{money(preview.data.refundAmount)}</span>
                    </div>
                    {preview.data.roundingDifference !== 0 && (
                      <p className="text-amber-300">{t("pos.refund.roundingDifference", { amount: money(Math.abs(preview.data.roundingDifference)) })}</p>
                    )}
                    {preview.data.allocations.length > 1 && (
                      <ul className="pt-1 text-slate-400">
                        {preview.data.allocations.map((allocation) => (
                          <li key={allocation.salesOrderPaymentId} className="flex justify-between"><span>{allocation.methodName}</span><span>{money(allocation.amount)}</span></li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </div>
            )}

            <label className="block text-xs text-slate-400">{t("pos.lineRefund.reason")}</label>
            <textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500}
              className="h-16 w-full rounded-xl border border-white/10 bg-black/20 p-3 text-xs outline-none" />

            {!canRefundDirectly && <p className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">{t("pos.refundApproval.directPermissionHint")}</p>}
            {error && <p className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-100">{error}</p>}

            <button type="button" onClick={submit} disabled={isSubmitting || selected.length === 0 || !preview.data}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 py-2.5 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50">
              <RotateCcw size={15} />
              {preview.data ? t("pos.lineRefund.confirm", { amount: money(preview.data.refundAmount) }) : t("pos.lineRefund.confirmEmpty")}
            </button>
          </>
        )}
      </div>
    </PosModal>
  );
}
