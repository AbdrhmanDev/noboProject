import { useState } from "react";
import { toast } from "sonner";
import { Printer, RotateCcw } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { useHasPermission } from "../../companies/hooks/useCompanies";
import { useDevices } from "../../devices/hooks/useDevices";
import { PrintJobErrorMessage } from "../../devices/components/PrintJobErrorMessage";
import { PrintJobStatusBadge } from "../../devices/components/PrintJobStatusBadge";
import {
  useCustomerReceiptForSalesOrder,
  useCustomerReceiptPrintJobs,
  usePrintCustomerReceipt,
  useRetryFailedReceiptPrintJob,
} from "../hooks/usePayments";

const POS_PRINT_RECEIPT_PERMISSION = "Pos.PrintReceipt";

/**
 * P9.1 -- surfaces the backend's own printing state for the receipt of a just-completed sale.
 * Never calls the print endpoint automatically: the backend already creates the auto-print
 * PrintJob itself on full settlement (ReceiveSalesOrderPaymentHandler). This panel only shows
 * what already happened and offers an explicit Print/Reprint action for when it didn't (no
 * printer configured, ambiguous branch routing, or the first attempt failed).
 *
 * Routing is branch-scoped, exactly like the backend's PrintTargetResolver: the branch's active
 * ReceiptPrinter devices are read via the existing Devices list endpoint (same filters the
 * resolver itself uses server-side) -- zero/one/several is surfaced as-is, never guessed at.
 */
export function ReceiptPrintPanel({
  companyId,
  branchId,
  salesOrderId,
}: {
  companyId: string | null | undefined;
  branchId: string | null | undefined;
  salesOrderId: string | null | undefined;
}) {
  const { t } = useI18n();
  const [error, setError] = useState("");
  // Phase 2b: the tax invoice is not cleared by ZATCA yet -- only the "order summary, NOT a tax invoice" slip may print meanwhile.
  const [awaitingClearance, setAwaitingClearance] = useState(false);

  const printPermissionQuery = useHasPermission(companyId, POS_PRINT_RECEIPT_PERMISSION);

  // The receipt only exists once the sale is fully settled; a 400/404-shaped "not available" is
  // an expected state here (e.g. an instalment that hasn't finished yet), not an error to surface.
  const receiptQuery = useCustomerReceiptForSalesOrder(companyId, branchId, salesOrderId);
  const receipt = receiptQuery.data;

  const printersQuery = useDevices(
    companyId,
    branchId,
    { deviceType: "ReceiptPrinter", status: "Active" },
    Boolean(receipt) && printPermissionQuery.hasPermission,
  );
  const printers = printersQuery.data || [];
  const routing = printers.length === 1 ? "ready" : printers.length === 0 ? "unconfigured" : "ambiguous";
  const resolvedDeviceId = routing === "ready" ? printers[0].deviceId : null;

  const jobsQuery = useCustomerReceiptPrintJobs(
    companyId,
    branchId,
    receipt?.customerReceiptId,
    Boolean(receipt) && printPermissionQuery.hasPermission,
  );
  const latestJob = jobsQuery.data?.[0] || null;
  // Receipt copies (owner decision 2026-12-22): every FAILED copy can be printed again as the same job, with its own label (it never
  // printed, so it is not a duplicate); the Reprint button below stays the one-copy "نسخة مكررة".
  const failedJobs = (jobsQuery.data || []).filter((job) => job.status === "Failed");

  const printMutation = usePrintCustomerReceipt(companyId, branchId);
  const retryMutation = useRetryFailedReceiptPrintJob(companyId, branchId);

  const retry = async (printJobId: string) => {
    setError("");
    try {
      await retryMutation.mutateAsync(printJobId);
      toast.success(t("pos.receipt.retryCopy.success"));
      jobsQuery.refetch();
    } catch (retryError) {
      setError((retryError as { message?: string })?.message || t("pos.receipt.print.error.generic"));
    }
  };

  const print = async (pendingClearanceSlip = false) => {
    if (!receipt || !resolvedDeviceId) return;
    setError("");
    try {
      await printMutation.mutateAsync({
        customerReceiptId: receipt.customerReceiptId,
        payload: pendingClearanceSlip ? { deviceId: resolvedDeviceId, pendingClearanceSlip: true } : { deviceId: resolvedDeviceId },
      });
      toast.success(t(pendingClearanceSlip ? "pos.clearance.slipPrinted" : latestJob ? "pos.receipt.reprint.success" : "pos.receipt.print.success"));
      if (!pendingClearanceSlip) setAwaitingClearance(false);
      jobsQuery.refetch();
    } catch (printError) {
      const failure = printError as { code?: string; message?: string };
      // Phase 2a: a ZATCA document is never printed before it is prepared (re-prepare it first). Phase 2b: a tax invoice is printed only once
      // ZATCA cleared it -- meanwhile the order-summary slip is offered.
      if (failure?.code === "Compliance.DocumentNotCleared") {
        setAwaitingClearance(true);
        setError(t("pos.clearance.notClearedYet"));
        return;
      }
      setError(failure?.code === "Compliance.DocumentNotPrepared" ? t("pos.compliance.notPrepared") : failure?.message || t("pos.receipt.print.error.generic"));
    }
  };

  // Not fully paid yet, no permission to know, or the caller has no permission at all -- show
  // nothing rather than a fake/placeholder printing state.
  if (!printPermissionQuery.hasPermission || receiptQuery.isPending || !receipt) return null;

  return (
    <div className="w-full rounded-2xl border border-white/10 bg-white/[0.02] p-3 text-start">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-300">{t("pos.receipt.print.title")}</span>
        {latestJob && <PrintJobStatusBadge status={latestJob.status} transport={latestJob.transport} />}
      </div>

      {failedJobs.map((job) => (
        <div key={job.printJobId} className="mt-2 flex flex-col gap-1.5">
          <PrintJobErrorMessage printJob={job} />
          <button
            type="button"
            disabled={retryMutation.isPending}
            onClick={() => retry(job.printJobId)}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 text-xs font-bold text-amber-100 transition hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw size={14} /> {t("pos.receipt.retryCopy.button", { title: job.documentTitle ?? "" })}
          </button>
        </div>
      ))}

      {!latestJob && routing === "unconfigured" && (
        <p className="mt-1.5 text-[11px] text-slate-500">{t("pos.receipt.print.status.noPrinter")}</p>
      )}
      {routing === "ambiguous" && (
        <p className="mt-1.5 text-[11px] text-amber-300">{t("pos.receipt.print.status.ambiguousPrinter")}</p>
      )}
      {error && <p className="mt-1.5 text-[11px] text-red-300">{error}</p>}

      <button
        type="button"
        disabled={!resolvedDeviceId || printMutation.isPending}
        onClick={() => print(false)}
        className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.035] text-xs font-bold text-slate-100 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {latestJob ? <RotateCcw size={14} /> : <Printer size={14} />}
        {printMutation.isPending
          ? t("pos.receipt.print.pending")
          : latestJob
            ? t("pos.receipt.reprint.button")
            : t("pos.receipt.print.button")}
      </button>

      {awaitingClearance && (
        <button
          type="button"
          disabled={!resolvedDeviceId || printMutation.isPending}
          onClick={() => print(true)}
          className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 text-xs font-bold text-amber-100 transition hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Printer size={14} />
          {t("pos.clearance.printSlip")}
        </button>
      )}
    </div>
  );
}
