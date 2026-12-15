import { useI18n } from "../../../i18n/I18nContext";
import { KpiTile } from "../../../shared/components/kit";
import { comparisonLabel } from "../utils/dashboardPeriods";
import { moneyFormatter } from "../utils/dashboardFormat";

// Net sales (VAT included, refunds made in the period taken off; the figure without VAT on hover), orders,
// average order (what the orders came to, before refunds) and refunds -- each against the same weekdays of an earlier week, cut at the same time.
export function SalesKpis({ sales, span }) {
  const { t, lang } = useI18n();
  const { overview, previous } = sales;
  const money = moneyFormatter(overview?.currencyCode ?? previous?.currencyCode);
  const status = sales.status.current;
  const label = comparisonLabel(sales.comparison, span, lang, t);
  // Nothing sold in the comparison period: say so instead of a bare dash (refunds: no refunds to compare).
  const noSales = t("dash.compare.noSales");
  const delta = (current, before, goodWhenUp = true, noComparisonLabel = noSales) =>
    previous ? { current, previous: before, goodWhenUp, label, noComparisonLabel } : undefined;
  const net = overview?.netSalesAmount ?? 0;
  const orders = overview?.orderCount ?? 0;

  return (
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-4" data-testid="dash-kpis">
      <KpiTile
        label={t("dash.kpi.netSales")}
        value={money(net)}
        title={t("dash.kpi.netSalesExcludingTax", { amount: money(overview?.netSalesAmountExcludingTax ?? 0) })}
        delta={delta(net, previous?.netSalesAmount)}
        status={status}
      />
      <KpiTile label={t("dash.kpi.orders")} value={orders.toLocaleString("en-US")} delta={delta(orders, previous?.orderCount)} status={status} />
      <KpiTile label={t("dash.kpi.average")} value={money(overview?.averageOrderValue ?? 0)} delta={delta(overview?.averageOrderValue ?? 0, previous?.averageOrderValue)} status={status} />
      <KpiTile
        label={t("dash.kpi.refunds")}
        value={money(overview?.refundedAmount ?? 0)}
        delta={delta(overview?.refundedAmount ?? 0, previous?.refundedAmount, false, t("dash.compare.noRefunds"))}
        status={status}
      />
    </div>
  );
}
