import { useEffect, useRef, useState } from "react";
import { ClipboardList, Search } from "lucide-react";
import { ar as arLocale, de as deLocale, es as esLocale } from "date-fns/locale";
import { useI18n } from "../../../../i18n/I18nContext";
import { PosModal } from "../PosModal";
import { EmptyState, ErrorState, LoadingState } from "../../../../shared/components/ui";
import { formatMoney } from "../../../../shared/utils/formatters";
import { formatRelativeTime } from "../../utils/posFormatters";
import { useRetrievableSalesOrders } from "../../../sales-orders/hooks/useDraftSalesOrder";
import { ROVING_ITEM_SELECTOR, useAutoFocusFirstItem, useGridArrowNav } from "../../../shortcuts/rovingFocus";

const PAGE_SIZE = 20;
// "Closed" only on its explicit filter (never in "All"): open a closed order to refund it.
const STATUS_FILTERS = ["", "Draft", "Confirmed", "Closed"];
const FULFILLMENTS = ["DineIn", "Takeaway", "Delivery"];
const DATE_LOCALES = { ar: arLocale, es: esLocale, de: deLocale };

function OrderRow({ order, onSelect, disabled }) {
  const { t, lang } = useI18n();
  const isConfirmed = order.status === "Confirmed";
  const isClosed = order.status === "Closed";

  return (
    <button
      type="button"
      data-roving-item=""
      disabled={disabled}
      onClick={() => onSelect(order.salesOrderId)}
      className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0d1728] px-3 py-2.5 text-start transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              isConfirmed
                ? "bg-emerald-500/15 text-emerald-300"
                : isClosed
                  ? "bg-white/10 text-slate-300"
                  : "bg-blue-500/15 text-blue-300"
            }`}
          >
            {STATUS_FILTERS.includes(order.status) && order.status ? t(`pos.retrieve.status.${order.status}`) : order.status}
          </span>
          <span className="text-[10px] text-slate-400">
            {FULFILLMENTS.includes(order.fulfillmentType) ? t(`pos.retrieve.fulfillment.${order.fulfillmentType}`) : order.fulfillmentType || "—"}
            {order.fulfillmentType === "DineIn" && order.restaurantTableCode ? (
              <>
                {" · "}
                {t("pos.retrieve.table")} <bdi>{order.restaurantTableCode}</bdi>
              </>
            ) : null}
          </span>
          {isConfirmed &&
            (order.isFullyPaid ? (
              <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[9px] font-bold text-emerald-300">
                {t("pos.retrieve.paid")}
              </span>
            ) : (
              <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[9px] font-bold text-amber-300">
                {t("pos.retrieve.remaining")} <bdi>{formatMoney(order.remainingAmount, order.currencyCode, 2)}</bdi>
              </span>
            ))}
        </div>
        <div className="mt-1 text-[10px] text-slate-500">
          {t("pos.retrieve.updated")} {formatRelativeTime(order.updatedAtUtc, DATE_LOCALES[lang])} · <bdi>{order.orderNumberFormatted}</bdi>
        </div>
      </div>
      <div className="shrink-0 text-sm font-black text-white" dir="ltr">
        {formatMoney(order.payableAmount, order.currencyCode, 2)}
      </div>
    </button>
  );
}

export function OrderRetrievalModal({
  currentCompanyId,
  currentBranchId,
  onClose,
  onSelectOrder,
  activatingOrderId,
  // Set when an occupied table with several open checks was tapped: only that table's orders.
  restaurantTableId = null,
}) {
  const { t, dir } = useI18n();
  const [statusFilter, setStatusFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const listRef = useRef(null);
  const handleListKeyDown = useGridArrowNav(listRef, ROVING_ITEM_SELECTOR);

  // Debounced so typing an order number doesn't fire a request per keystroke.
  // Backend accepts a bare number ("100245"), "ORD-100245", or (legacy
  // fallback) an exact GUID — all forwarded as-is, never filtered client-side.
  useEffect(() => {
    const handle = setTimeout(() => setSearchTerm(searchInput.trim()), 300);
    return () => clearTimeout(handle);
  }, [searchInput]);

  // Filters/search live in the query key, so switching them naturally starts
  // a fresh, separately-cached page sequence — no manual page/items reset.
  const query = useRetrievableSalesOrders(
    currentCompanyId,
    currentBranchId,
    {
      pageSize: PAGE_SIZE,
      status: statusFilter,
      search: searchTerm,
      ...(restaurantTableId ? { restaurantTableId } : {}),
    },
    true,
  );

  const items = query.data ? query.data.pages.flatMap((page) => page.items) : [];
  const isInitialLoading = query.isLoading;
  const hasMore = Boolean(query.hasNextPage);

  useAutoFocusFirstItem(listRef, ROVING_ITEM_SELECTOR, items.length > 0 && !isInitialLoading);

  return (
    <PosModal title={t("pos.retrieve.title")} onClose={onClose} size="lg">
      <div className="space-y-3" dir={dir}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5" role="group" aria-label={t("pos.retrieve.filters")}>
            {STATUS_FILTERS.map((filter) => (
              <button
                key={filter || "all"}
                type="button"
                aria-pressed={statusFilter === filter}
                onClick={() => setStatusFilter(filter)}
                className={`rounded-lg border px-2.5 py-1 text-[10px] font-bold transition ${
                  statusFilter === filter
                    ? "border-blue-400/70 bg-blue-500/15 text-blue-100"
                    : "border-white/10 bg-black/10 text-slate-400"
                }`}
              >
                {t(`pos.retrieve.status.${filter || "All"}`)}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/10 px-2.5 py-1.5 text-[10px] text-slate-500">
          <Search size={13} className="shrink-0" />
          <input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder={t("pos.retrieve.search")}
            aria-label={t("pos.retrieve.search")}
            className="w-full bg-transparent text-[11px] text-slate-200 outline-none placeholder:text-slate-600"
          />
        </label>

        {isInitialLoading && <LoadingState label={t("pos.retrieve.loading")} />}

        {query.isError && (
          <ErrorState
            title={t("pos.retrieve.loadError")}
            message={query.error?.message || t("pos.retrieve.tryAgain")}
          />
        )}
        {query.isError && (
          <button
            type="button"
            onClick={() => query.refetch()}
            className="w-full rounded-xl border border-white/10 bg-white/[0.035] py-2 text-xs font-bold text-slate-100"
          >
            {t("pos.retrieve.retry")}
          </button>
        )}

        {!isInitialLoading && !query.isError && items.length === 0 && (
          <EmptyState
            title={t(statusFilter === "Closed" ? "pos.retrieve.emptyClosed" : "pos.retrieve.empty")}
            message={t(statusFilter === "Closed" ? "pos.retrieve.emptyClosedHint" : "pos.retrieve.emptyHint")}
          />
        )}

        {!isInitialLoading && !query.isError && items.length > 0 && (
          <>
            <div
              ref={listRef}
              onKeyDown={handleListKeyDown}
              className="max-h-[50vh] space-y-2 overflow-y-auto pe-1 scrollbar-none"
            >
              {items.map((order) => (
                <OrderRow
                  key={order.salesOrderId}
                  order={order}
                  onSelect={onSelectOrder}
                  disabled={Boolean(activatingOrderId)}
                />
              ))}
            </div>

            {activatingOrderId && (
              <div className="flex items-center justify-center gap-2 rounded-lg bg-blue-500/10 py-2 text-[11px] font-semibold text-blue-200">
                <ClipboardList size={13} className="animate-pulse" />
                {t("pos.retrieve.opening")}
              </div>
            )}

            {hasMore && !activatingOrderId && (
              <button
                type="button"
                disabled={query.isFetchingNextPage}
                onClick={() => query.fetchNextPage()}
                className="w-full rounded-xl border border-white/10 bg-white/[0.035] py-2 text-xs font-bold text-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {query.isFetchingNextPage ? t("pos.retrieve.loadingMore") : t("pos.retrieve.loadMore")}
              </button>
            )}
          </>
        )}
      </div>
    </PosModal>
  );
}
