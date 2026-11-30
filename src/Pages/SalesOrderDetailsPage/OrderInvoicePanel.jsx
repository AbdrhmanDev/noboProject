import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileText, Printer, X } from "lucide-react";
import { useI18n } from "../../i18n/I18nContext";
import { formatDateTime } from "../../shared/utils/formatters";
import { LoadingState, ErrorState } from "../../shared/components/ui";
import { getIssuedInvoiceRenderedDocument } from "../../features/invoice-templates/api/invoiceTemplatesApi";
import { RenderedDocumentPreview } from "../../features/invoice-templates/components/RenderedDocumentPreview";
import { ComplianceStatusBadge } from "../../features/compliance-monitoring/components/ComplianceStatusBadge";
import { useOrderCompliance } from "../../features/compliance-monitoring/hooks/useOrderCompliance";

// The order's issued tax invoice (and its credit/debit notes): number, type, date, and "View / Print A4" -- the same invoice from its
// own snapshot (lines, totals, QR), only laid out on A4. Printing uses the browser's print dialog on the A4 sheet only.
function A4Dialog({ companyId, branchId, document: doc, onClose }) {
  const { t } = useI18n();
  const query = useQuery({
    queryKey: ["invoices", companyId, branchId, doc.invoiceId, "rendered", "a4"],
    queryFn: () => getIssuedInvoiceRenderedDocument(companyId, branchId, doc.invoiceId, "a4"),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 print:static print:block print:bg-white print:p-0" role="dialog" aria-modal="true">
      <div className="w-full max-w-[210mm] rounded-xl bg-surface shadow-xl print:max-w-none print:rounded-none print:shadow-none">
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3 print:hidden">
          <div className="text-sm font-black text-ink">{doc.invoiceNumber}</div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!query.data}
              onClick={() => window.print()}
              className="flex h-9 items-center gap-2 rounded-lg bg-accent px-3 text-sm font-bold text-white disabled:opacity-50"
            >
              <Printer size={15} /> {t("salesOrders.invoice.print")}
            </button>
            <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted" aria-label={t("salesOrders.invoice.close")}>
              <X size={16} />
            </button>
          </div>
        </div>
        <div className="invoice-a4-print-area bg-white p-6 text-black print:p-0">
          {query.isLoading ? (
            <LoadingState label={t("salesOrders.invoice.loading")} />
          ) : query.isError ? (
            <ErrorState title={t("salesOrders.invoice.error")} message={query.error?.message || ""} />
          ) : query.data ? (
            <RenderedDocumentPreview document={query.data} />
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function OrderInvoicePanel({ companyId, branchId, salesOrderId, invoice, notes }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(null);
  const documents = [invoice, ...(notes ?? [])].filter(Boolean);
  // ZATCA monitoring (M1): asked only while zatca.phase2 is on; a company not on KSA Phase 2 gets tracked = false and sees nothing new.
  const compliance = useOrderCompliance(companyId, branchId, salesOrderId, documents.length > 0);
  const statusOf = (invoiceId) => (compliance.data?.tracked ? compliance.data.documents.find((d) => d.invoiceId === invoiceId)?.compliance : null);
  if (documents.length === 0) return null;

  return (
    <section className="rounded-xl border border-line bg-raised p-3">
      <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-ink">
        <FileText size={16} /> {t("salesOrders.invoice.title")}
      </h2>
      <ul className="space-y-2">
        {documents.map((doc) => (
          <li key={doc.invoiceId} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-black text-ink" dir="ltr">{doc.invoiceNumber}</span>
              <span className="text-xs text-muted">{t(`salesOrders.invoice.type.${doc.invoiceType}`)}</span>
              <span className="text-xs text-subtle">{formatDateTime(doc.issuedAtUtc)}</span>
              <ComplianceStatusBadge companyId={companyId} branchId={branchId} salesOrderId={salesOrderId} document={doc} compliance={statusOf(doc.invoiceId)} />
            </span>
            <button
              type="button"
              onClick={() => setOpen(doc)}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-bold text-ink hover:bg-hover"
            >
              <Printer size={14} /> {t("salesOrders.invoice.viewA4")}
            </button>
          </li>
        ))}
      </ul>
      {open && <A4Dialog companyId={companyId} branchId={branchId} document={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
