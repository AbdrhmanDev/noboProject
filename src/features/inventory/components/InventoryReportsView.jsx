import { useMemo, useState } from "react";
import { useI18n } from "../../../i18n/I18nContext";
import { CompactTable, ControlPanel, FieldInput, KpiTile, ListView, StatusBadge, formatNumber } from "../../../shared/components/kit";
import { useFoodCost, useRecipeCosts } from "../api/inventoryPhase1Api";
import { CountHistoryReport, InTransitReport, PriceVarianceReport, UsageVarianceReport, WasteReport } from "./InventoryAnalysisReports";
import { businessDaysAgo } from "../../../shared/utils/businessDay";
import { CsvButton } from "../../../shared/components/CsvButton";

const num = (value, digits = 2) => (value === null || value === undefined ? "—" : formatNumber(Number(value), digits));
const percent = (value) => (value === null || value === undefined ? "—" : `${formatNumber(Number(value), 2)}%`);

function Missing({ count }) {
  const { t } = useI18n();
  return <StatusBadge tone="warning">{count ? t("inventory.phase1.costMissing.count", { count }) : t("inventory.phase1.costMissing")}</StatusBadge>;
}

// Recipe cost per product (location average, else standard cost, else flagged) and theoretical food cost % on the
// price without VAT; modifier options with their cost change below. A row shows its components.
function RecipeCostReport({ companyId, branchId, currencyCode }) {
  const { t } = useI18n();
  const query = useRecipeCosts(companyId, branchId);
  const [openId, setOpenId] = useState(null);
  const variants = query.data?.variants ?? [];
  const open = variants.find((variant) => variant.productVariantId === openId);
  const money = currencyCode ? ` (${currencyCode})` : "";

  const componentColumns = [
    { key: "item", header: t("inventory.stock.col.item"), render: (row) => `${row.code} · ${row.name}` },
    { key: "net", header: t("inventory.yield.net"), numeric: true, render: (row) => `${num(row.netQuantity ?? row.quantity, 3)} ${row.unitSymbol}` },
    { key: "yield", header: t("inventory.yield.label"), numeric: true, render: (row) => percent(row.yieldPercent ?? 100) },
    { key: "qty", header: t("inventory.yield.gross"), numeric: true, render: (row) => <b>{`${num(row.quantity, 6)} ${row.unitSymbol}`}</b> },
    { key: "unitCost", header: t("inventory.phase1.col.unitCost"), numeric: true, render: (row) => num(row.unitCost, 4) },
    { key: "source", header: t("inventory.phase1.col.source"), render: (row) => (row.costSource === "Missing" ? <Missing /> : t(`inventory.phase1.costSource.${row.costSource}`)) },
    { key: "cost", header: t("inventory.phase1.col.cost"), numeric: true, render: (row) => num(row.cost, 4) },
  ];

  const variantColumns = [
    { key: "product", header: t("inventory.phase1.col.product"), value: (row) => row.productName, render: (row) => <span className="font-bold">{row.productName}</span> },
    { key: "variant", header: t("inventory.phase1.col.variant"), value: (row) => row.variantName, render: (row) => <span className="text-muted">{row.variantName}</span> },
          { key: "price", header: `${t("inventory.phase1.col.price")}${money}`, type: "currency", value: (row) => row.price },
          { key: "net", header: `${t("inventory.phase1.col.netPrice")}${money}`, type: "currency", value: (row) => row.netPrice },
          {
            key: "cost",
            header: `${t("inventory.phase1.recipeCost")}${money}`,
            type: "currency",
            fractionDigits: 4,
            value: (row) => row.recipeCost,
            render: (row) => (row.costMissing ? <Missing /> : num(row.recipeCost, 4)),
          },
    { key: "percent", header: t("inventory.phase1.foodCostPercent"), value: (row) => row.foodCostPercent ?? "", render: (row) => <span className="kit-num font-bold" dir="ltr">{percent(row.foodCostPercent)}</span> },
  ];

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <CsvButton fileName="recipe-costs" columns={variantColumns} rows={variants} />
      </div>
      <ListView
        label={t("inventory.phase1.recipeCost")}
        columns={variantColumns}
        rows={variants}
        getRowKey={(row) => row.productVariantId}
        onRowClick={(row) => setOpenId((current) => (current === row.productVariantId ? null : row.productVariantId))}
        status={query.isLoading ? "loading" : query.isError ? "error" : "ready"}
        emptyTitle={t("inventory.phase1.noRecipesTitle")}
        emptyMessage={t("inventory.phase1.noRecipesMessage")}
      />
      {open && (
        <section className="kit-frame space-y-2 rounded-lg border border-line bg-surface p-3">
          <h3 className="text-sm font-bold text-ink">{open.productName} · {open.variantName}</h3>
          <CompactTable columns={componentColumns} rows={open.components} getRowKey={(row) => row.inventoryItemId} pageSize={20} />
        </section>
      )}
      {(query.data?.modifiers?.length ?? 0) > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-bold text-ink">{t("inventory.phase1.modifierCosts")}</h3>
          <ListView
            columns={[
              { key: "group", header: t("inventory.phase1.col.modifierGroup"), render: (row) => <span className="text-muted">{row.groupName}</span> },
              { key: "option", header: t("inventory.phase1.col.modifierOption"), render: (row) => <span className="font-bold">{row.optionName}</span> },
              {
                key: "delta",
                header: `${t("inventory.phase1.col.costChange")}${money}`,
                type: "currency",
                fractionDigits: 4,
                value: (row) => row.costDelta,
                render: (row) => (row.costMissing ? <Missing /> : num(row.costDelta, 4)),
              },
            ]}
            rows={query.data.modifiers}
            getRowKey={(row) => row.modifierOptionId}
          />
        </section>
      )}
    </div>
  );
}

// Actual food cost: net cost (sales consumption - refunded quantities) / net sales without VAT after refunds (credit-note date);
// waste and the total with waste beside it. Per day and per product.
function FoodCostReport({ companyId, branchId, currencyCode }) {
  const { t } = useI18n();
  const [from, setFrom] = useState(() => businessDaysAgo(6));
  const [to, setTo] = useState(() => businessDaysAgo(0));
  const query = useFoodCost(companyId, branchId, from, to);
  const data = query.data;
  const [openId, setOpenId] = useState(null);
  const open = data?.products.find((product) => product.productVariantId === openId);
  const status = query.isLoading ? "loading" : query.isError ? "error" : "ready";
  const money = currencyCode ? ` (${currencyCode})` : "";

  const dayColumns = [
    { key: "day", header: t("inventory.phase1.col.date"), value: (row) => row.day, render: (row) => <span className="kit-num" dir="ltr">{row.day}</span> },
    { key: "sales", header: `${t("inventory.phase1.salesNet")}${money}`, type: "currency", total: true, value: (row) => row.salesNet },
    { key: "refunds", header: `${t("inventory.phase1.refundsNet")}${money}`, type: "currency", total: true, value: (row) => row.refundsNet },
    { key: "net", header: `${t("inventory.phase1.netSales")}${money}`, type: "currency", total: true, value: (row) => row.netSales },
    { key: "cost", header: `${t("inventory.phase1.netCost")}${money}`, type: "currency", total: true, value: (row) => row.netCost },
    { key: "percent", header: t("inventory.phase1.foodCostPercent"), value: (row) => row.foodCostPercent ?? "", render: (row) => <span className="kit-num font-bold" dir="ltr">{percent(row.foodCostPercent)}</span> },
    { key: "refundWaste", header: `${t("inventory.phase1.refundWaste")}${money}`, type: "currency", total: true, value: (row) => row.refundWasteValue },
    { key: "otherWaste", header: `${t("inventory.phase1.otherWaste")}${money}`, type: "currency", total: true, value: (row) => row.otherWasteValue },
    // Items voided off open checks and thrown away (by void day); already inside the waste total next to it.
    { key: "voidWaste", header: `${t("inventory.phase1.voidWaste")}${money}`, type: "currency", total: true, value: (row) => row.voidWasteValue ?? 0 },
    { key: "waste", header: `${t("inventory.phase1.waste")}${money}`, type: "currency", total: true, value: (row) => row.wasteValue },
    { key: "withWaste", header: t("inventory.phase1.totalWithWastePercent"), value: (row) => row.totalWithWastePercent ?? "", render: (row) => <span className="kit-num" dir="ltr">{percent(row.totalWithWastePercent)}</span> },
    { key: "missing", header: "", render: (row) => (row.costMissing ? <Missing count={row.uncostedLines} /> : null) },
  ];
  const productColumns = [
    { key: "product", header: t("inventory.phase1.col.product"), value: (row) => row.productName, render: (row) => <span className="font-bold">{row.productName}</span> },
    { key: "variant", header: t("inventory.phase1.col.variant"), value: (row) => row.variantName, render: (row) => <span className="text-muted">{row.variantName}</span> },
    { key: "sold", header: t("inventory.phase1.col.sold"), type: "number", fractionDigits: 3, value: (row) => row.quantitySold },
    { key: "refunded", header: t("inventory.phase1.col.refunded"), type: "number", fractionDigits: 3, value: (row) => row.quantityRefunded },
    { key: "net", header: `${t("inventory.phase1.netSales")}${money}`, type: "currency", total: true, value: (row) => row.netSales },
    { key: "cost", header: `${t("inventory.phase1.netCost")}${money}`, type: "currency", total: true, value: (row) => row.netCost },
    { key: "percent", header: t("inventory.phase1.foodCostPercent"), value: (row) => row.foodCostPercent ?? "", render: (row) => <span className="kit-num font-bold" dir="ltr">{percent(row.foodCostPercent)}</span> },
    { key: "waste", header: `${t("inventory.phase1.waste")}${money}`, type: "currency", total: true, value: (row) => row.wasteValue },
    { key: "missing", header: "", render: (row) => (row.costMissing ? <Missing /> : null) },
  ];

  const kpis = useMemo(
    () =>
      data
        ? [
            { label: `${t("inventory.phase1.netSales")}${money}`, value: num(data.netSales) },
            { label: `${t("inventory.phase1.netCost")}${money}`, value: num(data.netCost) },
            { label: t("inventory.phase1.foodCostPercent"), value: percent(data.foodCostPercent) },
            { label: `${t("inventory.phase1.waste")}${money}`, value: num(data.wasteValue) },
            { label: t("inventory.phase1.totalWithWastePercent"), value: percent(data.totalWithWastePercent) },
          ]
        : [],
    [data, money, t],
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1 text-muted">
          {t("inventory.phase1.from")}
          <FieldInput type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-muted">
          {t("inventory.phase1.to")}
          <FieldInput type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        </label>
        <span className="text-xs text-muted">{t("inventory.phase1.foodCostHint")}</span>
        <span className="ms-auto flex gap-2">
          <CsvButton fileName={`food-cost-days-${from}-${to}`} columns={dayColumns} rows={data?.days} label={`${t("kit.csv")} · ${t("inventory.phase1.byDay")}`} />
          <CsvButton fileName={`food-cost-products-${from}-${to}`} columns={productColumns} rows={data?.products} label={`${t("kit.csv")} · ${t("inventory.phase1.consumptionByProduct")}`} />
        </span>
      </div>
      {data?.costMissing && (
        <div className="text-sm text-warning" data-testid="food-cost-missing">
          {data.uncostedLines ? t("inventory.phase1.foodCostMissing.lines", { count: data.uncostedLines }) : t("inventory.phase1.foodCostMissing")}
        </div>
      )}
      {query.isError && <div className="text-sm text-danger">{t("inventory.phase1.loadError")}</div>}
      <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
        {(kpis.length ? kpis : Array.from({ length: 5 }, (_, index) => ({ label: "", value: "" , index }))).map((kpi, index) => (
          <KpiTile key={kpi.label || index} label={kpi.label} value={kpi.value} status={status === "ready" ? "ready" : status} />
        ))}
      </div>
      <ListView
        label={t("inventory.phase1.byDay")}
        columns={dayColumns}
        rows={data?.days ?? []}
        getRowKey={(row) => row.day}
        showTotals
        status={status}
        emptyTitle={t("inventory.phase1.noSalesTitle")}
        emptyMessage={t("inventory.phase1.noSalesMessage")}
      />
      <h3 className="text-sm font-bold text-ink">{t("inventory.phase1.consumptionByProduct")}</h3>
      <ListView
        label={t("inventory.phase1.consumptionByProduct")}
        columns={productColumns}
        rows={data?.products ?? []}
        getRowKey={(row) => row.productVariantId}
        onRowClick={(row) => setOpenId((current) => (current === row.productVariantId ? null : row.productVariantId))}
        showTotals
        status={status}
        emptyTitle={t("inventory.phase1.noSalesTitle")}
        emptyMessage={t("inventory.phase1.noSalesMessage")}
      />
      {open && (
        <section className="kit-frame space-y-2 rounded-lg border border-line bg-surface p-3">
          <h3 className="text-sm font-bold text-ink">{open.productName} · {open.variantName}</h3>
          <CompactTable
            columns={[
              { key: "item", header: t("inventory.stock.col.item"), render: (row) => `${row.code} · ${row.name}` },
              { key: "qty", header: t("inventory.phase1.col.quantity"), numeric: true, render: (row) => `${num(row.quantity, 3)} ${row.unitSymbol}` },
              { key: "value", header: `${t("inventory.phase1.col.value")}${money}`, numeric: true, render: (row) => num(row.value) },
              { key: "uncosted", header: t("inventory.phase1.col.uncosted"), numeric: true, render: (row) => (row.uncostedQuantity ? num(row.uncostedQuantity, 3) : "") },
            ]}
            rows={open.items}
            getRowKey={(row) => row.inventoryItemId}
            pageSize={20}
          />
        </section>
      )}
    </div>
  );
}

const REPORTS = ["foodCost", "recipeCost", "usage", "waste", "price", "counts", "transit"];
const ANALYSIS = { usage: UsageVarianceReport, waste: WasteReport, price: PriceVarianceReport, counts: CountHistoryReport, transit: InTransitReport };
const reportLabel = (id) => (ANALYSIS[id] ? `inventory.analysis.report.${id}` : `inventory.phase1.report.${id}`);

export function InventoryReportsView({ companyId, branchId, currencyCode = "" }) {
  const { t } = useI18n();
  const [report, setReport] = useState("foodCost");
  return (
    <div className="space-y-3">
      <ControlPanel
        breadcrumbs={[{ label: t("nav.inventory") }, { label: t("inventory.tabs.reports") }, { label: t(reportLabel(report)) }]}
        actions={
          <span className="flex flex-wrap gap-1" role="group" aria-label={t("inventory.tabs.reports")}>
            {REPORTS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={report === id}
                onClick={() => setReport(id)}
                className={`rounded-md px-2.5 py-1 text-xs font-bold transition ${report === id ? "bg-accent-soft text-accent" : "text-muted hover:bg-hover"}`}
              >
                {t(reportLabel(id))}
              </button>
            ))}
          </span>
        }
      />
      {ANALYSIS[report] ? (
        (() => {
          const Report = ANALYSIS[report];
          return <Report companyId={companyId} branchId={branchId} currencyCode={currencyCode} />;
        })()
      ) : report === "foodCost" ? (
        <FoodCostReport companyId={companyId} branchId={branchId} currencyCode={currencyCode} />
      ) : (
        <RecipeCostReport companyId={companyId} branchId={branchId} currencyCode={currencyCode} />
      )}
    </div>
  );
}
