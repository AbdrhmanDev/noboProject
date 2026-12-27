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
// Owner decision 2026-12-27: the reason is one of the company's void reasons (a note when the reason needs one) -- the same list as "إلغاء بعد
// ما المطبخ بدأ" -- and it decides for every refunded item whether it goes back to stock or is waste. No free-text reason.

function newKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? `line-refund-${crypto.randomUUID()}` : `line-refund-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function LineRefundDialog({
  companyId, branchId, salesOrderId, preferredPaymentId, posShiftId, posTerminalId, canRefundDirectly, reasons, reasonsLoading, onClose, onNoInvoice, onDone,
}) {
  const { t } = useI18n();
  const [quantities, setQuantities] = useState({});
  const [reasonId, setReasonId] = useState("");
  const [note, setNote] = useState("");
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
  const reason = useMemo(() => reasons?.find((item) => item.id === reasonId) || null, [reasons, reasonId]);
  const noteMissing = Boolean(reason?.noteRequired) && !note.trim();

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
    if (!reason) return setError(t("pos.openCheck.errors.reasonInvalid"));
    if (noteMissing) return setError(t("pos.openCheck.errors.noteRequired"));
    if (!preview.data) return;
    if (preview.data.requiresOpenShift && !posShiftId) return setError(t("pos.lineRefund.error.PosShift.RequiredForCashRefund"));
    setIsSubmitting(true);
    setError("");
    try {
      const outcome = await refundOrderLines(companyId, branchId, salesOrderId, idempotencyKey, {
        lines: selected,
        preferredPaymentId: preferredPaymentId || null,
        posShiftId: posShiftId || null,
        voidReasonId: reason.id,
        note: note.trim() || null,
        posTerminalId: posTerminalId || null,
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

            <div>
              <div className="mb-1 text-xs text-slate-400">{t("pos.lineRefund.reason")}</div>
              {reasonsLoading ? (
                <p className="text-xs text-slate-500">…</p>
              ) : !reasons?.length ? (
                <p className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">{t("pos.openCheck.noReasons")}</p>
              ) : (
                <div className="grid grid-cols-2 gap-2" data-testid="refund-reasons">
                  {reasons.map((item) => (
                    <button key={item.id} type="button" onClick={() => { setReasonId(item.id); setError(""); }} aria-pressed={reasonId === item.id}
                      className={`rounded-xl border px-3 py-2 text-start text-xs transition ${reasonId === item.id ? "border-rose-400/60 bg-rose-500/15 font-bold text-slate-100" : "border-white/10 text-slate-300"}`}>
                      <div>{item.name}</div>
                      <div className="text-[11px] text-slate-500">{item.returnsToInventory ? t("pos.openCheck.backToStock") : t("pos.openCheck.waste")}</div>
                    </button>
                  ))}
                </div>
              )}
              <p className="mt-1 text-[11px] text-slate-500">{t("pos.lineRefund.reasonDecidesStock")}</p>
            </div>

            <label className="block">
              <span className="mb-1 block text-xs text-slate-400">{t("pos.openCheck.voidNote")}{reason?.noteRequired ? " *" : ""}</span>
              <input value={note} maxLength={500} onChange={(event) => { setNote(event.target.value); setError(""); }}
                className="h-10 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-xs outline-none" />
            </label>

            {!canRefundDirectly && <p className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">{t("pos.refundApproval.directPermissionHint")}</p>}
            {error && <p className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-100">{error}</p>}

            <button type="button" onClick={submit} disabled={isSubmitting || selected.length === 0 || !preview.data || !reason || noteMissing}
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
