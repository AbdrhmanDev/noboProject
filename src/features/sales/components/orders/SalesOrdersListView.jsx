import { useEffect, useMemo, useState } from "react";
import { ErrorState } from "../../../../shared/components/ui";
import { formatDateTime, formatMoney } from "../../../../shared/utils/formatters";
import { useI18n } from "../../../../i18n/I18nContext";
import { ControlPanel, FillBody, FillPage, ListView, StatusBadge } from "../../../../shared/components/kit";
import { useSalesOrders } from "../../hooks/useSalesOrders";
import { SalesOrdersKanban, SalesOrdersKanbanSkeleton, SalesOrdersSummary } from "./SalesOrdersKanban";
import {
  derivePaymentStatus,
  fulfillmentLabelKey,
  latestOrderTimestamp,
  orderNumberDisplay,
  SALES_STATUS_PILL_TONE,
} from "../../utils/salesOrderFormatters";
import { customDateRange, presetDateRange } from "../../utils/dateRangePresets";

// Page size of the list (unchanged).
const PAGE_SIZE = 80;
const STATUSES = ["Draft", "Confirmed", "Closed", "Cancelled"];
const FULFILLMENTS = ["DineIn", "Takeaway", "Delivery"];
const DATE_PRESETS = ["today", "last7", "last30"];

const PAYMENT_TONE = { paid: "success", partiallyPaid: "warning", unpaid: "neutral" };

const statusKey = (status) => `salesOrders.status.${status.charAt(0).toLowerCase()}${status.slice(1)}`;

function money(order, amount = order.payableAmount) {
  return formatMoney(amount, order.currencyCode, order.currencyMinorUnitDigits);
}

function OrderPaymentPill({ order }) {
  const { t } = useI18n();
  const payment = derivePaymentStatus(order.isFullyPaid, order.netPaidAmount);
  if (!payment) return null;
  return <StatusBadge tone={PAYMENT_TONE[payment]}>{t(`salesOrders.payment.${payment}`)}</StatusBadge>;
}

function fulfillmentText(order, t) {
  const key = fulfillmentLabelKey(order.fulfillmentType);
  const type = key ? t(key) : order.fulfillmentType || "—";
  return order.fulfillmentType === "DineIn" && order.restaurantTableCode ? `${type} · ${order.restaurantTableCode}` : type;
}

// Sales orders on the back-office kit (shared/components/kit): one control panel (search by order number, Filters for status / order
// type / date, Group By, list <-> kanban, pager) over a list or kanban view. Filters map 1:1 to the
// existing server-side query params (one status, one order type, one date range -- the API takes
// one of each, so each filter section behaves like a radio group). Group By regroups the page
// that's loaded (up to PAGE_SIZE orders), since the API has no server-side grouping.
export function SalesOrdersListView({ companyId, branchId, canQuery, onOpenOrder }) {
  const { t } = useI18n();

  const [status, setStatus] = useState("");
  const [fulfillmentType, setFulfillmentType] = useState("");
  const [datePreset, setDatePreset] = useState("");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [orderNumberSearch, setOrderNumberSearch] = useState("");
  const [groupBy, setGroupBy] = useState("");
  // Kanban pipeline first, like Odoo's sales pipeline; the list stays one click away.
  const [view, setView] = useState("kanban");
  const [pageNumber, setPageNumber] = useState(1);

  // Debounced, server-side order-number search -- never filters the fetched page client-side.
  useEffect(() => {
    const handle = setTimeout(() => {
      setOrderNumberSearch(searchInput.trim());
      setPageNumber(1);
    }, 350);
    return () => clearTimeout(handle);
  }, [searchInput]);

  const dateRange = useMemo(() => {
    if (datePreset === "custom") return customDateRange(customFrom, customTo);
    return datePreset ? presetDateRange(datePreset) : {};
  }, [datePreset, customFrom, customTo]);

  const filters = useMemo(
    () => ({
      pageNumber,
      pageSize: PAGE_SIZE,
      status,
      fulfillmentType,
      createdFromUtc: dateRange.fromUtc,
      createdToUtc: dateRange.toUtc,
      orderNumber: orderNumberSearch,
    }),
    [pageNumber, status, fulfillmentType, dateRange, orderNumberSearch],
  );

  const ordersQuery = useSalesOrders(companyId, branchId, filters, canQuery);
  const page = ordersQuery.data;
  const orders = useMemo(() => page?.items ?? [], [page]);

  const pick = (setter, current, value) => {
    setter(current === value ? "" : value);
    setPageNumber(1);
  };

  // What is applied now, as chips in the search box. The ids are also what onRemoveFacet gets back.
  const facets = [
    status && { id: "status", kind: "filter", label: t(statusKey(status)) },
    fulfillmentType && { id: "type", kind: "filter", label: t(fulfillmentLabelKey(fulfillmentType)) },
    datePreset && { id: "date", kind: "filter", label: t(`salesOrders.overview.dateRange.${datePreset}`) },
    groupBy && { id: "group", kind: "groupBy", label: t(`salesOrders.list.groupBy.${groupBy}`) },
  ].filter(Boolean);
  const removeFacet = (id) => {
    if (id === "status") pick(setStatus, status, status);
    else if (id === "type") pick(setFulfillmentType, fulfillmentType, fulfillmentType);
    else if (id === "date") pick(setDatePreset, datePreset, datePreset);
    else if (id === "group") setGroupBy("");
  };
  // Filter option ids are "<section>-<value>"; each section takes one value at a time (the API takes one of each).
  const toggleFilter = (id) => {
    const [section, value] = id.split(/-(.*)/);
    if (section === "status") pick(setStatus, status, value);
    else if (section === "type") pick(setFulfillmentType, fulfillmentType, value);
    else if (section === "date") pick(setDatePreset, datePreset, value);
  };

  // Group totals are written in the currency of the loaded orders (one currency per company).
  const sample = orders[0];

  const columns = [
    {
      key: "number",
      header: t("salesOrders.table.orderNumber"),
      render: (order) => <span className="kit-num font-bold" dir="ltr">{orderNumberDisplay(order.orderNumber, order.orderNumberFormatted)}</span>,
    },
    {
      key: "date",
      header: t("salesOrders.table.updated"),
      render: (order) => <span className="text-muted">{formatDateTime(latestOrderTimestamp(order))}</span>,
    },
    { key: "type", header: t("salesOrders.table.type"), render: (order) => fulfillmentText(order, t) },
    {
      key: "total",
      header: t("salesOrders.table.total"),
      type: "currency",
      value: (order) => Number(order.payableAmount),
      render: (order) => <span className="font-bold">{money(order)}</span>,
      total: true,
      fractionDigits: sample?.currencyMinorUnitDigits ?? 2,
      format: (amount) => (sample ? money(sample, amount) : ""),
    },
    { key: "payment", header: t("salesOrders.table.payment"), className: "whitespace-nowrap", render: (order) => <OrderPaymentPill order={order} /> },
    {
      key: "status",
      header: t("salesOrders.table.status"),
      className: "whitespace-nowrap",
      render: (order) => <StatusBadge tone={SALES_STATUS_PILL_TONE[order.status]}>{t(statusKey(order.status))}</StatusBadge>,
    },
  ];

  const groups = useMemo(() => {
    if (!groupBy) return null;
    const map = new Map();
    for (const order of orders) {
      let key;
      let label;
      if (groupBy === "status") {
        key = order.status;
        label = t(statusKey(order.status));
      } else if (groupBy === "type") {
        key = order.fulfillmentType || "none";
        label = fulfillmentLabelKey(order.fulfillmentType) ? t(fulfillmentLabelKey(order.fulfillmentType)) : "—";
      } else {
        key = order.createdAtUtc.slice(0, 10);
        label = new Date(order.createdAtUtc).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
      }
      if (!map.has(key)) map.set(key, { key, label, rows: [] });
      map.get(key).rows.push(order);
    }
    return [...map.values()];
  }, [groupBy, orders, t]);

  // Kanban columns: by default (or grouped by status) one pipeline column per status -- every status
  // shows, even empty, unless a status filter narrows it to one; any other Group By uses its groups.
  const kanbanColumns = useMemo(() => {
    if (groups && groupBy !== "status") {
      return groups.map((group) => ({ ...group, tone: "neutral" }));
    }
    return (status ? [status] : STATUSES).map((value) => ({
      key: value,
      label: t(statusKey(value)),
      tone: SALES_STATUS_PILL_TONE[value],
      rows: orders.filter((order) => order.status === value),
    }));
  }, [groups, groupBy, status, orders, t]);

  const total = page?.totalCount ?? 0;

  // FillPage / FillBody: the control panel, the date row and the summary stay put; only the list (or the
  // board's columns) scrolls. See AppLayout `fill`.
  return (
    <FillPage className="space-y-3">
      <ControlPanel
        breadcrumbs={[{ label: t("nav.sales") }, { label: t("salesOrders.tabs.orders") }]}
        search={{
          value: searchInput,
          onChange: setSearchInput,
          placeholder: t("salesOrders.search.placeholder"),
          facets,
          onRemoveFacet: removeFacet,
          filters: {
            options: [
              STATUSES.map((value) => ({ id: `status-${value}`, label: t(statusKey(value)), active: status === value })),
              FULFILLMENTS.map((value) => ({ id: `type-${value}`, label: t(fulfillmentLabelKey(value)), active: fulfillmentType === value })),
              [...DATE_PRESETS, "custom"].map((value) => ({
                id: `date-${value}`,
                label: t(`salesOrders.overview.dateRange.${value}`),
                active: datePreset === value,
              })),
            ],
            onToggle: toggleFilter,
          },
          groupBy: {
            options: ["status", "type", "day"].map((value) => ({ id: value, label: t(`salesOrders.list.groupBy.${value}`), active: groupBy === value })),
            onToggle: (value) => setGroupBy((current) => (current === value ? "" : value)),
          },
        }}
        views={{ views: ["list", "kanban"], current: view, onChange: setView }}
        pager={{ page: pageNumber, pageSize: PAGE_SIZE, total, onPageChange: setPageNumber }}
      />

      {datePreset === "custom" && (
        <div className="flex flex-wrap items-center gap-2 border border-line bg-surface px-3 py-2 text-sm text-muted">
          <label className="flex items-center gap-1.5">
            {t("salesOrders.filters.dateFrom")}
            <input
              type="date"
              value={customFrom}
              onChange={(event) => {
                setCustomFrom(event.target.value);
                setPageNumber(1);
              }}
              className="kit-focus h-8 rounded-md border border-line-strong bg-surface px-2 text-ink outline-none focus:border-accent-line"
            />
          </label>
          <label className="flex items-center gap-1.5">
            {t("salesOrders.filters.dateTo")}
            <input
              type="date"
              value={customTo}
              onChange={(event) => {
                setCustomTo(event.target.value);
                setPageNumber(1);
              }}
              className="kit-focus h-8 rounded-md border border-line-strong bg-surface px-2 text-ink outline-none focus:border-accent-line"
            />
          </label>
        </div>
      )}

      {ordersQuery.isLoading && view === "kanban" && <SalesOrdersKanbanSkeleton />}
      {!ordersQuery.isLoading && !ordersQuery.isError && <SalesOrdersSummary orders={orders} totalCount={total} />}
      {ordersQuery.isError && view === "kanban" && (
        <ErrorState title={t("salesOrders.error.title")} message={ordersQuery.error?.message || t("salesOrders.error.message")} />
      )}

      <FillBody>
      {view === "list" && (
        <ListView
          fill
          label={t("salesOrders.tabs.orders")}
          columns={columns}
          rows={groups ? undefined : orders}
          groups={groups ?? undefined}
          getRowKey={(order) => order.salesOrderId}
          onRowClick={(order) => onOpenOrder(order.salesOrderId)}
          status={ordersQuery.isLoading ? "loading" : ordersQuery.isError ? "error" : "ready"}
          errorTitle={t("salesOrders.error.title")}
          errorMessage={ordersQuery.error?.message || t("salesOrders.error.message")}
          emptyTitle={t("salesOrders.empty.title")}
          emptyMessage={t("salesOrders.empty.message")}
        />
      )}

      {!ordersQuery.isLoading && !ordersQuery.isError && view === "kanban" && (
        <SalesOrdersKanban
          fill
          columns={kanbanColumns}
          showStatus={Boolean(groupBy) && groupBy !== "status"}
          statusLabelOf={(value) => t(statusKey(value))}
          onOpenOrder={onOpenOrder}
        />
      )}
      </FillBody>
    </FillPage>
  );
}
