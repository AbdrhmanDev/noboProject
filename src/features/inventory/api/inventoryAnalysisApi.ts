import { useQuery } from "@tanstack/react-query";
import { httpClient } from "../../../shared/api/httpClient";

// Inventory Phase 2, step 5: usage variance, waste, price variance, count history and transfers in transit.

export type UsageVarianceLine = {
  inventoryItemId: string;
  code: string;
  name: string;
  unitSymbol: string;
  categoryName: string | null;
  openingCountNumber: number;
  openingCountedAtUtc: string;
  closingCountedAtUtc: string;
  openingQuantity: number;
  received: number;
  transferredIn: number;
  transferredOut: number;
  returned: number;
  closingQuantity: number;
  actualUsage: number;
  theoreticalUsage: number;
  wasteQuantity: number;
  manualAdjustmentUsage: number;
  unexplainedQuantity: number;
  theoreticalValue: number;
  wasteValue: number;
  manualAdjustmentValue: number;
  unexplainedValue: number;
};

export type UsageVariance = {
  countId: string;
  countNumber: number;
  inventoryLocationId: string;
  lines: UsageVarianceLine[];
  categories: { categoryName: string | null; theoreticalValue: number; wasteValue: number; manualAdjustmentValue: number; unexplainedValue: number }[];
  theoreticalValue: number;
  wasteValue: number;
  manualAdjustmentValue: number;
  unexplainedValue: number;
  notComparable: { inventoryItemId: string; code: string; name: string; why: "NoEarlierCount" | "NotCountedInClosing" }[];
};

export type WasteRow = { day: string; source: string; reference: string | null; productVariantId: string | null; productName: string | null; inventoryItemId: string; code: string; name: string; unitSymbol: string; quantity: number; value: number; voidReason?: string | null; writeOffStatus?: "Pending" | "WrittenOff" | null;
  recordedByName?: string | null; approvedByName?: string | null; costMissing?: boolean };
export type WasteReport = { fromDay: string; toDay: string; totalValue: number; bySource: Record<string, number>; rows: WasteRow[]; pendingWriteOffValue?: number };

export type PriceVarianceLine = { receivedAtUtc: string; branchId: string; goodsReceiptNumber: number; inventoryItemId: string; code: string; name: string; unitSymbol: string; quantity: number; unitCost: number; standardCost: number; variancePerUnit: number; variance: number };
export type PriceVariance = { fromDay: string; toDay: string; totalVariance: number; linesWithoutStandardCost: number; items: { inventoryItemId: string; code: string; name: string; quantity: number; variance: number }[]; lines: PriceVarianceLine[] };

export type CountHistoryRow = {
  countId: string;
  number: number;
  inventoryLocationId: string;
  postedAtUtc: string;
  lineCount: number;
  countedCount: number;
  skippedCount: number;
  varianceLineCount: number;
  overThresholdCount: number;
  gainValue: number;
  lossValue: number;
  netValue: number;
  topVariances: { inventoryItemId: string; code: string; name: string; quantityDelta: number; valueDelta: number }[];
};

export type InTransitRow = { transferId: string; number: number; direction: "Outgoing" | "Incoming"; sourceBranchName: string; destinationBranchName: string; sentAtUtc: string; ageHours: number; isOverdue: boolean; lineCount: number; sentValue: number | null };
export type InTransit = { transitAlertHours: number; totalValue: number | null; rows: InTransitRow[] };

const branch = (companyId: string, branchId: string) => `/api/companies/${companyId}/branches/${branchId}/inventory/reports`;
const period = (from?: string, to?: string) => ({ ...(from ? { from } : {}), ...(to ? { to } : {}) });

export const inventoryAnalysisApi = {
  usageVariance: async (companyId: string, branchId: string, count: string) =>
    (await httpClient.get<UsageVariance>(`${branch(companyId, branchId)}/usage-variance`, { params: { count } })).data,
  waste: async (companyId: string, branchId: string, from?: string, to?: string) =>
    (await httpClient.get<WasteReport>(`${branch(companyId, branchId)}/waste`, { params: period(from, to) })).data,
  counts: async (companyId: string, branchId: string, from?: string, to?: string) =>
    (await httpClient.get<CountHistoryRow[]>(`${branch(companyId, branchId)}/counts`, { params: period(from, to) })).data,
  inTransit: async (companyId: string, branchId: string) => (await httpClient.get<InTransit>(`${branch(companyId, branchId)}/in-transit`)).data,
  priceVariance: async (companyId: string, branchId: string | null, from?: string, to?: string) =>
    (await httpClient.get<PriceVariance>(`/api/companies/${companyId}/inventory/reports/price-variance`, { params: { ...period(from, to), ...(branchId ? { branchId } : {}) } })).data,
};

const ready = (...values: unknown[]) => values.every(Boolean);

export const useUsageVariance = (companyId?: string | null, branchId?: string | null, count?: string | null) =>
  useQuery({
    queryKey: ["inventory", companyId || "", branchId || "", "report-usage", count || ""],
    queryFn: () => inventoryAnalysisApi.usageVariance(companyId as string, branchId as string, count as string),
    enabled: ready(companyId, branchId, count),
  });

export const useWasteReport = (companyId?: string | null, branchId?: string | null, from?: string, to?: string) =>
  useQuery({
    queryKey: ["inventory", companyId || "", branchId || "", "report-waste", from || "", to || ""],
    queryFn: () => inventoryAnalysisApi.waste(companyId as string, branchId as string, from, to),
    enabled: ready(companyId, branchId),
  });

export const useCountHistory = (companyId?: string | null, branchId?: string | null, from?: string, to?: string) =>
  useQuery({
    queryKey: ["inventory", companyId || "", branchId || "", "report-counts", from || "", to || ""],
    queryFn: () => inventoryAnalysisApi.counts(companyId as string, branchId as string, from, to),
    enabled: ready(companyId, branchId),
  });

export const useInTransit = (companyId?: string | null, branchId?: string | null) =>
  useQuery({
    queryKey: ["inventory", companyId || "", branchId || "", "report-in-transit"],
    queryFn: () => inventoryAnalysisApi.inTransit(companyId as string, branchId as string),
    enabled: ready(companyId, branchId),
  });

export const usePriceVariance = (companyId?: string | null, branchId?: string | null, from?: string, to?: string) =>
  useQuery({
    queryKey: ["inventory", companyId || "", "report-price", branchId || "all", from || "", to || ""],
    queryFn: () => inventoryAnalysisApi.priceVariance(companyId as string, branchId ?? null, from, to),
    enabled: ready(companyId),
  });
