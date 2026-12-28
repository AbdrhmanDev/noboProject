import { Link } from "react-router-dom";
import { useI18n } from "../../../i18n/I18nContext";
import { itemCardHref, itemLedgerHref } from "../utils/itemLinks";

// Report review item ب: the item's name opens its card; "الحركات" its stock movements over `period` ({ from, to } company days; none =
// every movement). Without an id (a removed item) it is the plain name.
export function ItemLinks({ itemId, locationId, period, children, className = "font-bold text-ink" }) {
  const { t } = useI18n();
  if (!itemId) return <span className={className}>{children}</span>;
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-1.5">
      <Link to={itemCardHref(itemId, locationId)} className={`${className} hover:underline`} data-testid="item-link">{children}</Link>
      <Link to={itemLedgerHref(itemId, { from: period?.from, to: period?.to, locationId })} className="text-xs text-muted hover:text-ink hover:underline"
        data-testid="item-ledger-link">
        {t("inventory.itemLinks.movements")}
      </Link>
    </span>
  );
}
