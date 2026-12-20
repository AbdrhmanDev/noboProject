import { useMemo, useState } from "react";
import { ArrowUpDown, MapPin, PackageSearch, RefreshCw } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { Button, ControlPanel, FillBody, FillPage, ListView, StatusBadge, useListState } from "../../../shared/components/kit";
import {
  useActiveInventoryItems,
  useInventoryLocations,
  useInventoryLocationStock,
  useOperationalInventoryLocations,
} from "../hooks/useInventory";
import { StockAdjustmentDialog } from "./StockAdjustmentDialog";

const STOCK_STATES = ["inStock", "out", "negative"];
const GROUPS = ["state", "classification", "uom"];

function stockState(item) {
  const quantity = Number(item.quantityOnHand);
  if (quantity < 0) return "negative";
  if (quantity === 0) return "out";
  return "inStock";
}

const QUANTITY_TONE = { negative: "text-danger", out: "text-subtle", inStock: "text-ink" };

// Stock on hand (Inventory Phase 1, on the kit): one location's balances with their value at weighted average.
// Control panel: search, Filters by stock state, Group by state / classification / unit. A row opens the item form.
export function StockPanel({ companyId, branchId, canView, canAdjust, notify, currencyCode = "", onOpenItem, locationId: controlledLocationId, onLocationChange }) {
  const { t } = useI18n();
  const [pickedLocationId, setPickedLocationId] = useState("");
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [adjustDialog, setAdjustDialog] = useState(null);

  const locationsQuery = useInventoryLocations(companyId, branchId, {}, canView);
  const operationalLocationsQuery = useOperationalInventoryLocations(companyId, branchId, canAdjust);
  const activeItemsQuery = useActiveInventoryItems(companyId, canAdjust);

  const locations = useMemo(() => locationsQuery.data || [], [locationsQuery.data]);
  // Defaults to the branch's default location (else the first one) instead of an empty page.
  const locationId =
    controlledLocationId ||
    pickedLocationId ||
    locations.find((location) => location.isDefault && location.status !== "Suspended")?.inventoryLocationId ||
    locations[0]?.inventoryLocationId ||
    "";
  const pickLocation = (id) => (onLocationChange ? onLocationChange(id) : setPickedLocationId(id));

  const stockQuery = useInventoryLocationStock(companyId, branchId, locationId, canView && Boolean(locationId));
  const allItems = useMemo(() => stockQuery.data?.items || [], [stockQuery.data]);

  const visibleItems = useMemo(() => {
    const term = search.trim().toLowerCase();
    return allItems.filter(
      (item) =>
        (!stateFilter || stockState(item) === stateFilter) &&
        (!term || item.code.toLowerCase().includes(term) || item.name.toLowerCase().includes(term)),
    );
  }, [allItems, search, stateFilter]);
  // Inventory Phase 0: selling never waits for the stock records, so items can go below zero -- shown here as an alert.
  const negativeCount = allItems.filter((item) => stockState(item) === "negative").length;
  const uncostedCount = allItems.filter((item) => item.isCosted === false && Number(item.quantityOnHand) !== 0).length;

  const list = useListState({
    rows: visibleItems,
    sortValues: {
      code: (item) => item.code,
      name: (item) => item.name,
      qty: (item) => Number(item.quantityOnHand),
      average: (item) => Number(item.averageUnitCost ?? 0),
      value: (item) => Number(item.stockValue ?? 0),
    },
    groupers: {
      state: { key: (item) => stockState(item), label: (key) => t(`inventory.stock.state.${key}`) },
      classification: { key: (item) => item.classification || "Raw", label: (key) => t(`inventory.classification.${key}`) },
      uom: { key: (item) => item.baseUnitOfMeasure?.symbol || "—" },
    },
    pageSize: 200,
  });

  const openAdjustDialog = (initialInventoryItemId) => {
    setAdjustDialog({ initialLocationId: locationId || "", initialInventoryItemId: initialInventoryItemId || "" });
  };

  const facets = [
    stateFilter && { id: "state", kind: "filter", label: t(`inventory.stock.state.${stateFilter}`) },
    list.groupBy && { id: "group", kind: "groupBy", label: t(`inventory.stock.groupBy.${list.groupBy}`) },
  ].filter(Boolean);
  const removeFacet = (id) => (id === "state" ? setStateFilter("") : list.setGroupBy(null));

  const money = currencyCode ? ` (${currencyCode})` : "";
  const columns = [
    { key: "code", header: t("inventory.stock.col.code"), value: (item) => item.code, sortable: true, render: (item) => <span className="text-muted">{item.code}</span> },
    { key: "name", header: t("inventory.stock.col.item"), value: (item) => item.name, sortable: true, render: (item) => <span className="font-bold">{item.name}</span> },
    {
      key: "classification",
      header: t("inventory.phase1.col.classification"),
      render: (item) => <span className="text-muted">{t(`inventory.classification.${item.classification || "Raw"}`)}</span>,
    },
    { key: "uom", header: t("inventory.stock.col.uom"), render: (item) => <span className="text-muted">{item.baseUnitOfMeasure?.symbol}</span> },
    {
      key: "qty",
      header: t("inventory.stock.col.onHand"),
      type: "number",
      sortable: true,
      value: (item) => Number(item.quantityOnHand),
      render: (item) => <span className={`font-bold ${QUANTITY_TONE[stockState(item)]}`}>{item.quantityOnHand}</span>,
    },
    {
      key: "average",
      header: `${t("inventory.phase1.col.averageCost")}${money}`,
      type: "currency",
      fractionDigits: 4,
      sortable: true,
      value: (item) => Number(item.averageUnitCost ?? 0),
    },
    {
      key: "value",
      header: `${t("inventory.phase1.col.value")}${money}`,
      type: "currency",
      sortable: true,
      total: true,
      value: (item) => Number(item.stockValue ?? 0),
    },
    {
      key: "costed",
      header: t("inventory.phase1.col.cost"),
      render: (item) =>
        item.isCosted === false && Number(item.quantityOnHand) !== 0 ? (
          <StatusBadge tone="warning">{t("inventory.phase1.costMissing")}</StatusBadge>
        ) : null,
    },
    ...(canAdjust
      ? [
          {
            key: "adjust",
            header: "",
            render: (item) => (
              <Button
                size="sm"
                variant="link"
                onClick={(event) => {
                  event.stopPropagation();
                  openAdjustDialog(item.inventoryItemId);
                }}
              >
                {t("inventory.stock.adjust")}
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <FillPage className="space-y-3">
      <ControlPanel
        breadcrumbs={[{ label: t("nav.inventory") }, { label: t("inventory.tabs.stock") }]}
        actions={
          <>
            {canAdjust && (
              <Button variant="primary" size="sm" icon={<ArrowUpDown size={14} />} onClick={() => openAdjustDialog()}>
                {t("inventory.stock.adjustStock")}
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => stockQuery.refetch()}
              disabled={!locationId}
              aria-label={t("inventory.stock.refresh")}
              title={t("inventory.stock.refresh")}
              icon={<RefreshCw size={14} />}
            />
          </>
        }
        search={{
          value: search,
          onChange: setSearch,
          placeholder: t("inventory.stock.searchPlaceholder"),
          facets,
          onRemoveFacet: removeFacet,
          filters: {
            options: STOCK_STATES.map((value) => ({ id: value, label: t(`inventory.stock.state.${value}`), active: stateFilter === value })),
            onToggle: (id) => setStateFilter((current) => (current === id ? "" : id)),
          },
          groupBy: {
            options: GROUPS.map((value) => ({ id: value, label: t(`inventory.stock.groupBy.${value}`), active: list.groupBy === value })),
            onToggle: (id) => list.setGroupBy(list.groupBy === id ? null : id),
          },
        }}
        pager={{ page: list.page, pageSize: list.pageSize, total: list.total, onPageChange: list.setPage }}
      />

      <div className="flex flex-wrap items-center gap-2">
        {locations.length > 0 && (
          <label className="flex w-fit items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-muted">
            <MapPin size={15} className="text-accent" />
            {t("inventory.overview.location")}
            <select
              value={locationId}
              onChange={(event) => pickLocation(event.target.value)}
              className="h-8 rounded-md border border-line bg-canvas px-2 text-ink outline-none"
            >
              {locations.map((location) => (
                <option key={location.inventoryLocationId} value={location.inventoryLocationId}>
                  {location.name} ({location.code})
                  {location.status === "Suspended" ? ` · ${t("inventory.stock.suspended")}` : ""}
                </option>
              ))}
            </select>
          </label>
        )}
        {uncostedCount > 0 && (
          <span className="rounded-lg border border-warning bg-warning-soft px-3 py-1.5 text-xs font-bold text-warning">
            {t("inventory.phase1.uncostedHint", { count: uncostedCount })}
          </span>
        )}
      </div>

      {negativeCount > 0 && (
        <div role="alert" data-testid="negative-stock-alert" className="flex flex-wrap items-center gap-2 rounded-lg border border-danger bg-danger-soft px-3 py-2 text-sm text-danger">
          <PackageSearch size={15} className="shrink-0" aria-hidden="true" />
          <span className="font-bold">{t("inventory.stock.negativeAlert", { count: negativeCount })}</span>
          <span className="text-xs text-muted">{t("inventory.stock.negativeAlertHint")}</span>
          {stateFilter !== "negative" && (
            <button type="button" onClick={() => setStateFilter("negative")} className="ms-auto rounded-lg border border-danger px-2 py-1 text-xs font-bold">
              {t("inventory.stock.showNegative")}
            </button>
          )}
        </div>
      )}

      <FillBody>
        <ListView
          fill
          columns={columns}
          rows={list.rows}
          groups={list.groups}
          getRowKey={(item) => item.inventoryItemId}
          sort={list.sort}
          onSortChange={list.setSort}
          onRowClick={onOpenItem ? (item) => onOpenItem(item.inventoryItemId, locationId) : undefined}
          showTotals
          status={locationsQuery.isLoading || stockQuery.isLoading ? "loading" : stockQuery.isError ? "error" : "ready"}
          errorTitle={t("inventory.overview.stockError")}
          errorMessage={stockQuery.error?.message}
          emptyTitle={t("inventory.phase1.stockEmptyTitle")}
          emptyMessage={
            !locationId
              ? t("inventory.overview.noLocations.message")
              : search.trim() || stateFilter
                ? t("inventory.stock.noMatch")
                : t("inventory.stock.empty")
          }
        />
      </FillBody>

      {!canAdjust && (
        <div className="flex items-center gap-2 rounded-lg border border-warning bg-warning-soft px-3 py-2 text-xs text-warning">
          <PackageSearch size={14} className="shrink-0" />
          {t("inventory.stock.adjustPermission")}
        </div>
      )}

      {adjustDialog && (
        <StockAdjustmentDialog
          companyId={companyId}
          branchId={branchId}
          locations={operationalLocationsQuery.data || []}
          items={activeItemsQuery.data || []}
          initialLocationId={adjustDialog.initialLocationId}
          initialInventoryItemId={adjustDialog.initialInventoryItemId}
          onClose={() => setAdjustDialog(null)}
          onSuccess={notify}
        />
      )}
    </FillPage>
  );
}
