import { useMemo } from "react";
import { keepPreviousData, useQueries } from "@tanstack/react-query";
import { getSalesByHour, getSalesOverview, getSalesRankings } from "../../sales/api/salesOrdersApi";
import { salesOrderQueryKeys } from "../../sales/hooks/useSalesOrders";
import { RANKINGS_TOO_LONG } from "../../sales/hooks/useSalesRankings";
import { addDays, comparisonOf, mergeHours, mergeOverviews, mergeRankingRows, toFilters, trendWindow } from "../utils/dashboardPeriods";

// Top rows asked from each branch. With several branches each sends more than the 10 shown, so an item
// that is 11th in every branch still has a fair chance to make the combined top 10.
const TOP = 10;
const TOP_PER_BRANCH_WHEN_MERGED = 25;

/** One status for a block fed by several queries: any error wins, then anything still loading. */
export function statusOf(results) {
  if (results.length === 0) return "ready";
  if (results.some((result) => result.isError)) return "error";
  if (results.some((result) => result.data === undefined)) return "loading";
  return "ready";
}

const shared = { staleTime: 60_000, placeholderData: keepPreviousData };

// Everything the sales blocks show, for one branch or several (summed here, per branch requests -- the
// company-wide endpoint was deferred). `span` comes from resolvePeriod; all dates are company-local.
export function useDashboardSales(companyId, branchIds, span, enabled) {
  const on = enabled && Boolean(companyId) && branchIds.length > 0;
  const comparison = useMemo(() => comparisonOf(span), [span]);
  // The daily chart: the period itself from 7 days up, else the 7 days ending on its (last) day.
  const trend = useMemo(() => (span.days >= 7 ? null : trendWindow(span)), [span]);
  const trendSpan = trend ?? span;
  const hourDay = span.chartDay;
  const hourComparisonDay = addDays(span.chartDay, -7);
  const top = branchIds.length > 1 ? TOP_PER_BRANCH_WHEN_MERGED : TOP;

  const overviewQuery = (filters) => (branchId) => ({
    queryKey: salesOrderQueryKeys.overview(companyId || "", branchId, filters),
    queryFn: () => getSalesOverview(companyId, branchId, filters),
    enabled: on,
    ...shared,
  });
  const hourQuery = (date) => (branchId) => ({
    queryKey: ["sales", "hourly", companyId || "", branchId, date, span.through || ""],
    queryFn: () => getSalesByHour(companyId, branchId, date, span.through),
    enabled: on,
    ...shared,
  });

  const current = useQueries({ queries: branchIds.map(overviewQuery(toFilters(span)) ) });
  const previous = useQueries({ queries: branchIds.map(overviewQuery(toFilters(comparison))) });
  const trendResults = useQueries({ queries: trend ? branchIds.map(overviewQuery(toFilters(trend))) : [] });
  const hours = useQueries({ queries: branchIds.map(hourQuery(hourDay)) });
  const previousHours = useQueries({ queries: branchIds.map(hourQuery(hourComparisonDay)) });
  const rankings = useQueries({
    queries: branchIds.map((branchId) => ({
      queryKey: ["dashboard", "rankings", companyId || "", branchId, span.from, span.to, span.through || "", top],
      queryFn: () => getSalesRankings(companyId, branchId, { ...toFilters(span), top }),
      enabled: on,
      retry: (count, error) => error?.code !== RANKINGS_TOO_LONG && count < 1,
      ...shared,
    })),
  });

  const pick = (results) => results.map((result) => result.data);
  const dataKey = (results) => results.map((result) => result.dataUpdatedAt).join(",");
  const branchKey = branchIds.join(",");
  const keys = [current, previous, trendResults, hours, previousHours, rankings].map(dataKey).join("|");

  return useMemo(() => {
    const overview = mergeOverviews(pick(current));
    const trendSource = trend ? mergeOverviews(pick(trendResults)) : overview;
    const rankingData = pick(rankings).filter(Boolean);
    return {
      overview,
      previous: mergeOverviews(pick(previous)),
      perBranch: branchIds.map((branchId, index) => ({
        branchId,
        current: current[index]?.data ?? null,
        previous: previous[index]?.data ?? null,
      })),
      trend: trendSource?.trend ?? [],
      trendFrom: trendSpan.from,
      trendTo: trendSpan.to,
      hourThrough: span.through,
      hours: mergeHours(pick(hours)),
      previousHours: mergeHours(pick(previousHours)),
      hourDay,
      hourComparisonDay,
      comparison,
      products: rankingData.length ? mergeRankingRows(rankingData.map((data) => data.products), TOP) : [],
      status: {
        kpis: statusOf([...current, ...previous]),
        current: statusOf(current),
        trend: statusOf(trend ? trendResults : current),
        hours: statusOf([...hours, ...previousHours]),
        rankings: statusOf(rankings),
        branches: statusOf([...current, ...previous]),
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the results arrays are new on every render; their data stamps are the real input
  }, [keys, branchKey, trend, trendSpan, span.through, hourDay, hourComparisonDay, comparison]);
}
