import { useMemo, useState } from "react";
import { History, RefreshCw, X } from "lucide-react";
import { formatDateTime } from "../../../shared/utils/formatters";
import { businessDayEndUtc, businessDayStartUtc } from "../../../shared/utils/businessDay";
import { useI18n } from "../../../i18n/I18nContext";
import { Button, ControlPanel, FieldInput, ListView, Pager } from "../../../shared/components/kit";
import { CsvButton } from "../../../shared/components/CsvButton";
import { useActiveInventoryItems, useInventoryLocations, useInventoryStockTransactions } from "../hooks/useInventory";
import { INVENTORY_TRANSACTION_TYPES, getTransactionTypeTone, userLabel, writeOffHoldLeg } from "../utils/inventoryTransactionLabels";
import { LedgerTransactionDetails } from "./LedgerTransactionDetails";
import { TransactionReference } from "./TransactionReference";

const PAGE_SIZE = 25;
const SELECT = "h-8 rounded-md border border-line bg-canvas px-2 text-sm text-ink";

function TypeCell({ transaction }) {
  const { t } = useI18n();
  const leg = writeOffHoldLeg(transaction);
  return (
    <span className={`font-bold ${getTransactionTypeTone(transaction.transactionType)}`}>
      {t(`inventory.type.${transaction.transactionType}`)}
      {leg && <span className="block text-xs font-normal text-muted" data-testid="write-off-hold-leg">{t(`inventory.writeOffHold.leg.${leg}`)}</span>}
    </span>
  );
}

/**
 * Stock movements, on the back-office kit (report review item و). Filters: location, item, type and a period of COMPANY days (item أ).
 * `initial*` open it pre-filtered: a movement type (Inventory Overview cards) or one item over a report's period (item ب, ?tab=ledger
 * &item=&from=&to=&location=). A row opens the movement's lines.
 */
export function InventoryLedgerPanel({ companyId, branchId, canView, initialTransactionType = "", initialItemId = "", initialLocationId = "", initialFrom = "", initialTo = "" }) {
  const { t } = useI18n();
  const [locationId, setLocationId] = useState(initialLocationId);
  const [itemId, setItemId] = useState(initialItemId);
  const [transactionType, setTransactionType] = useState(initialTransactionType);
  const [dateFrom, setDateFrom] = useState(initialFrom);
  const [dateTo, setDateTo] = useState(initialTo);
  const [pageNumber, setPageNumber] = useState(1);
  const [selectedTransactionId, setSelectedTransactionId] = useState(null);

  const locationsQuery = useInventoryLocations(companyId, branchId, {}, canView);
  const activeItemsQuery = useActiveInventoryItems(companyId, canView);

  const filters = useMemo(
    () => ({
      inventoryLocationId: locationId || undefined,
      inventoryItemId: itemId || undefined,
      transactionType: transactionType || undefined,
      createdFromUtc: businessDayStartUtc(dateFrom),
      createdToUtc: businessDayEndUtc(dateTo),
      pageNumber,
      pageSize: PAGE_SIZE,
    }),
    [locationId, itemId, transactionType, dateFrom, dateTo, pageNumber],
  );
  const transactionsQuery = useInventoryStockTransactions(companyId, branchId, filters, canView);
  const page = transactionsQuery.data;
  const rows = page?.items ?? [];
  const filtered = Boolean(locationId || itemId || transactionType || dateFrom || dateTo);
  const fromReport = Boolean(initialItemId) && itemId === initialItemId;

  const change = (setter) => (event) => {
    setter(event.target.value);
    setPageNumber(1);
  };
  const clear = () => {
    setLocationId("");
    setItemId("");
    setTransactionType("");
    setDateFrom("");
    setDateTo("");
    setPageNumber(1);
  };

  const columns = [
    { key: "at", header: t("inventory.ledger.col.dateTime"), value: (row) => formatDateTime(row.createdAtUtc), render: (row) => <span className="text-muted" dir="ltr">{formatDateTime(row.createdAtUtc)}</span> },
    { key: "type", header: t("inventory.ledger.col.type"), value: (row) => t(`inventory.type.${row.transactionType}`), render: (row) => <TypeCell transaction={row} /> },
    { key: "location", header: t("inventory.ledger.col.location"), value: (row) => `${row.inventoryLocationName} (${row.inventoryLocationCode})` },
    { key: "lines", header: t("inventory.ledger.col.lines"), type: "number", value: (row) => row.lineCount },
    { key: "reference", header: t("inventory.ledger.col.reference"), render: (row) => <span onClick={(event) => event.stopPropagation()}><TransactionReference transaction={row} /></span> },
    { key: "reason", header: t("inventory.ledger.col.reason"), value: (row) => row.reason || "", render: (row) => <span className="block max-w-[220px] truncate text-muted" title={row.reason || undefined}>{row.reason || "—"}</span> },
    { key: "user", header: t("inventory.ledger.col.user"), value: (row) => userLabel(row.createdByName, row.createdByUserId) },
  ];

  return (
    <div className="space-y-3">
      <ControlPanel
        breadcrumbs={[{ label: t("nav.inventory") }, { label: t("inventory.tabs.ledger") }]}
        actions={
          <span className="flex items-center gap-2">
            <CsvButton fileName={`stock-movements-${dateFrom || "all"}-${dateTo || "all"}-p${page?.pageNumber ?? 1}`} columns={columns} rows={rows} />
            <Button size="sm" icon={<RefreshCw size={14} />} onClick={() => transactionsQuery.refetch()}>{t("inventory.common.refresh")}</Button>
          </span>
        }
      />

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <select className={SELECT} value={locationId} onChange={change(setLocationId)} aria-label={t("inventory.ledger.field.location")}>
          <option value="">{t("inventory.ledger.field.allLocations")}</option>
          {(locationsQuery.data || []).map((location) => (
            <option key={location.inventoryLocationId} value={location.inventoryLocationId}>{location.name}</option>
          ))}
        </select>
        <select className={SELECT} value={itemId} onChange={change(setItemId)} aria-label={t("inventory.ledger.field.item")}>
          <option value="">{t("inventory.ledger.field.allItems")}</option>
          {(activeItemsQuery.data || []).map((item) => (
            <option key={item.inventoryItemId} value={item.inventoryItemId}>{item.name}</option>
          ))}
        </select>
        <select className={SELECT} value={transactionType} onChange={change(setTransactionType)} aria-label={t("inventory.ledger.field.type")}>
          <option value="">{t("inventory.ledger.field.allTypes")}</option>
          {INVENTORY_TRANSACTION_TYPES.map((type) => (
            <option key={type} value={type}>{t(`inventory.type.${type}`)}</option>
          ))}
        </select>
        <label className="flex items-center gap-1 text-xs text-muted">
          {t("inventory.ledger.field.from")}
          <FieldInput type="date" value={dateFrom} max={dateTo || undefined} onChange={change(setDateFrom)} aria-label={t("inventory.ledger.field.from")} />
        </label>
        <label className="flex items-center gap-1 text-xs text-muted">
          {t("inventory.ledger.field.to")}
          <FieldInput type="date" value={dateTo} min={dateFrom || undefined} onChange={change(setDateTo)} aria-label={t("inventory.ledger.field.to")} />
        </label>
        {filtered && <Button size="sm" variant="link" icon={<X size={14} />} onClick={clear}>{t("inventory.ledger.clearFilters")}</Button>}
        {page && (
          <span className="ms-auto">
            <Pager page={page.pageNumber} pageSize={PAGE_SIZE} total={page.totalCount} onPageChange={setPageNumber} />
          </span>
        )}
      </div>

      {fromReport && <p className="text-xs text-muted" data-testid="ledger-from-report">{t("inventory.ledger.fromReport")}</p>}

      {selectedTransactionId && (
        <LedgerTransactionDetails companyId={companyId} branchId={branchId} inventoryStockTransactionId={selectedTransactionId} onClose={() => setSelectedTransactionId(null)} />
      )}

      <ListView
        label={t("inventory.tabs.ledger")}
        columns={columns}
        rows={rows}
        getRowKey={(row) => row.inventoryStockTransactionId}
        onRowClick={(row) => setSelectedTransactionId(row.inventoryStockTransactionId)}
        getRowClassName={(row) => (row.inventoryStockTransactionId === selectedTransactionId ? "bg-raised" : undefined)}
        status={transactionsQuery.isLoading ? "loading" : transactionsQuery.isError ? "error" : "ready"}
        emptyTitle={t("inventory.ledger.emptyTransactions.title")}
        emptyMessage={t("inventory.ledger.emptyTransactions.message")}
        errorTitle={t("inventory.ledger.loadError")}
        errorMessage={transactionsQuery.error?.message}
      />

      <p className="flex items-center gap-2 text-xs text-subtle">
        <History size={13} aria-hidden="true" />
        {t("inventory.ledger.immutableNotice")}
      </p>
    </div>
  );
}
