import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { formatDateTime } from "../../../shared/utils/formatters";
import { useI18n } from "../../../i18n/I18nContext";
import { BlockState, Button, formatNumber } from "../../../shared/components/kit";
import { useInventoryStockTransactionDetails } from "../hooks/useInventory";
import { getTransactionTypeTone, isNeutralMove, shortId, userLabel, writeOffHoldLeg } from "../utils/inventoryTransactionLabels";
import { itemCardHref } from "../utils/itemLinks";
import { TransactionReference } from "./TransactionReference";

function Field({ label, children }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-sm font-bold text-ink">{children}</dd>
    </div>
  );
}

const quantity = (value) => formatNumber(Number(value), Number.isInteger(Number(value)) ? 0 : 3);

// One stock movement (report review item و: on the kit, a panel above the list instead of the old modal): its fields and lines; an
// item opens its card.
export function LedgerTransactionDetails({ companyId, branchId, inventoryStockTransactionId, onClose }) {
  const { t } = useI18n();
  const detailsQuery = useInventoryStockTransactionDetails(companyId, branchId, inventoryStockTransactionId, Boolean(inventoryStockTransactionId));
  const details = detailsQuery.data;
  const leg = details ? writeOffHoldLeg(details) : null;

  return (
    <section className="kit-frame kit-surface border border-line px-3 py-2" data-testid="ledger-transaction-details" aria-label={t("inventory.transactionDetails.title")}>
      <header className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-ink">
          {t("inventory.transactionDetails.title")}
          {details && <span className="ms-2 text-xs font-normal text-muted" dir="ltr">#{shortId(details.inventoryStockTransactionId)}</span>}
        </h2>
        <Button size="sm" variant="link" icon={<X size={14} />} onClick={onClose} aria-label={t("common.close")} />
      </header>
      <BlockState status={detailsQuery.isLoading ? "loading" : detailsQuery.isError ? "error" : "ready"} errorMessage={detailsQuery.error?.message} rows={3}>
        {details && (
          <div className="grid gap-3 lg:grid-cols-3">
            <dl className="grid grid-cols-2 gap-2 lg:col-span-1">
              <Field label={t("inventory.transactionDetails.field.type")}>
                <span className={getTransactionTypeTone(details.transactionType)}>{t(`inventory.type.${details.transactionType}`)}</span>
                {leg && <span className="block text-xs font-normal text-muted">{t(`inventory.writeOffHold.leg.${leg}`)}</span>}
              </Field>
              <Field label={t("inventory.transactionDetails.field.dateTime")}><span dir="ltr">{formatDateTime(details.createdAtUtc)}</span></Field>
              <Field label={t("inventory.transactionDetails.field.location")}>{details.inventoryLocationName} ({details.inventoryLocationCode})</Field>
              <Field label={t("inventory.transactionDetails.field.user")}>{userLabel(details.createdByName, details.createdByUserId)}</Field>
              <Field label={t("inventory.transactionDetails.field.reference")}>
                {details.sourceSalesOrderId || details.reversesInventoryStockTransactionId
                  ? <TransactionReference transaction={details} />
                  : t("inventory.transactionDetails.reference.manual")}
              </Field>
              {details.reason && <Field label={t("inventory.transactionDetails.field.reason")}><span className="font-normal" dir="auto">{details.reason}</span></Field>}
            </dl>
            <div className="lg:col-span-2">
              <table className="w-full border-collapse text-sm" aria-label={t("inventory.transactionDetails.linesCount", { count: details.lines.length })}>
                <thead>
                  <tr className="border-b border-line text-xs text-muted">
                    <th scope="col" className="py-1 text-start">{t("inventory.transactionDetails.linesCount", { count: details.lines.length })}</th>
                    <th scope="col" className="py-1 text-end"><span className="sr-only">{t("inventory.ledger.col.lines")}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {details.lines.map((line) => (
                    <tr key={line.inventoryStockTransactionLineId} className="border-b border-line last:border-b-0">
                      <td className="py-1">
                        <Link to={itemCardHref(line.inventoryItemId, details.inventoryLocationId)} className="font-bold text-ink hover:underline">{line.inventoryItemName}</Link>
                        <span className="ms-1 text-xs text-muted">{line.inventoryItemCode}</span>
                      </td>
                      <td className={`py-1 text-end kit-num font-bold ${isNeutralMove(details.transactionType) ? "text-ink" : line.quantityDelta < 0 ? "text-danger" : "text-success"}`} dir="ltr">
                        {line.quantityDelta > 0 ? "+" : ""}{quantity(line.quantityDelta)} {line.baseUnitOfMeasure.symbol}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </BlockState>
    </section>
  );
}
