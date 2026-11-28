import { ArrowDownToLine, ArrowUpFromLine, History, LockKeyhole } from "lucide-react";
import { formatMoney } from "../../../../shared/utils/formatters";
import {
  formatPaymentDate,
  getCashMovementLabel,
  getCashMovementTone,
  isManualCashMovement,
} from "../../utils/posFormatters";
import { PosModal } from "../PosModal";
import { CloseShiftDialog } from "./CloseShiftDialog";
import { Metric } from "../PosPrimitives";

export function ShiftDialogs({
  modal,
  setModal,
  // Cash movement
  cashMovementDraft,
  setCashMovementDraft,
  expectedCashAmount,
  shiftCurrencyCode,
  shiftMinorUnitDigits,
  openShiftId,
  cashDrawerPermissionQuery,
  cashMovementAmount,
  canSubmitCashMovement,
  submitCashMovement,
  recentCashMovements,
  // Open shift
  // Close shift
  openShiftQuery,
    variancePreview,
  countedCashInput,
  setCountedCashInput,
  countedCash,
  closingNoteInput,
  setClosingNoteInput,
  hasOpenShift,
  closeShiftPermissionQuery,
  lastClosedShift,
  closeCurrentShift,
  canCloseShift,
  closeShiftMutation,
  cashierName,
}) {
  return (
    <>
      {modal === "cashMovement" && (
        <PosModal title="Cash Drawer Movement" onClose={() => setModal(null)}>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCashMovementDraft((draft) => ({ ...draft, type: "CashIn" }))}
                className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-bold ${cashMovementDraft.type === "CashIn" ? "border-emerald-400 bg-emerald-500/15 text-emerald-100" : "border-white/10 bg-white/[0.025] text-slate-300"}`}
              >
                <ArrowDownToLine size={15} />
                Cash In
              </button>
              <button
                type="button"
                onClick={() => setCashMovementDraft((draft) => ({ ...draft, type: "CashOut" }))}
                className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-bold ${cashMovementDraft.type === "CashOut" ? "border-rose-400 bg-rose-500/15 text-rose-100" : "border-white/10 bg-white/[0.025] text-slate-300"}`}
              >
                <ArrowUpFromLine size={15} />
                Cash Out
              </button>
            </div>

            <Metric
              label="Expected cash"
              value={formatMoney(expectedCashAmount, shiftCurrencyCode, shiftMinorUnitDigits)}
              detail="Server-owned drawer balance"
              tone="green"
            />

            {!openShiftId && (
              <div className="rounded-xl border border-amber-400/20 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
                Open POS shift is required.
              </div>
            )}
            {!cashDrawerPermissionQuery.hasPermission && (
              <div className="rounded-xl border border-amber-400/20 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
                Pos.AdjustCashDrawer permission is required.
              </div>
            )}

            <label className="block text-xs text-slate-400">Amount</label>
            <input
              type="text"
              inputMode="decimal"
              value={cashMovementDraft.amount}
              onChange={(event) => setCashMovementDraft((draft) => ({ ...draft, amount: event.target.value }))}
              className="h-11 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-sm outline-none"
              placeholder={formatMoney(0, shiftCurrencyCode, shiftMinorUnitDigits)}
            />
            {cashMovementDraft.amount && cashMovementAmount.error && (
              <p className="text-[10px] text-amber-200">{cashMovementAmount.error}</p>
            )}

            <label className="block text-xs text-slate-400">Reason</label>
            <textarea
              value={cashMovementDraft.reason}
              onChange={(event) => setCashMovementDraft((draft) => ({ ...draft, reason: event.target.value }))}
              className="h-20 w-full rounded-xl border border-white/10 bg-black/20 p-3 text-xs outline-none"
            />

            <button
              type="button"
              disabled={!canSubmitCashMovement}
              onClick={submitCashMovement}
              className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50 ${cashMovementDraft.type === "CashIn" ? "bg-emerald-600" : "bg-rose-600"}`}
            >
              {cashMovementDraft.type === "CashIn" ? <ArrowDownToLine size={15} /> : <ArrowUpFromLine size={15} />}
              Record {getCashMovementLabel(cashMovementDraft.type)}
            </button>

            <div className="border-t border-white/10 pt-3">
              <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase text-slate-500">
                <History size={13} />
                Current shift drawer activity
              </div>
              <div className="max-h-48 space-y-2 overflow-y-auto pe-1 scrollbar-none">
                {recentCashMovements.length === 0 && (
                  <div className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-slate-500">
                    No cash movement yet.
                  </div>
                )}
                {recentCashMovements.map((movement) => {
                  const manual = isManualCashMovement(movement.type);

                  return (
                    <div key={movement.id} className="rounded-xl border border-white/10 bg-white/[0.025] p-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs font-bold text-slate-100">
                            <span>{getCashMovementLabel(movement.type)}</span>
                            <span className="rounded-full bg-white/5 px-1.5 py-0.5 text-[9px] text-slate-400">
                              {manual ? "Manual" : "Automatic"}
                            </span>
                          </div>
                          <div className="mt-1 truncate text-[10px] text-slate-500">
                            {movement.reason || "Server generated"} - {formatPaymentDate(movement.createdAtUtc)}
                          </div>
                        </div>
                        <div className={`shrink-0 text-xs font-black ${getCashMovementTone(movement.type)}`}>
                          {formatMoney(movement.amountDelta, shiftCurrencyCode, shiftMinorUnitDigits)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </PosModal>
      )}

      {modal === "openShift" && (
        <PosModal title="Open POS shift" onClose={() => setModal(null)}>
          <div className="rounded-xl border border-amber-400/20 bg-amber-500/10 p-3 text-xs leading-5 text-amber-50">
            <LockKeyhole size={17} className="mb-2 text-amber-300" />
            Open shift setup is handled by the POS operational gate before the workspace renders.
          </div>
          <button
            type="button"
            onClick={() => setModal(null)}
            className="mt-4 w-full rounded-xl bg-slate-700 py-2.5 text-xs font-bold text-white"
          >
            Close
          </button>
        </PosModal>
      )}

      {modal === "closeShift" && (
        <CloseShiftDialog
          onClose={() => setModal(null)}
          shift={openShiftQuery.data}
          expectedCashAmount={expectedCashAmount}
          currencyCode={shiftCurrencyCode}
          minorUnitDigits={shiftMinorUnitDigits}
          variancePreview={variancePreview}
          countedCashInput={countedCashInput}
          setCountedCashInput={setCountedCashInput}
          countedCash={countedCash}
          closingNoteInput={closingNoteInput}
          setClosingNoteInput={setClosingNoteInput}
          hasOpenShift={hasOpenShift}
          hasPermission={closeShiftPermissionQuery.hasPermission}
          lastClosedShift={lastClosedShift}
          onConfirm={closeCurrentShift}
          canConfirm={canCloseShift}
          isClosing={closeShiftMutation.isPending}
          cashierName={cashierName}
        />
      )}
    </>
  );
}
