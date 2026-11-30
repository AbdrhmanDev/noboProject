import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppLayout from "../../components/AppLayout";
import { EmptyState, ErrorState, LoadingState } from "../../shared/components/ui";
import { useI18n } from "../../i18n/I18nContext";
import { formatMoney } from "../../shared/utils/formatters";
import { greetingFirstName } from "../../shared/utils/displayNames";
import { useCompany } from "../../features/companies/context/CompanyContext";
import { useBranch } from "../../features/branches/context/BranchContext";
import { useHasPermission } from "../../features/companies/hooks/useCompanies";
import { VatNumberMissingBanner } from "../../features/tax/components/VatNumberMissingBanner";
import { ComplianceAlertBanner } from "../../features/compliance-monitoring/components/ComplianceAlertBanner";
import { COMPLIANCE_MANAGE_PERMISSION } from "../../features/authorization/constants/applicationPermissions";
import { useSalesOrders, useSalesOverview } from "../../features/sales/hooks/useSalesOrders";
import { useSalesRankings } from "../../features/sales/hooks/useSalesRankings";
import { presetDateRange } from "../../features/sales/utils/dateRangePresets";
import { previousPeriod } from "../../features/sales/utils/salesRankings";
import { useInventoryLocations, useInventoryLocationStock } from "../../features/inventory/hooks/useInventory";
import { useCurrentUserProfile } from "../../features/auth/hooks/useCurrentUserProfile";
import { useMyBranches } from "../../features/branches/hooks/useBranches";
import {
  AlertsPanel,
  CategoryBars,
  DashboardCard,
  RecentOrders,
  SalesHero,
  StatsList,
} from "../../features/dashboard/components/DashboardWidgets";
import { ROUTES, salesOrderDetailsPath } from "../../utils/routes";
import { SALES_ORDERS_VIEW_PERMISSION } from "../../features/authorization/constants/applicationPermissions";

const INVENTORY_VIEW_PERMISSION = "Inventory.View";
const PERIODS = ["today", "last7", "last30"];
const RECENT_ORDERS_FILTERS = { pageNumber: 1, pageSize: 5 };

// Items at zero / negative on hand at the branch's default inventory location (or its first active
// one). Null when the user lacks Inventory.View or the branch has no locations -- the alert is then
// simply left out, as it's a bonus on the home page.
function useOutOfStockCount(companyId, branchId) {
  const permissionQuery = useHasPermission(companyId, INVENTORY_VIEW_PERMISSION);
  const canView = Boolean(companyId) && Boolean(branchId) && permissionQuery.hasPermission;
  const locationsQuery = useInventoryLocations(companyId, branchId, {}, canView);
  const locations = useMemo(
    () => (locationsQuery.data ?? []).filter((location) => location.status !== "Suspended"),
    [locationsQuery.data],
  );
  const locationId = locations.find((location) => location.isDefault)?.inventoryLocationId || locations[0]?.inventoryLocationId || "";
  const stockQuery = useInventoryLocationStock(companyId, branchId, locationId, canView && Boolean(locationId));
  if (!canView || !locationId || !stockQuery.data) return null;
  return (stockQuery.data.items ?? []).filter((item) => Number(item.quantityOnHand) <= 0).length;
}

const draftCount = (overview) => overview?.statusBreakdown?.find((entry) => entry.status === "Draft")?.orderCount ?? 0;

// Isolated (LRI…PDI) so a Latin amount + currency keeps its order inside RTL text.
const isolate = (text) => `⁦${text}⁩`;

// Home dashboard: greeting with the current branch, period switch, period sales as the headline with
// its trend against the previous period of the same length, the other figures beside it, then sales
// by category, latest orders and what needs attention. Everything comes from the existing sales
// overview / rankings / orders / inventory endpoints.
export default function Dashboard({ onLogout }) {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const [period, setPeriod] = useState("last7");
  const profileQuery = useCurrentUserProfile();
  const firstName = greetingFirstName(profileQuery.data?.displayName, lang);
  const { data: branches = [] } = useMyBranches(currentCompanyId);
  const branchName = branches.find((branch) => branch.branchId === currentBranchId)?.name;
  const greeting = firstName
    ? t(new Date().getHours() < 12 ? "dash.greeting.morning" : "dash.greeting.evening", { name: firstName })
    : t("dash.welcome");

  const permissionQuery = useHasPermission(currentCompanyId, SALES_ORDERS_VIEW_PERMISSION);
  // ZATCA monitoring (M2): the dashboard banner is for Compliance.Manage users only.
  const canManageCompliance = useHasPermission(currentCompanyId, COMPLIANCE_MANAGE_PERMISSION).hasPermission;
  const canQuery =
    Boolean(currentCompanyId) && Boolean(currentBranchId) && !permissionQuery.isLoading && permissionQuery.hasPermission;

  const range = useMemo(() => presetDateRange(period), [period]);
  const previousRange = useMemo(() => previousPeriod(range), [range]);
  // A single day has one trend point, so "today" charts the last 7 days instead.
  const trendRange = useMemo(() => (period === "today" ? presetDateRange("last7") : range), [period, range]);
  const previousTrendRange = useMemo(() => previousPeriod(trendRange), [trendRange]);

  const overviewQuery = useSalesOverview(currentCompanyId, currentBranchId, range, canQuery);
  const previousQuery = useSalesOverview(currentCompanyId, currentBranchId, previousRange ?? {}, canQuery && Boolean(previousRange));
  const trendQuery = useSalesOverview(currentCompanyId, currentBranchId, trendRange, canQuery && period === "today");
  const previousTrendQuery = useSalesOverview(
    currentCompanyId,
    currentBranchId,
    previousTrendRange ?? {},
    canQuery && period === "today" && Boolean(previousTrendRange),
  );
  const recentOrdersQuery = useSalesOrders(currentCompanyId, currentBranchId, RECENT_ORDERS_FILTERS, canQuery);
  const rankingsQuery = useSalesRankings(
    currentCompanyId,
    currentBranchId,
    range,
    {
      walkInCustomer: t("salesOrders.overview.rankings.walkIn"),
      unknownSalesperson: (userId) => t("salesOrders.overview.rankings.unknownUser", { id: userId.slice(0, 6) }),
      uncategorized: t("salesOrders.overview.rankings.uncategorized"),
    },
    canQuery && Boolean(overviewQuery.data?.orderCount),
  );
  const outOfStock = useOutOfStockCount(currentCompanyId, currentBranchId);

  const overview = overviewQuery.data;
  const previous = previousQuery.data;
  const currencyCode = overview?.currencyCode;
  const money = (amount) => (currencyCode ? formatMoney(amount, currencyCode, 2) : Math.round(amount).toLocaleString("en-US"));
  const trend = period === "today" ? trendQuery.data?.trend : overview?.trend;
  const previousTrend = period === "today" ? previousTrendQuery.data?.trend : previous?.trend;

  const ordersPath = `${ROUTES.SALES}?tab=orders`;
  const alerts = [
    outOfStock > 0 && {
      key: "stock",
      tone: "danger",
      text: t("dash.alert.outOfStock", { count: outOfStock }),
      onOpen: () => navigate(ROUTES.INVENTORY),
    },
    overview?.outstandingAmount > 0 && {
      key: "outstanding",
      tone: "warning",
      // Isolated (LRI…PDI) so the Latin amount + currency keeps its order inside RTL text.
      text: t("dash.alert.outstanding", { amount: isolate(money(overview.outstandingAmount)) }),
      onOpen: () => navigate(ordersPath),
    },
    draftCount(overview) > 0 && {
      key: "drafts",
      tone: "info",
      text: t("dash.alert.drafts", { count: draftCount(overview) }),
      onOpen: () => navigate(ordersPath),
    },
  ].filter(Boolean);

  return (
    <AppLayout onLogout={onLogout} activePath={ROUTES.DASHBOARD}>
      {!currentCompanyId || !currentBranchId ? (
        <EmptyState title={t("salesOrders.companyBranchRequired.title")} message={t("salesOrders.companyBranchRequired.message")} />
      ) : permissionQuery.isLoading ? (
        <LoadingState label={t("salesOrders.loading")} />
      ) : !permissionQuery.hasPermission ? (
        <ErrorState title={t("salesOrders.permissionRequired.title")} message={t("salesOrders.permissionRequired.message")} />
      ) : (
        <div className="space-y-3.5">
          <VatNumberMissingBanner companyId={currentCompanyId} />
          <ComplianceAlertBanner companyId={currentCompanyId} enabled={canManageCompliance} />
          {/* Greeting + period */}
          <header className="flex flex-wrap items-end justify-between gap-3 pb-1">
            <div className="min-w-0">
              <h1 className="dash-display text-[28px] font-black leading-tight text-ink">{greeting}</h1>
              {branchName && (
                <p className="mt-0.5 text-sm font-semibold text-subtle">
                  {t("dash.branch")}: <bdi className="font-bold text-muted">{branchName}</bdi>
                </p>
              )}
            </div>
            <div className="flex gap-1 rounded-[14px] border border-line bg-surface p-1" role="group" aria-label={t("dash.period")}>
              {PERIODS.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setPeriod(value)}
                  aria-pressed={period === value}
                  // The selected text colour is inline: GlobalStyle's light-theme `button` colour
                  // rule would otherwise turn it dark on the dark background.
                  style={period === value ? { color: "var(--nobo-canvas)" } : undefined}
                  className={`min-h-11 rounded-[10px] px-4 text-[15px] font-bold transition ${
                    period === value ? "bg-ink" : "text-muted hover:bg-hover hover:text-ink"
                  }`}
                >
                  {t(`salesOrders.overview.dateRange.${value}`)}
                </button>
              ))}
            </div>
          </header>

          {overviewQuery.isError ? (
            <ErrorState title={t("salesOrders.error.title")} message={overviewQuery.error?.message || t("salesOrders.error.message")} />
          ) : overviewQuery.isLoading || !overview ? (
            <LoadingState label={t("salesOrders.loading")} />
          ) : (
            <>
              {/* Sales headline + the other figures */}
              <div className="grid gap-3.5 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]">
                <SalesHero
                  label={t("salesOrders.overview.kpi.salesAmount")}
                  value={money(overview.payableAmount)}
                  current={overview.payableAmount}
                  previous={previous?.payableAmount}
                  previousLabel={previous ? isolate(money(previous.payableAmount)) : null}
                  trend={trend}
                  previousTrend={previousTrend}
                  currencyCode={currencyCode}
                  trendLoading={period === "today" && trendQuery.isLoading}
                />
                <StatsList
                  items={[
                    {
                      label: t("salesOrders.overview.kpi.orders"),
                      value: overview.orderCount.toLocaleString("en-US"),
                      current: overview.orderCount,
                      previous: previous?.orderCount,
                    },
                    {
                      label: t("salesOrders.overview.kpi.averageOrderValue"),
                      value: money(overview.averageOrderValue),
                      current: overview.averageOrderValue,
                      previous: previous?.averageOrderValue,
                    },
                    {
                      label: t("salesOrders.overview.kpi.outstanding"),
                      value: money(overview.outstandingAmount),
                      current: overview.outstandingAmount,
                      previous: previous?.outstandingAmount,
                      upIsGood: false,
                    },
                  ]}
                />
              </div>

              {/* Categories, latest orders, what needs attention */}
              <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                <DashboardCard title={t("salesOrders.overview.rankings.byCategory")}>
                  {overview.orderCount === 0 ? (
                    <p className="py-10 text-center text-sm text-subtle">{t("salesOrders.overview.rankings.empty")}</p>
                  ) : rankingsQuery.isLoading ? (
                    <LoadingState label={t("salesOrders.overview.rankings.loading")} rows={4} />
                  ) : rankingsQuery.isError || !rankingsQuery.data ? (
                    <p className="py-10 text-center text-sm text-subtle">{t("salesOrders.overview.rankings.error")}</p>
                  ) : (
                    <CategoryBars rows={rankingsQuery.data.categories} />
                  )}
                </DashboardCard>
                <DashboardCard
                  title={t("dash.recentOrders")}
                  action={
                    <button
                      type="button"
                      onClick={() => navigate(ordersPath)}
                      // Inline colour: GlobalStyle's light-theme `button` rule would override text-accent.
                      style={{ color: "var(--color-accent)" }}
                      className="min-h-11 px-1 text-sm font-bold hover:underline"
                    >
                      {t("dash.viewAll")}
                    </button>
                  }
                >
                  <RecentOrders query={recentOrdersQuery} onOpenOrder={(id) => navigate(salesOrderDetailsPath(id))} />
                </DashboardCard>
                <DashboardCard title={t("dash.needsAttention")} className="md:col-span-2 xl:col-span-1">
                  <AlertsPanel alerts={alerts} />
                </DashboardCard>
              </div>
            </>
          )}
        </div>
      )}
    </AppLayout>
  );
}
