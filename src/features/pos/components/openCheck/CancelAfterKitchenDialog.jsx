import { useEffect, useMemo, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { PosModal } from "../PosModal";
import { useI18n } from "../../../../i18n/I18nContext";
import { formatQuantity } from "../../utils/posFormatters";
import { cancelSelectionPayload } from "../../utils/openCheck";

const lineName = (line) => (line.variantName && line.variantName !== line.productName ? `${line.productName} (${line.variantName})` : line.productName);

// Bug 5 (owner decisions 2026-12-25 / 2026-12-27): "إلغاء بعد ما المطبخ بدأ", replacing the old prepared void. Every item is ticked (the
// cashier unticks what stays), a reason from the company's list (it decides the stock for every item), a note when the reason needs one, a
// manager's PIN on this device, and -- before confirming -- what goes back to the guest and how (asked from the server for the selection).
export function CancelAfterKitchenDialog({
  lines,
  reasons,
  approvers,
  isLoading,
  preview,
  previewError,
  isPreviewing,
  hasOpenShift,
  formatAmount,
  isSubmitting,
  error,
  onSelectionChange,
  onSubmit,
  onClose,
}) {
  const { t } = useI18n();
  const [picks, setPicks] = useState(() =>
    Object.fromEntries(lines.map((line) => [line.salesOrderLineId, { checked: true, quantity: Number(line.quantity) }])),
  );
  const [reasonId, setReasonId] = useState("");
  const [note, setNote] = useState("");
  const [pickedManagerId, setManagerId] = useState("");
  const [pin, setPin] = useState("");
  // One manager on the list (it may load after the dialog opens): they are the default.
  const managerId = pickedManagerId || (approvers?.length === 1 ? approvers[0].membershipId : "");

  const selection = useMemo(() => cancelSelectionPayload(lines, picks), [lines, picks]);
  const selectionKey = JSON.stringify(selection);
  useEffect(() => {
    onSelectionChange?.(selection);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the key is the selection's value
  }, [selectionKey]);

  const nothingPicked = Array.isArray(selection) && selection.length === 0;
  const reason = useMemo(() => reasons?.find((item) => item.id === reasonId) || null, [reasons, reasonId]);
  const noteMissing = Boolean(reason?.noteRequired) && !note.trim();
  const shiftMissing = Boolean(preview?.requiresOpenShift) && !hasOpenShift;
  const canSubmit =
    !nothingPicked && preview && !isPreviewing && !previewError && !shiftMissing && reason && !noteMissing && managerId && pin.trim().length > 0 && !isSubmitting;

  const setPick = (lineId, change) => setPicks((current) => ({ ...current, [lineId]: { ...current[lineId], ...change } }));

  const submit = (event) => {
    event.preventDefault();
    if (!canSubmit) return;
    onSubmit({ lines: selection, voidReasonId: reasonId, note: note.trim() || null, managerMembershipId: managerId, managerPin: pin.trim() });
  };

  return (
    <PosModal title={t("pos.cak.title")} subtitle={t("pos.cak.subtitle")} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 overflow-y-auto">
        <div>
          <div className="mb-1 text-sm font-bold">{t("pos.cak.items")}</div>
          <ul className="space-y-1.5">
            {lines.map((line) => {
              const pick = picks[line.salesOrderLineId];
              const max = Number(line.quantity);
              const byWeight = line.sellingMode === "ByWeight";
              return (
                <li key={line.salesOrderLineId} className="flex items-center gap-2 rounded-lg border border-pos-border px-2 py-1.5">
                  <label className="flex min-w-0 flex-1 items-center gap-2">
                    <input
                      type="checkbox"
                      checked={pick.checked}
                      onChange={(event) => setPick(line.salesOrderLineId, { checked: event.target.checked })}
                      className="h-5 w-5"
                    />
                    <span className="truncate text-sm">{lineName(line)}</span>
                  </label>
                  {byWeight || max <= 1 ? (
                    <span className="pos-num text-sm text-pos-muted">{formatQuantity(max)}</span>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={!pick.checked || pick.quantity <= 1}
                        onClick={() => setPick(line.salesOrderLineId, { quantity: Math.max(1, pick.quantity - 1) })}
                        className="grid h-9 w-9 place-items-center rounded-lg border border-pos-border disabled:opacity-40"
                        aria-label={`- ${lineName(line)}`}
                      >
                        <Minus size={14} />
                      </button>
                      <span className="pos-num min-w-10 text-center font-bold">
                        {formatQuantity(pick.quantity)}/{formatQuantity(max)}
                      </span>
                      <button
                        type="button"
                        disabled={!pick.checked || pick.quantity >= max}
                        onClick={() => setPick(line.salesOrderLineId, { quantity: Math.min(max, pick.quantity + 1) })}
                        className="grid h-9 w-9 place-items-center rounded-lg border border-pos-border disabled:opacity-40"
                        aria-label={`+ ${lineName(line)}`}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {nothingPicked && <div className="mt-1 text-xs text-pos-muted">{t("pos.cak.pickSomething")}</div>}
        </div>

        <div>
          <div className="mb-1 text-sm font-bold">{t("pos.openCheck.voidReason")}</div>
          {isLoading ? (
            <div className="text-sm text-pos-muted">…</div>
          ) : !reasons?.length ? (
            <div className="rounded-pos border border-pos-warning bg-pos-warning-tint px-3 py-2 text-sm text-pos-warning-text">{t("pos.openCheck.noReasons")}</div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {reasons.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setReasonId(item.id)}
                  aria-pressed={reasonId === item.id}
                  className={`rounded-lg border px-3 py-2 text-start text-sm transition ${reasonId === item.id ? "border-pos-primary bg-pos-primary-tint font-bold" : "border-pos-border"}`}
                >
                  <div>{item.name}</div>
                  <div className="text-xs text-pos-muted">{item.returnsToInventory ? t("pos.openCheck.backToStock") : t("pos.openCheck.waste")}</div>
                </button>
              ))}
            </div>
          )}
        </div>

        <label className="block">
          <span className="mb-1 block text-sm font-bold">
            {t("pos.openCheck.voidNote")}
            {reason?.noteRequired ? " *" : ""}
          </span>
          <input value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} className="h-11 w-full rounded-lg border border-pos-border bg-pos-bg px-3" />
        </label>

        <div className="rounded-xl border border-pos-border bg-pos-bg p-3 text-sm" data-testid="cak-summary">
          <div className="mb-1 font-bold">{t("pos.cak.summary")}</div>
          {nothingPicked ? (
            <div className="text-pos-muted">—</div>
          ) : isPreviewing || (!preview && !previewError) ? (
            <div className="text-pos-muted">…</div>
          ) : previewError ? (
            <div className="text-pos-danger-text">{previewError}</div>
          ) : (
            <div className="space-y-1">
              {preview.refundAmount > 0 ? (
                <>
                  <div className="flex justify-between font-bold">
                    <span>{t("pos.cak.refundTotal")}</span>
                    <span className="pos-num" dir="ltr">{formatAmount(preview.refundAmount)}</span>
                  </div>
                  {preview.refunds.map((refund) => (
                    <div key={refund.salesOrderPaymentId} className="flex justify-between text-pos-muted">
                      <span>{refund.methodName}</span>
                      <span className="pos-num" dir="ltr">{formatAmount(refund.amount)}</span>
                    </div>
                  ))}
                </>
              ) : (
                <div className="text-pos-muted">{t("pos.cak.noRefund")}</div>
              )}
              {preview.invoiced && <div>{t("pos.cak.creditNote")}</div>}
              {preview.orderCancelled && <div className="font-bold">{t("pos.cak.orderCancelled")}</div>}
              {preview.orderClosed && <div className="font-bold">{t("pos.cak.orderClosed")}</div>}
              {preview.managerNeedsRefundRight && <div className="text-xs text-pos-muted">{t("pos.cak.managerRefundRight")}</div>}
              {shiftMissing && (
                <div className="rounded-pos border border-pos-warning bg-pos-warning-tint px-3 py-2 text-pos-warning-text">{t("pos.cak.shiftNeeded")}</div>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1 block text-sm font-bold">{t("pos.openCheck.manager")}</span>
            <select value={managerId} onChange={(event) => setManagerId(event.target.value)} className="h-11 w-full rounded-lg border border-pos-border bg-pos-bg px-2">
              <option value="">—</option>
              {(approvers || []).map((approver) => (
                <option key={approver.membershipId} value={approver.membershipId}>
                  {approver.displayName}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-bold">{t("pos.openCheck.managerPin")}</span>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              value={pin}
              onChange={(event) => setPin(event.target.value)}
              className="h-11 w-full rounded-lg border border-pos-border bg-pos-bg px-3 pos-num"
            />
          </label>
        </div>

        {error && <div className="rounded-pos border border-pos-danger bg-pos-danger-tint px-3 py-2 text-sm text-pos-danger-text">{error}</div>}

        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="h-12 flex-1 rounded-xl border border-pos-border font-bold">
            {t("common.cancel")}
          </button>
          <button type="submit" disabled={!canSubmit} className="h-12 flex-1 rounded-xl bg-pos-danger-strong font-bold text-white disabled:opacity-50">
            {isSubmitting ? "…" : t("pos.cak.confirm")}
          </button>
        </div>
      </form>
    </PosModal>
  );
}
