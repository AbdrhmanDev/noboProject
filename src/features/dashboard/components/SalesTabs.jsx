import { useI18n } from "../../../i18n/I18nContext";
import { ChartCard, CompactTable, Notebook, percentChange } from "../../../shared/components/kit";
import { moneyFormatter } from "../utils/dashboardFormat";

const change = (current, previous) => {
  const value = percentChange(current, previous);
  return value === null ? "—" : `${value > 0 ? "+" : ""}${value.toFixed(1)}%`;
};

// Products (top 10 by amount), payment methods (net of refunds made in the period) and -- with several
// branches in scope -- each branch's net sales against its own comparison period.
export function SalesTabs({ sales, branches, height = "fill" }) {
  const { t } = useI18n();
  const money = moneyFormatter(sales.overview?.currencyCode);
  const names = new Map(branches.map((branch) => [branch.branchId, branch.name]));

  const tabs = [
    {
      id: "products",
      label: t("dash.tab.products"),
      content: (
        <CompactTable
          label={t("dash.tab.products")}
          rows={sales.products}
          status={sales.status.rankings}
          getRowKey={(row) => row.key}
          emptyMessage={t("dash.chart.empty")}
          pageSize={5}
          columns={[
            { key: "name", header: t("dash.col.product"), render: (row) => <bdi title={row.label ?? row.key}>{row.label ?? row.key}</bdi> },
            { key: "qty", header: t("dash.col.qty"), numeric: true, render: (row) => Number(row.quantity).toLocaleString("en-US", { maximumFractionDigits: 3 }) },
            { key: "amount", header: t("dash.col.amount"), numeric: true, render: (row) => money(row.amount) },
          ]}
        />
      ),
    },
    {
      id: "payments",
      label: t("dash.tab.payments"),
      content: (
        <CompactTable
          label={t("dash.tab.payments")}
          rows={sales.overview?.paymentMethodBreakdown ?? []}
          status={sales.status.current}
          getRowKey={(row) => row.paymentMethodId}
          emptyMessage={t("dash.chart.empty")}
          pageSize={5}
          columns={[
            { key: "method", header: t("dash.col.method"), render: (row) => <bdi>{row.paymentMethodName}</bdi> },
            { key: "count", header: t("dash.col.transactions"), numeric: true, render: (row) => row.transactionCount },
            { key: "net", header: t("dash.col.net"), numeric: true, render: (row) => money(row.netAmount) },
          ]}
        />
      ),
    },
  ];
  if (branches.length > 1) {
    tabs.push({
      id: "branches",
      label: t("dash.tab.branches"),
      content: (
        <CompactTable
          label={t("dash.tab.branches")}
          rows={sales.perBranch.filter((entry) => entry.current)}
          status={sales.status.branches}
          getRowKey={(row) => row.branchId}
          pageSize={5}
          columns={[
            { key: "branch", header: t("dash.col.branch"), render: (row) => <bdi>{names.get(row.branchId) ?? row.branchId}</bdi> },
            { key: "net", header: t("dash.col.net"), numeric: true, render: (row) => money(row.current.netSalesAmount) },
            { key: "change", header: t("dash.col.change"), numeric: true, render: (row) => change(row.current.netSalesAmount, row.previous?.netSalesAmount) },
          ]}
        />
      ),
    });
  }

  return (
    <ChartCard title={t("dash.tabs.title")} height={height}>
      <Notebook tabs={tabs} label={t("dash.tabs.title")} />
    </ChartCard>
  );
}
