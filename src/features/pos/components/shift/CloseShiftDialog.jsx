import { Printer } from "lucide-react";
import { useI18n } from "../../../../i18n/I18nContext";
import { formatMoney } from "../../../../shared/utils/formatters";
import { useBranch } from "../../../branches/context/BranchContext";
import { useMyBranches } from "../../../branches/hooks/useBranches";
import { useCompany } from "../../../companies/context/CompanyContext";
import { printCloseShiftReport } from "../../utils/printCloseShiftReport";
import { shiftOpenDuration, shiftOpenedAt } from "../../utils/shiftTime";
import { PosModal } from "../PosModal";
import { OpenChecksWarning } from "./OpenChecksWarning";

// Close shift: the drawer math on one side, laid out like a receipt (opening float + cash sales
// - cash refunds + cash in - cash out = expected), and the counted-cash entry on the other with
// the result (balanced / short / over) shown as the cashier types. All numbers come from the open
// shift the server returns; nothing here is computed for the close itself.
export function CloseShiftDialog({
  onClose,
  shift,
  expectedCashAmount,
  currencyCode,
  minorUnitDigits,
  variancePreview,
  countedCashInput,
  setCountedCashInput,
  countedCash,
  closingNoteInput,
  setClosingNoteInput,
  hasOpenShift,
  hasPermission,
  lastClosedShift,
  onConfirm,
  canConfirm,
  isClosing,
  cashierName,
}) {
  const { t, lang } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const { data: branches = [] } = useMyBranches(currentCompanyId);
  const branchName = branches.find((branch) => branch.branchId === currentBranchId)?.name;
  const amount = (value) => (Number(value) || 0).toFixed(minorUnitDigits);
  const money = (value) => formatMoney(Number(value) || 0, currencyCode, minorUnitDigits);
  const hasCount = countedCashInput.trim() !== "" && countedCash.amount !== null;
  let result = null;
  if (hasCount) {
    if (Math.abs(variancePreview) < 1e-9) {
      result = { tone: "bg-success-soft text-success", label: t("pos.closeShift.balanced"), value: money(0) };
    } else if (variancePreview < 0) {
      result = { tone: "bg-danger-soft text-danger", label: t("pos.closeShift.short"), value: money(-variancePreview) };
    } else {
      result = { tone: "bg-warning-soft text-warning", label: t("pos.closeShift.over"), value: money(variancePreview) };
    }
  }

  const lines = [
    { sign: "", label: t("pos.closeShift.openingFloat"), value: shift?.openingFloatAmount },
    { sign: "+", label: t("pos.closeShift.cashSales"), value: shift?.cashPaymentsAmount },
    { sign: "−", label: t("pos.closeShift.cashRefunds"), value: shift?.cashRefundsAmount },
    { sign: "+", label: t("pos.closeShift.cashIn"), value: shift?.cashInAmount },
    { sign: "−", label: t("pos.closeShift.cashOut"), value: shift?.cashOutAmount },
  ];

  const subtitle = shift?.openedAtUtc ? (
    <>
      <bdi className="font-bold text-pos-text">{shift.terminalName || shift.terminalCode}</bdi>
      {" · "}
      {t("pos.closeShift.openFor", {
        duration: shiftOpenDuration(shift.openedAtUtc, lang),
        time: shiftOpenedAt(shift.openedAtUtc, lang),
      })}
    </>
  ) : null;

  // Prints what the dialog shows right now; it never closes the shift. Before the cashier types a
  // count, the counted and difference lines print as "—".
  const handlePrint = () => {
    const dateTime = (value) => {
      const date = new Date(value);
      return Number.isNaN(date.getTime())
        ? "—"
        : new Intl.DateTimeFormat(`${lang}-u-ca-gregory-nu-latn`, { dateStyle: "short", timeStyle: "short" }).format(date);
    };
    printCloseShiftReport({
      dir: lang === "ar" ? "rtl" : "ltr",
      title: t("pos.closeShift.reportTitle"),
      heading: branchName,
      meta: [
        [t("pos.closeShift.device"), shift?.terminalName || shift?.terminalCode || "—"],
        [t("pos.closeShift.cashier"), cashierName || "—"],
        [t("pos.closeShift.openedAt"), dateTime(shift?.openedAtUtc)],
        [t("pos.closeShift.printedAt"), dateTime],
      ],
      ledgerTitle: t("pos.closeShift.expectedTitle"),
      ledger: lines.map((line) => [`${line.sign ? `${line.sign} ` : ""}${line.label}`, amount(line.value)]),
      expected: [t("pos.closeShift.expected"), money(expectedCashAmount)],
      counted: [t("pos.closeShift.counted"), hasCount ? money(countedCash.amount) : "—"],
      result: result ? [result.label, result.value] : [t("pos.closeShift.variance"), "—"],
      methods: {
        title: t("pos.closeShift.methods"),
        head: [t("pos.closeShift.method"), t("pos.closeShift.paid"), t("pos.closeShift.refunded"), t("pos.closeShift.net")],
        rows: (shift?.paymentMethods || []).map((method) => [
          method.name,
          amount(method.grossPaidAmount),
          amount(method.refundedAmount),
          amount(method.netPaidAmount),
        ]),
      },
      note: [t("pos.closeShift.noteTitle"), closingNoteInput.trim()],
      signatures: [t("pos.closeShift.signCashier"), t("pos.closeShift.signManager")],
    });
  };

  const blockers = [
    !hasOpenShift && t("pos.closeShift.noShift"),
    !hasPermission && t("pos.closeShift.noPermission"),
  ].filter(Boolean);

  return (
    <PosModal title={t("pos.closeShift.title")} subtitle={subtitle} onClose={onClose} size="lg">
      <div className="grid gap-5 sm:grid-cols-2">
        <section>
          <h3 className="mb-2 text-sm font-extrabold text-pos-muted">{t("pos.closeShift.expectedTitle")}</h3>
          <div className="rounded-[14px] border border-pos-border px-3.5 py-1.5">
            {lines.map((line) => (
              <div
                key={line.label}
                className="flex items-center justify-between border-b border-dashed border-pos-border py-2 text-[15px] last:border-b-0"
              >
                <span className="text-pos-text">
                  <span className="inline-block w-[18px] font-black text-pos-muted" aria-hidden="true">
                    {line.sign}
                  </span>
                  {line.label}
                </span>
                <bdi className="pos-num font-extrabold text-pos-text">{amount(line.value)}</bdi>
              </div>
            ))}
            <div className="mt-0.5 flex items-center justify-between border-t-2 border-pos-text pb-1.5 pt-2.5">
              <span className="text-[15px] font-black text-pos-text">{t("pos.closeShift.expected")}</span>
              <bdi className="pos-num text-xl font-black text-pos-text">{money(expectedCashAmount)}</bdi>
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-2.5">
          <label htmlFor="pos-counted-cash" className="text-sm font-extrabold text-pos-muted">
            {t("pos.closeShift.countedTitle")}
          </label>
          <div
            dir="ltr"
            className="flex h-16 items-center gap-2 rounded-[14px] border-2 border-pos-border px-4 transition focus-within:border-pos-primary focus-within:ring-4 focus-within:ring-pos-primary/15"
          >
            <input
              id="pos-counted-cash"
              type="text"
              inputMode="decimal"
              autoFocus
              value={countedCashInput}
              onChange={(event) => setCountedCashInput(event.target.value)}
              placeholder={amount(0)}
              className="min-w-0 flex-1 bg-transparent text-[28px] font-black text-pos-text outline-none placeholder:text-pos-muted/50"
            />
            <span className="text-sm font-bold text-pos-muted">{currencyCode}</span>
          </div>
          {countedCashInput.trim() && countedCash.error ? (
            <p className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-bold text-danger">
              {t("pos.closeShift.invalidAmount")}
            </p>
          ) : result ? (
            <p className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[15px] font-extrabold ${result.tone}`}>
              {result.label}
              <bdi className="pos-num text-base">{result.value}</bdi>
            </p>
          ) : (
            <p className="px-1 text-sm leading-6 text-pos-muted">{t("pos.closeShift.countHint")}</p>
          )}

          <label htmlFor="pos-closing-note" className="mt-1.5 text-sm font-extrabold text-pos-muted">
            {t("pos.closeShift.note")}
          </label>
          <textarea
            id="pos-closing-note"
            value={closingNoteInput}
            onChange={(event) => setClosingNoteInput(event.target.value)}
            maxLength={500}
            placeholder={t("pos.closeShift.notePlaceholder")}
            className="h-16 w-full resize-none rounded-xl border border-pos-border bg-transparent p-3 text-sm text-pos-text outline-none transition placeholder:text-pos-muted focus:border-pos-primary"
          />
        </section>
      </div>

      {blockers.map((message) => (
        <p key={message} className="mt-3 rounded-xl bg-warning-soft px-3.5 py-2.5 text-sm font-bold text-warning">
          {message}
        </p>
      ))}

      {!lastClosedShift && (
        <OpenChecksWarning
          companyId={currentCompanyId}
          branchId={currentBranchId}
          currencyCode={currencyCode}
          minorUnitDigits={minorUnitDigits}
          enabled={hasOpenShift}
        />
      )}

      {lastClosedShift && (
        <div className="mt-3 rounded-xl bg-success-soft px-3.5 py-2.5 text-sm text-success">
          <span className="font-extrabold">{t("pos.closeShift.lastResult")}</span> {t("pos.closeShift.expected")}:{" "}
          <bdi className="pos-num font-bold">{money(lastClosedShift.expectedCashAmountAtClose)}</bdi>
          {" · "}
          {t("pos.closeShift.counted")}: <bdi className="pos-num font-bold">{money(lastClosedShift.countedCashAmount)}</bdi>
          {" · "}
          {t("pos.closeShift.variance")}: <bdi className="pos-num font-bold">{money(lastClosedShift.cashVarianceAmount)}</bdi>
        </div>
      )}

      <div className="mt-4 flex gap-2.5 border-t border-pos-border pt-4">
        <button
          type="button"
          onClick={onClose}
          className="h-[54px] w-24 shrink-0 rounded-xl border border-pos-border text-base font-extrabold text-pos-text transition hover:bg-pos-bg sm:w-32"
        >
          {t("pos.closeShift.back")}
        </button>
        <button
          type="button"
          onClick={handlePrint}
          disabled={!shift}
          className="flex h-[54px] shrink-0 items-center justify-center gap-2 rounded-xl border-[1.5px] border-pos-primary px-4 text-base font-black !text-pos-primary transition hover:bg-pos-primary/5 active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-45 sm:px-5"
        >
          <Printer size={19} strokeWidth={2.2} />
          {t("pos.closeShift.print")}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={!canConfirm}
          // Inline colour: GlobalStyle's light-theme `button` rule would make this text dark.
          style={{ color: "#fff" }}
          className="h-[54px] flex-1 rounded-xl bg-pos-danger-strong text-base font-black transition hover:brightness-110 active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-45"
        >
          {isClosing ? t("pos.closeShift.closing") : t("pos.closeShift.confirm")}
        </button>
      </div>
    </PosModal>
  );
}
