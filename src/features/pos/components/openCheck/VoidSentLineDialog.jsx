import { useMemo, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { PosModal } from "../PosModal";
import { useI18n } from "../../../../i18n/I18nContext";
import { formatQuantity } from "../../utils/posFormatters";

// Open check: void (part of) an item already sent to the kitchen. A reason from the company's list (it decides the stock: back to
// inventory or waste), a note when the reason needs one, and a manager who enters their PIN on this device.
export function VoidSentLineDialog({ line, reasons, approvers, isLoading, isSubmitting, error, onSubmit, onClose }) {
  const { t } = useI18n();
  const max = Number(line.quantity);
  const step = line.sellingMode === "ByWeight" ? 0.001 : 1;
  const [quantity, setQuantity] = useState(line.sellingMode === "ByWeight" ? max : Math.min(1, max));
  const [reasonId, setReasonId] = useState("");
  const [note, setNote] = useState("");
  const [managerId, setManagerId] = useState(approvers?.length === 1 ? approvers[0].membershipId : "");
  const [pin, setPin] = useState("");

  const reason = useMemo(() => reasons?.find((item) => item.id === reasonId) || null, [reasons, reasonId]);
  const noteMissing = Boolean(reason?.noteRequired) && !note.trim();
  const canSubmit = quantity > 0 && quantity <= max && reason && !noteMissing && managerId && pin.trim().length > 0 && !isSubmitting;
  const name = line.variantName && line.variantName !== line.productName ? `${line.productName} (${line.variantName})` : line.productName;

  const submit = (event) => {
    event.preventDefault();
    if (!canSubmit) return;
    onSubmit({ quantity, voidReasonId: reasonId, note: note.trim() || null, managerMembershipId: managerId, managerPin: pin.trim() });
  };

  return (
    <PosModal title={t("pos.openCheck.voidTitle")} subtitle={name} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 overflow-y-auto">
        <div>
          <div className="mb-1 text-sm font-bold">{t("pos.openCheck.voidQuantity")}</div>
          {line.sellingMode === "ByWeight" ? (
            <input
              type="number"
              min={step}
              max={max}
              step={step}
              value={quantity}
              onChange={(event) => setQuantity(Math.max(0, Math.min(max, Number(event.target.value) || 0)))}
              className="h-11 w-full rounded-lg border border-pos-border bg-pos-bg px-3 pos-num"
            />
          ) : (
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} className="grid h-11 w-11 place-items-center rounded-lg border border-pos-border" aria-label="-">
                <Minus size={16} />
              </button>
              <span className="pos-num min-w-12 text-center text-xl font-black">{formatQuantity(quantity)}</span>
              <button type="button" onClick={() => setQuantity((q) => Math.min(max, q + 1))} className="grid h-11 w-11 place-items-center rounded-lg border border-pos-border" aria-label="+">
                <Plus size={16} />
              </button>
              <span className="text-sm text-pos-muted">{t("pos.openCheck.ofSent", { quantity: formatQuantity(max) })}</span>
            </div>
          )}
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
          <input
            value={note}
            maxLength={500}
            onChange={(event) => setNote(event.target.value)}
            className="h-11 w-full rounded-lg border border-pos-border bg-pos-bg px-3"
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1 block text-sm font-bold">{t("pos.openCheck.manager")}</span>
            <select
              value={managerId}
              onChange={(event) => setManagerId(event.target.value)}
              className="h-11 w-full rounded-lg border border-pos-border bg-pos-bg px-2"
            >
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
            {isSubmitting ? "…" : t("pos.openCheck.voidConfirm")}
          </button>
        </div>
      </form>
    </PosModal>
  );
}
