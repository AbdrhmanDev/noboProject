import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePosShifts } from "../../pos/hooks/usePosTerminals";
import { getPurchaseOrders } from "../../procurement/api/purchaseOrdersApi";
import { purchaseOrderQueryKeys } from "../../procurement/hooks/usePurchaseOrders";
import { useEdgeAgents } from "../../devices/hooks/useEdgeAgents";
import { useAllOpenKitchenTickets, useOperationalKitchenStations } from "../../kitchen/hooks/useKitchen";
import { useInventoryLocations, useInventoryLocationStock } from "../../inventory/hooks/useInventory";
import { useTransferAttention } from "../../inventory/api/inventoryTransfersApi";
import { useReorderAttention } from "../../inventory/api/inventoryReorderApi";
import { usePriceAttention } from "../../inventory-analytics/api/inventoryAnalyticsApi";
import { FEATURE_INVENTORY_WRITE_OFF, useWriteOffAttention } from "../../inventory/api/inventoryWriteOffApi";
import { useFeature } from "../../feature-flags/hooks/useFeatures";
import { useLossAttention } from "../../loss-prevention/api/lossPreventionApi";
import { ROUTES } from "../../../utils/routes";
import { lateKitchenTickets, longOpenShifts, negativeStockItems, offlineEdgeAgents, outOfStockItems } from "../utils/attention";
import { statusOf } from "./useDashboardSales";

const OPEN_SHIFTS = { status: "Open", pageSize: 50 };
const ACTIVE_AGENTS = { status: "Active" };
const AWAITING_RECEIPT = ["Submitted", "PartiallyReceived"];
const REFRESH_MS = 60_000;

// Purchase orders still waiting for goods: one row per status asked, read for its totalCount.
function usePurchaseOrdersAwaiting(companyId, branchId, enabled) {
  return useQuery({
    queryKey: [...purchaseOrderQueryKeys.all, companyId || "", branchId || "", "awaiting-receipt-count"],
    queryFn: async () => {
      const pages = await Promise.all(AWAITING_RECEIPT.map((status) => getPurchaseOrders(companyId, branchId, { status, pageNumber: 1, pageSize: 1 })));
      return pages.reduce((total, page) => total + (page.totalCount ?? 0), 0);
    },
    enabled: enabled && Boolean(companyId) && Boolean(branchId),
    staleTime: REFRESH_MS,
  });
}

// Out of stock (zero) and below zero at the branch's default inventory location (or its first active one), as the old dashboard did.
function useOutOfStock(companyId, branchId, enabled) {
  const locationsQuery = useInventoryLocations(companyId, branchId, {}, enabled);
  const locations = (locationsQuery.data ?? []).filter((location) => location.status !== "Suspended");
  const locationId = locations.find((location) => location.isDefault)?.inventoryLocationId || locations[0]?.inventoryLocationId || "";
  const stockQuery = useInventoryLocationStock(companyId, branchId, locationId, enabled && Boolean(locationId));
  // A branch without any location has nothing to count: settled, not loading.
  const noLocation = locationsQuery.isSuccess && !locationId;
  return {
    count: stockQuery.data ? outOfStockItems(stockQuery.data.items) : 0,
    negative: stockQuery.data ? negativeStockItems(stockQuery.data.items) : 0,
    queries: noLocation ? [locationsQuery] : [locationsQuery, stockQuery],
  };
}

/**
 * What needs attention in ONE branch, each line only when the user may open the page it links to.
 * Returns { items: [{ key, count, to, tone }], status } -- items with a zero count are left out.
 */
export function useBranchAttention(companyId, branchId, blocks, nowMs) {
  const shifts = usePosShifts(companyId, branchId, OPEN_SHIFTS, blocks.shifts);
  const purchases = usePurchaseOrdersAwaiting(companyId, branchId, blocks.purchases);
  const agents = useEdgeAgents(companyId, branchId, ACTIVE_AGENTS, blocks.edgeAgents);
  const stations = useOperationalKitchenStations(companyId, branchId, blocks.kitchenLate);
  const stationList = useMemo(() => stations.data ?? [], [stations.data]);
  const tickets = useAllOpenKitchenTickets(companyId, branchId, stationList, blocks.kitchenLate && stationList.length > 0, REFRESH_MS);
  const stock = useOutOfStock(companyId, branchId, blocks.stock);
  const transfers = useTransferAttention(companyId, branchId, Boolean(blocks.transfers));
  const reorder = useReorderAttention(companyId, branchId, Boolean(blocks.stock));
  const prices = usePriceAttention(companyId, branchId, Boolean(blocks.prices));
  // Item 7: waste waiting for its write-off minutes (behind inventory.writeOff), with the stock block.
  const writeOffFeature = useFeature(FEATURE_INVENTORY_WRITE_OFF);
  const writeOffOn = Boolean(blocks.stock) && writeOffFeature.enabled && !writeOffFeature.isLoading;
  const writeOffs = useWriteOffAttention(companyId, branchId, writeOffOn);
  const loss = useLossAttention(companyId, branchId, Boolean(blocks.lossPrevention));

  const used = [
    blocks.shifts && shifts,
    blocks.purchases && purchases,
    blocks.edgeAgents && agents,
    blocks.kitchenLate && stations,
    // The open tickets (one query per station) read as one: loading until the first answer, failed if any failed.
    blocks.kitchenLate && stationList.length > 0 && { isError: tickets.failedCount > 0, data: tickets.isLoading ? undefined : true },
    ...(blocks.stock ? stock.queries : []),
    blocks.transfers && transfers,
    blocks.prices && prices,
    blocks.stock && reorder,
    writeOffOn && writeOffs,
    blocks.lossPrevention && loss,
  ].filter(Boolean);

  const items = [
    blocks.lossPrevention && { key: "lossAlerts", count: loss.data?.openCount ?? 0, to: `${ROUTES.LOSS_PREVENTION}?tab=alerts`, tone: "danger" },
    blocks.edgeAgents && { key: "agentsOffline", count: offlineEdgeAgents(agents.data), to: ROUTES.EDGE_AGENTS, tone: "danger" },
    blocks.kitchenLate && { key: "lateTickets", count: lateKitchenTickets(tickets.tickets, stationList, nowMs), to: ROUTES.KITCHEN, tone: "danger" },
    blocks.shifts && { key: "longShifts", count: longOpenShifts(shifts.data?.items, nowMs), to: ROUTES.POS_SHIFT_HISTORY, tone: "warning" },
    blocks.stock && { key: "negativeStock", count: stock.negative, to: ROUTES.INVENTORY, tone: "danger" },
    blocks.stock && { key: "belowMin", count: reorder.data?.belowMinCount ?? 0, to: `${ROUTES.INVENTORY}?tab=reorder`, tone: "warning" },
    blocks.stock && { key: "outOfStock", count: stock.count, to: ROUTES.INVENTORY, tone: "warning" },
    blocks.prices && { key: "priceRises", count: prices.data?.priceRises?.length ?? 0, percent: prices.data?.priceAlertPercent, to: `${ROUTES.INVENTORY_ANALYTICS}?tab=prices`, tone: "warning" },
    blocks.prices && { key: "overMaxFoodCost", count: prices.data?.overMaxFoodCost?.length ?? 0, to: `${ROUTES.INVENTORY_ANALYTICS}?tab=prices`, tone: "danger" },
    blocks.prices && { key: "uncostedItems", count: prices.data?.uncostedItems?.length ?? 0, to: `${ROUTES.INVENTORY_ANALYTICS}?tab=valuation`, tone: "warning" },
    writeOffOn && { key: "pendingWriteOff", count: writeOffs.data?.pendingCount ?? 0, to: `${ROUTES.INVENTORY}?tab=waste&writeoff=list`, tone: "warning" },
    writeOffOn && { key: "draftWriteOffs", count: writeOffs.data?.draftCount ?? 0, to: `${ROUTES.INVENTORY}?tab=waste&writeoff=list`, tone: "info" },
    blocks.transfers && { key: "lateTransfers", count: transfers.data?.overdueCount ?? 0, hours: transfers.data?.transitAlertHours, to: `${ROUTES.INVENTORY}?tab=transfers`, tone: "warning" },
    blocks.purchases && { key: "awaitingReceipt", count: purchases.data ?? 0, to: ROUTES.PURCHASES, tone: "info" },
  ].filter((item) => item && item.count > 0);

  return { items, status: statusOf(used) };
}
