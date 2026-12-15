import { useQuery } from "@tanstack/react-query";
import { getSalesRankings } from "../api/salesOrdersApi";
import type { SalesRankingRowDto, SalesRankingsDto } from "../types/salesOrder.types";
import type { RankingRow, SalesRankings, UtcRange } from "../utils/salesRankings";

// Top products / customers / salespeople / categories of a period, from GET /sales/rankings (the backend
// applies the same rules the old client-side aggregation did). A period longer than 92 days is refused
// by the backend (error code SalesReport.RankingsPeriodTooLong).
export const RANKINGS_MAX_DAYS = 92;
export const RANKINGS_TOO_LONG = "SalesReport.RankingsPeriodTooLong";

export type SalesRankingsResult = SalesRankings & {
  orderCount: number;
  truncated: boolean;
  currencyCode: string | null;
};

type Labels = {
  walkInCustomer: string;
  unknownSalesperson: (userId: string) => string;
  uncategorized: string;
};

const WALK_IN = "__walk_in__";
const UNCATEGORIZED = "__uncategorized__";

export function toRankingRows(rows: SalesRankingRowDto[], fallback: (key: string) => string): RankingRow[] {
  return rows.map((row) => ({ key: row.key, label: row.label ?? fallback(row.key), quantity: row.quantity, amount: row.amount }));
}

export function toSalesRankings(dto: SalesRankingsDto, labels: Labels): SalesRankingsResult {
  return {
    products: toRankingRows(dto.products, (key) => key),
    categories: toRankingRows(dto.categories, (key) => (key === UNCATEGORIZED ? labels.uncategorized : key)),
    customers: toRankingRows(dto.customers, (key) => (key === WALK_IN ? labels.walkInCustomer : key)),
    salespeople: toRankingRows(dto.salespeople, (key) => labels.unknownSalesperson(key)),
    orderCount: dto.orderCount,
    truncated: false,
    currencyCode: dto.currencyCode,
  };
}

export function useSalesRankings(
  companyId: string | null | undefined,
  branchId: string | null | undefined,
  range: UtcRange & { fromDate?: string; toDate?: string; throughTime?: string },
  labels: Labels,
  enabled = true,
  top = 10,
) {
  return useQuery<SalesRankingsResult>({
    queryKey: ["sales", "rankings", companyId || "", branchId || "", range.fromUtc || "", range.toUtc || "", range.fromDate || "", range.toDate || "", range.throughTime || "", top],
    queryFn: async () => toSalesRankings(await getSalesRankings(companyId as string, branchId as string, { ...range, top }), labels),
    enabled: Boolean(companyId) && Boolean(branchId) && enabled,
    staleTime: 60_000,
    retry: (count, error) => (error as { code?: string } | null)?.code !== RANKINGS_TOO_LONG && count < 1,
  });
}
