import { useEffect, useMemo, useState } from "react";
import AppLayout from "../../components/AppLayout";
import { EmptyState, LoadingState } from "../../shared/components/ui";
import { FillPage } from "../../shared/components/kit";
import { useI18n } from "../../i18n/I18nContext";
import { greetingFirstName } from "../../shared/utils/displayNames";
import { useCompany } from "../../features/companies/context/CompanyContext";
import { useBranch } from "../../features/branches/context/BranchContext";
import { useCompanyPermissions, useMyCompanies } from "../../features/companies/hooks/useCompanies";
import { isBranchEnterable, useMyBranches } from "../../features/branches/hooks/useBranches";
import { useCurrentUserProfile } from "../../features/auth/hooks/useCurrentUserProfile";
import { VatNumberMissingBanner } from "../../features/tax/components/VatNumberMissingBanner";
import { useNavAccess } from "../../components/sidebar/navAccess";
import { usePendingApprovalsCount } from "../../components/sidebar/useSidebarData";
import { ALL_BRANCHES, DashboardFilters } from "../../features/dashboard/components/DashboardFilters";
import { SalesKpis } from "../../features/dashboard/components/SalesKpis";
import { DailyChart, HourlyChart } from "../../features/dashboard/components/SalesCharts";
import { NeedsAttention } from "../../features/dashboard/components/NeedsAttention";
import { KitchenBlock } from "../../features/dashboard/components/KitchenBlock";
import { SalesTabs } from "../../features/dashboard/components/SalesTabs";
import { useDashboardSales } from "../../features/dashboard/hooks/useDashboardSales";
import { dashboardBlocks, hasAttentionSources } from "../../features/dashboard/utils/dashboardAccess";
import { companyNow, resolvePeriod } from "../../features/dashboard/utils/dashboardPeriods";

const TICK_MS = 60 * 1000;
// "Until now" moves in 5-minute steps, so the sales calls are not all repeated every minute.
const SALES_STEP_MS = 5 * 60 * 1000;
const CHART_HEIGHT = 170;

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);
  return now;
}

// Home dashboard on the kit. No page-level permission: every block is shown only to users who may open
// what it summarizes (see dashboardBlocks), and has its own loading / empty / error state. Days and hours
// are the company's (its time zone), never the browser's. Fits 1366x768 without a page scroll: the bottom
// row takes what is left and its blocks scroll or page inside.
export default function Dashboard({ onLogout }) {
  const { t, lang } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const access = useNavAccess();
  const permissionsQuery = useCompanyPermissions(currentCompanyId);
  const blocks = dashboardBlocks(access);
  const approvals = usePendingApprovalsCount(access);
  const { data: companies = [] } = useMyCompanies();
  const timeZone = companies.find((company) => company.companyId === currentCompanyId)?.timeZone || "Asia/Riyadh";
  const branchesQuery = useMyBranches(currentCompanyId);
  const branches = useMemo(() => (branchesQuery.data ?? []).filter(isBranchEnterable), [branchesQuery.data]);
  const profileQuery = useCurrentUserProfile();

  const [period, setPeriod] = useState("today");
  const [branchChoice, setBranchChoice] = useState(null);
  const branchValue = branchChoice ?? currentBranchId ?? branches[0]?.branchId ?? "";
  const scope = useMemo(
    () => (branchValue === ALL_BRANCHES ? branches : branches.filter((branch) => branch.branchId === branchValue)),
    [branchValue, branches],
  );
  const scopeIds = useMemo(() => scope.map((branch) => branch.branchId), [scope]);

  const now = useNow();
  const clock = companyNow(timeZone, new Date(Math.floor(now / SALES_STEP_MS) * SALES_STEP_MS));
  const span = useMemo(() => resolvePeriod(period, clock), [period, clock.date, clock.time]); // eslint-disable-line react-hooks/exhaustive-deps
  const sales = useDashboardSales(currentCompanyId, scopeIds, span, blocks.sales);

  const firstName = greetingFirstName(profileQuery.data?.displayName, lang);
  const hour = Number(companyNow(timeZone, new Date(now)).time.slice(0, 2));
  const greeting = firstName ? t(hour < 12 ? "dash.greeting.morning" : "dash.greeting.evening", { name: firstName }) : t("dash.welcome");

  const showAttention = hasAttentionSources(blocks) || approvals > 0;
  const bottom = [
    showAttention && (
      <NeedsAttention
        key="attention"
        companyId={currentCompanyId}
        branches={scope}
        blocks={blocks}
        approvals={approvals}
        perBranch={sales.perBranch}
        nowMs={now}
      />
    ),
    blocks.kitchen && <KitchenBlock key="kitchen" companyId={currentCompanyId} branches={scope} span={span} />,
    blocks.sales && <SalesTabs key="tabs" sales={sales} branches={scope} />,
  ].filter(Boolean);
  const columns = { 1: "lg:grid-cols-1", 2: "lg:grid-cols-2", 3: "lg:grid-cols-3" }[bottom.length] ?? "";

  let body;
  if (!currentCompanyId || (branchesQuery.isSuccess && branches.length === 0)) {
    body = <EmptyState title={t("salesOrders.companyBranchRequired.title")} message={t("salesOrders.companyBranchRequired.message")} />;
  } else if (permissionsQuery.isLoading || branchesQuery.isLoading) {
    body = <LoadingState label={t("salesOrders.loading")} />;
  } else if (!blocks.sales && bottom.length === 0) {
    body = <EmptyState title={t("dash.noBlocks.title")} message={t("dash.noBlocks.message")} />;
  } else {
    body = (
      <>
        {blocks.sales && <SalesKpis sales={sales} span={span} />}
        {blocks.sales && (
          <div className="grid gap-3 lg:grid-cols-5">
            <div className="min-w-0 lg:col-span-3"><HourlyChart sales={sales} height={CHART_HEIGHT} /></div>
            <div className="min-w-0 lg:col-span-2"><DailyChart sales={sales} height={CHART_HEIGHT} /></div>
          </div>
        )}
        {bottom.length > 0 && <div className={`kit-fill-body grid gap-3 ${columns}`} data-testid="dash-bottom">{bottom}</div>}
      </>
    );
  }

  return (
    <AppLayout onLogout={onLogout} kit fill>
      <FillPage className="gap-3">
        <VatNumberMissingBanner companyId={currentCompanyId} />
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="truncate text-xl font-bold text-ink">{greeting}</h1>
          {currentCompanyId && branches.length > 0 && (
            <DashboardFilters
              branches={branches}
              branchId={branchValue}
              onBranchChange={setBranchChoice}
              period={period}
              onPeriodChange={setPeriod}
            />
          )}
        </header>
        {body}
      </FillPage>
    </AppLayout>
  );
}
