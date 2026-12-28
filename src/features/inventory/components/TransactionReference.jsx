import { useI18n } from "../../../i18n/I18nContext";
import { OrderLink } from "../../sales/components/OrderLink";
import { shortId } from "../utils/inventoryTransactionLabels";

/** The sales order a movement came from opens it; a reversal names what it reverses. */
export function TransactionReference({ transaction }) {
  const { t } = useI18n();
  if (transaction.sourceSalesOrderId)
    return (
      <OrderLink salesOrderId={transaction.sourceSalesOrderId}>
        {t("inventory.transactionDetails.reference.salesOrder", { id: shortId(transaction.sourceSalesOrderId) })}
      </OrderLink>
    );
  if (transaction.reversesInventoryStockTransactionId)
    return <span>{t("inventory.transactionDetails.reference.reverses", { id: shortId(transaction.reversesInventoryStockTransactionId) })}</span>;
  return <span className="text-muted">—</span>;
}

