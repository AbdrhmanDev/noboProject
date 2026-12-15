import { Link } from "react-router-dom";
import { useQueries } from "@tanstack/react-query";
import { useI18n } from "../../../i18n/I18nContext";
import { ChartCard, CompactTable, percentChange } from "../../../shared/components/kit";
import { getKitchenAnalytics } from "../../kitchen-analytics/api/kitchenAnalyticsApi";
import { insightText, minutes, percent } from "../../kitchen-analytics/utils/analyticsFormat";
import { ROUTES } from "../../../utils/routes";
import { statusOf } from "../hooks/useDashboardSales";

function Figure({ label, value, change, goodWhenUp = true }) {
  const good = change == null || Math.abs(change) < 0.05 ? null : (change > 0) === goodWhenUp;
  // The label, the value and the change share one start edge. Only the numbers are isolated as LTR, on an inline
  // span: a block with dir="ltr" would align itself to the LEFT in RTL and sit under the neighbouring label.
  return (
    <div className="min-w-0 text-start" data-figure={label}>
      <div className="truncate text-xs font-bold text-muted">{label}</div>
      <div className="text-lg font-bold text-ink">
        <span className="kit-num" dir="ltr" data-figure-value>{value}</span>
      </div>
      {change != null && (
        <div className={`text-xs ${good === null ? "text-subtle" : good ? "text-success" : "text-danger"}`}>
          <span className="kit-num" dir="ltr">{`${change > 0 ? "+" : ""}${change.toFixed(1)}%`}</span>
        </div>
      )}
    </div>
  );
}

// The kitchen in the period, from GET kitchen/analytics (the Kitchen analytics page's own numbers): tickets,
// on time, median time and late, against the analytics' own previous period, plus its first insight. With
// several branches, one row per branch. Shown only with the kitchen.analytics flag, Kitchen.Analytics and the
// kitchen entitlement (the page's own rule).
export function KitchenBlock({ companyId, branches, span, height = "fill" }) {
  const { t } = useI18n();
  const filters = { from: span.from, to: span.to };
  const results = useQueries({
    queries: branches.map((branch) => ({
      queryKey: ["kitchen-analytics", companyId || "", branch.branchId, filters],
      queryFn: () => getKitchenAnalytics(companyId, branch.branchId, filters),
      enabled: Boolean(companyId),
      staleTime: 5 * 60 * 1000,
    })),
  });
  const status = statusOf(results);
  const action = (
    <Link to={ROUTES.KITCHEN_ANALYTICS} className="font-bold text-accent hover:underline">{t("dash.kitchen.open")}</Link>
  );

  if (branches.length > 1) {
    const rows = branches.map((branch, index) => ({ branch, kpis: results[index]?.data?.kpis }));
    return (
      <ChartCard title={t("dash.kitchen.title")} actions={action} height={height} status={status}>
        <CompactTable
          label={t("dash.kitchen.title")}
          rows={rows.filter((row) => row.kpis)}
          getRowKey={(row) => row.branch.branchId}
          emptyMessage={t("dash.kitchen.empty")}
          pageSize={6}
          columns={[
            { key: "branch", header: t("dash.col.branch"), render: (row) => <bdi>{row.branch.name}</bdi> },
            { key: "tickets", header: t("dash.kitchen.tickets"), numeric: true, render: (row) => row.kpis.tickets },
            { key: "onTime", header: t("dash.kitchen.onTime"), numeric: true, render: (row) => percent(row.kpis.onTimeRate) },
            { key: "median", header: t("dash.kitchen.median"), numeric: true, render: (row) => minutes(row.kpis.p50TotalSeconds) },
          ]}
        />
      </ChartCard>
    );
  }

  const data = results[0]?.data;
  const k = data?.kpis;
  const p = data?.previousKpis;
  const empty = status === "ready" && (!k || k.tickets === 0);
  const insight = data?.insights?.[0];
  return (
    <ChartCard title={t("dash.kitchen.title")} actions={action} height={height} status={empty ? "empty" : status} emptyMessage={t("dash.kitchen.empty")}>
      {k && (
        <div data-testid="dash-kitchen">
          <div className="grid grid-cols-2 gap-x-3 gap-y-2">
            <Figure label={t("dash.kitchen.tickets")} value={k.tickets} change={percentChange(k.tickets, p?.tickets)} />
            <Figure
              label={t("dash.kitchen.onTime")}
              value={percent(k.onTimeRate)}
              change={k.onTimeRate != null && p?.onTimeRate != null ? percentChange(k.onTimeRate, p.onTimeRate) : null}
            />
            <Figure
              label={t("dash.kitchen.median")}
              value={minutes(k.p50TotalSeconds)}
              change={k.p50TotalSeconds != null ? percentChange(k.p50TotalSeconds, p?.p50TotalSeconds) : null}
              goodWhenUp={false}
            />
            <Figure label={t("dash.kitchen.late")} value={k.late} change={percentChange(k.late, p?.late)} goodWhenUp={false} />
          </div>
          {insight && <p className="mt-2 border-t border-line pt-2 text-xs text-muted">{insightText(insight, t)}</p>}
        </div>
      )}
    </ChartCard>
  );
}
