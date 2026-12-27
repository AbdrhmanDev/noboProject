import { useEffect, useRef, useState } from "react";
import { Monitor, Printer } from "lucide-react";
import { useI18n } from "../../../../i18n/I18nContext";
import { RenderedDocumentPreview } from "../../../invoice-templates/components/RenderedDocumentPreview";
import { usePosZReport, usePrintPosZReport } from "../../hooks/usePosTerminals";
import { printRenderedDocument80mm } from "../../utils/printRenderedDocument80mm";
import { PosModal } from "../PosModal";

// Why the browser printed it instead of the receipt printer.
const FALLBACK_KEYS = {
  "PrintJob.EdgeAgentUpdateRequired": "pos.zReport.fallback.updateAgent",
  "PrintJob.EdgeAgentOffline": "pos.zReport.fallback.offline",
  "PrintJob.NoPrinterAvailable": "pos.zReport.fallback.noPrinter",
  "PrintJob.DeviceNotConfigured": "pos.zReport.fallback.noPrinter",
  "PrintJob.PrinterSelectionRequired": "pos.zReport.fallback.noPrinter",
};

/**
 * The shift report (owner decisions 2026-12-27): "تقرير X (مؤقت)" while the shift is open, "تقرير Z رقم N" once it is closed (also a
 * reprint from the shifts history). The server builds one document; this dialog shows it, sends it to the receipt printer through the
 * Edge Agent, and prints the very same document from the browser at 80 mm when the agent is offline, too old or there is no printer.
 * autoPrint: print once as soon as the report is loaded (right after closing a shift).
 */
export function ShiftReportDialog({ posShiftId, companyId, branchId, onClose, autoPrint = false }) {
  const { t, lang } = useI18n();
  const language = lang === "ar" ? "ar" : "en";
  const reportQuery = usePosZReport(companyId, branchId, posShiftId, language);
  const printMutation = usePrintPosZReport(companyId, branchId, posShiftId);
  const [status, setStatus] = useState(null);
  const autoPrinted = useRef(false);

  const report = reportQuery.data;
  const title = report?.zReportNumber
    ? t("pos.zReport.titleZ", { number: String(report.zReportNumber).padStart(6, "0") })
    : t("pos.zReport.titleX");

  const printInBrowser = (reasonKey) => {
    if (!report) return;
    printRenderedDocument80mm(report.document, title);
    setStatus(reasonKey ? { tone: "warning", text: t(reasonKey) } : null);
  };

  const print = async () => {
    if (!report) return;
    setStatus(null);
    try {
      await printMutation.mutateAsync({ language });
      setStatus({ tone: "success", text: t("pos.zReport.sent") });
    } catch (error) {
      printInBrowser(FALLBACK_KEYS[error?.code] ?? "pos.zReport.fallback.generic");
    }
  };

  useEffect(() => {
    if (!autoPrint || !report || autoPrinted.current) return;
    autoPrinted.current = true;
    print();
    // print() only depends on the loaded report; running it once per dialog is the point.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPrint, report]);

  return (
    <PosModal title={reportQuery.isLoading ? t("pos.zReport.loading") : title} onClose={onClose} size="lg">
      <div className="space-y-3">
        {reportQuery.isLoading && <p className="py-8 text-center text-sm text-pos-muted">{t("pos.zReport.loading")}</p>}
        {reportQuery.isError && (
          <p className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-bold text-danger">{t("pos.zReport.loadError")}</p>
        )}
        {report && (
          <div className="max-h-[60vh] overflow-y-auto rounded-xl bg-pos-bg p-3" data-testid="z-report-paper">
            <RenderedDocumentPreview document={report.document} />
          </div>
        )}

        {status && (
          <p
            data-testid="z-print-status"
            className={`rounded-xl px-3.5 py-2.5 text-sm font-bold ${status.tone === "success" ? "bg-success-soft text-success" : "bg-warning-soft text-warning"}`}
          >
            {status.text}
          </p>
        )}

        <div className="flex gap-2.5 border-t border-pos-border pt-3">
          <button
            type="button"
            onClick={onClose}
            className="h-12 w-24 shrink-0 rounded-xl border border-pos-border text-sm font-extrabold text-pos-text transition hover:bg-pos-bg sm:w-32"
          >
            {t("pos.zReport.close")}
          </button>
          <button
            type="button"
            onClick={() => printInBrowser(null)}
            disabled={!report}
            className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl border border-pos-border px-3 text-sm font-bold text-pos-text transition hover:bg-pos-bg disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Monitor size={16} />
            {t("pos.zReport.printBrowser")}
          </button>
          <button
            type="button"
            onClick={print}
            disabled={!report || printMutation.isPending}
            // Inline colour: GlobalStyle's light-theme `button` rule would make this text dark.
            style={{ color: "#fff" }}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-pos-primary text-sm font-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Printer size={17} />
            {printMutation.isPending ? t("pos.zReport.printing") : t("pos.zReport.print")}
          </button>
        </div>
      </div>
    </PosModal>
  );
}
