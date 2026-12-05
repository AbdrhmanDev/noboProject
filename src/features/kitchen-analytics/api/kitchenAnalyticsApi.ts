import { httpClient } from "../../../shared/api/httpClient";

// KDS Phase 3. Mirrors Nobo.Application.Kitchen.Analytics.KitchenAnalyticsResult (times in seconds).
export type KitchenKpis = {
  tickets: number;
  cancelled: number;
  reachedReady: number;
  avgTotalSeconds: number | null;
  p50TotalSeconds: number | null;
  p90TotalSeconds: number | null;
  onTime: number;
  late: number;
  onTimeRate: number | null;
  recalled: number;
  recallRate: number | null;
  avgWaitSeconds: number | null;
  avgCookSeconds: number | null;
  served: number;
  avgHandoffSeconds: number | null;
};

export type KitchenHeatCell = { dayOfWeek: number; hour: number; tickets: number; p50TotalSeconds: number | null };

export type KitchenStationStats = {
  kitchenStationId: string;
  name: string;
  tickets: number;
  reachedReady: number;
  p50TotalSeconds: number | null;
  p90TotalSeconds: number | null;
  avgWaitSeconds: number | null;
  avgCookSeconds: number | null;
  onTimeRate: number | null;
  recallRate: number | null;
  targetMinutes: number;
  suggestedTargetMinutes: number | null;
  /** reached Ready and not left open too long: the base of the times and the on-time rate */
  timedTickets: number;
};

export type KitchenItemStats = {
  productVariantId: string;
  productName: string;
  variantName: string;
  quantity: number;
  tickets: number;
  avgTotalSeconds: number | null;
  timedTickets: number;
};

export type KitchenDayStats = { date: string; tickets: number; late: number; onTimeRate: number | null; p50TotalSeconds: number | null };

export type KitchenStaffStats = { userId: string; name: string; started: number; markedReady: number; avgCookSeconds: number | null };

export type KitchenAnalytics = {
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
  timeZone: string;
  kpis: KitchenKpis;
  previousKpis: KitchenKpis;
  heatmap: KitchenHeatCell[];
  stations: KitchenStationStats[];
  mostOrdered: KitchenItemStats[];
  slowest: KitchenItemStats[];
  itemTickets: number;
  daily: KitchenDayStats[];
  staff: { users: KitchenStaffStats[] | null; hiddenReason: string | null; basedOnEvents: number };
  dataQuality: {
    readyEvents: number;
    burstReadyEvents: number;
    burstRate: number | null;
    tickets: number;
    notStartedByDayEnd: number;
    notStartedRate: number | null;
    startedAndReadyWithin10s: number;
    startedAndReadyWithin10sRate: number | null;
    /** created -> first Ready over 180 min or on a later local day: counted, but left out of every time */
    leftOpenTooLong: number;
    leftOpenTooLongRate: number | null;
  };
  insights: { key: string; params: Record<string, string> }[];
};

export type KitchenAnalyticsFilters = {
  from: string;
  to: string;
  kitchenStationId?: string;
  fulfillmentType?: string;
};

export async function getKitchenAnalytics(companyId: string, branchId: string, filters: KitchenAnalyticsFilters) {
  const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
  const response = await httpClient.get<KitchenAnalytics>(
    `/api/companies/${companyId}/branches/${branchId}/kitchen/analytics`,
    { params },
  );
  return response.data;
}
