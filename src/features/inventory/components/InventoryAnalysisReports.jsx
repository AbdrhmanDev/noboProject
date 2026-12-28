import { useState } from "react";
import { Download } from "lucide-react";
import { ItemLinks } from "./ItemLinks";
import { useI18n } from "../../../i18n/I18nContext";
import { Button, FieldInput, KpiTile, ListView, StatusBadge, formatNumber } from "../../../shared/components/kit";
import { downloadCsv } from "../../../shared/utils/csv";
import { useCounts } from "../api/inventoryCountsApi";
import { useCountHistory, useInTransit, usePriceVariance, useUsageVariance, useWasteReport } from "../api/inventoryAnalysisApi";
import { businessDaysAgo } from "../../../shared/utils/businessDay";

const SELECT = "h-8 rounded-md border border-line bg-canvas px-2 text-sm text-ink disabled:opacity-50";
const qty = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), Number.isInteger(Number(value)) ? 0 : 3));
const num = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), 2));
const status = (query) => (query.isLoading ? "loading" : query.isError ? "error" : "ready");
// The company's days (report review item أ), never the UTC date.
function usePeriod(days = 30) {
  const [from, setFrom] = useState(() => businessDaysAgo(days - 1));
  const [to, setTo] = useState(() => businessDaysAgo(0));
  return { from, to, setFrom, setTo };
}

function PeriodFields({ period, children }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap items-end gap-3 text-sm">
      <label className="flex flex-col gap-1 text-muted">
        {t("inventory.phase1.from")}
        <FieldInput type="date" value={period.from} onChange={(event) => period.setFrom(event.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-muted">
        {t("inventory.phase1.to")}
        <FieldInput type="date" value={period.to} onChange={(event) => period.setTo(event.target.value)} />
      </label>
      {children}
    </div>
  );
}

function CsvButton({ fileName, columns, rows }) {
  const { t } = useI18n();
  return (
    <Button size="sm" icon={<Download size={14} />} disabled={!rows?.length} onClick={() => downloadCsv(fileName, columns, rows)}>
      {t("inventory.analysis.csv")}
    </Button>
  );
}

// ---- usage variance ----

export function UsageVarianceReport({ companyId, branchId, currencyCode }) {
  const { t } = useI18n();
  const countsQuery = useCounts(companyId, branchId, "Posted");
  const [countId, setCountId] = useState("");
  const chosen = countId || countsQuery.data?.[0]?.id || "";
  const query = useUsageVariance(companyId, branchId, chosen);
  const data = query.data;
  const money = currencyCode ? ` (${currencyCode})` : "";
  const columns = [
    { key: "item", header: t("inventory.stock.col.item"), csv: (line) => line.name, render: (line) => <span><span className="text-muted">{line.code}</span> <ItemLinks itemId={line.inventoryItemId} locationId={data?.inventoryLocationId}>{line.name}</ItemLinks></span> },
    { key: "category", header: t("inventory.counts.category"), csv: (line) => line.categoryName, render: (line) => <span className="text-muted">{line.categoryName || ""}</span> },
    { key: "opening", header: t("inventory.analysis.opening"), type: "number", fractionDigits: 3, value: (line) => line.openingQuantity },
    { key: "received", header: t("inventory.analysis.received"), type: "number", fractionDigits: 3, value: (line) => line.received },
    { key: "transfers", header: t("inventory.analysis.transfersNet"), type: "number", fractionDigits: 3, value: (line) => line.transferredIn - line.transferredOut },
    { key: "closing", header: t("inventory.analysis.closing"), type: "number", fractionDigits: 3, value: (line) => line.closingQuantity },
    { key: "actual", header: t("inventory.analysis.actual"), type: "number", fractionDigits: 3, value: (line) => line.actualUsage },
    { key: "theoretical", header: t("inventory.analysis.theoretical"), type: "number", fractionDigits: 3, value: (line) => line.theoreticalUsage },
    { key: "waste", header: t("inventory.analysis.waste"), type: "number", fractionDigits: 3, value: (line) => line.wasteQuantity },
    { key: "manual", header: t("inventory.analysis.manual"), type: "number", fractionDigits: 3, value: (line) => line.manualAdjustmentUsage },
    {
      key: "unexplained",
      header: t("inventory.analysis.unexplained"),
      value: (line) => line.unexplainedQuantity,
      render: (line) => <span className={`kit-num font-bold ${line.unexplainedQuantity > 0 ? "text-danger" : line.unexplainedQuantity < 0 ? "text-success" : ""}`} dir="ltr">{qty(line.unexplainedQuantity)} {line.unitSymbol}</span>,
    },
    { key: "unexplainedValue", header: `${t("inventory.analysis.unexplainedValue")}${money}`, type: "currency", total: true, value: (line) => line.unexplainedValue },
  ];
  const csv = columns.map((column) => ({ header: column.header, value: column.csv ?? column.value }));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1 text-muted">
          {t("inventory.analysis.closingCount")}
          <select className={SELECT} value={chosen} onChange={(event) => setCountId(event.target.value)} aria-label={t("inventory.analysis.closingCount")}>
            {(countsQuery.data ?? []).map((count) => (
              <option key={count.id} value={count.id}>
                CNT-{count.number} · {count.postedAtUtc ? new Date(count.postedAtUtc).toLocaleDateString() : ""}
              </option>
            ))}
          </select>
        </label>
        <CsvButton fileName={`usage-variance-CNT-${data?.countNumber ?? ""}`} columns={csv} rows={data?.lines} />
        <span className="text-xs text-muted">{t("inventory.analysis.usageHint")}</span>
      </div>
      {data && (
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <KpiTile label={`${t("inventory.analysis.theoretical")}${money}`} value={num(data.theoreticalValue)} status="ready" />
          <KpiTile label={`${t("inventory.analysis.waste")}${money}`} value={num(data.wasteValue)} status="ready" />
          <KpiTile label={`${t("inventory.analysis.manual")}${money}`} value={num(data.manualAdjustmentValue)} status="ready" />
          <KpiTile label={`${t("inventory.analysis.unexplainedValue")}${money}`} value={num(data.unexplainedValue)} status="ready" />
        </div>
      )}
      <ListView
        label={t("inventory.analysis.report.usage")}
        columns={columns}
        rows={data?.lines ?? []}
        getRowKey={(line) => line.inventoryItemId}
        showTotals
        status={!chosen ? "ready" : status(query)}
        emptyTitle={t("inventory.analysis.noUsage")}
        emptyMessage={t("inventory.analysis.noUsageMessage")}
      />
      {data?.notComparable?.length > 0 && (
        <section className="space-y-1 text-sm" aria-label={t("inventory.analysis.notComparable")}>
          <h3 className="font-bold text-ink">{t("inventory.analysis.notComparable")}</h3>
          <ul className="text-muted">
            {data.notComparable.map((row) => (
              <li key={row.inventoryItemId}>
                {row.code} {row.name} — {t(`inventory.analysis.why.${row.why}`)}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

// ---- waste ----

const WASTE_GROUPS = ["source", "item", "product", "day"];

export function WasteReport({ companyId, branchId, currencyCode }) {
  const { t } = useI18n();
  const period = usePeriod();
  const [groupBy, setGroupBy] = useState("source");
  const query = useWasteReport(companyId, branchId, period.from, period.to);
  const data = query.data;
  const money = currencyCode ? ` (${currencyCode})` : "";
  const sourceLabel = (source) => t(`inventory.analysis.source.${source}`);
  const keyOf = (row) => (groupBy === "source" ? row.source : groupBy === "item" ? row.inventoryItemId : groupBy === "product" ? row.productVariantId || "" : row.day);
  const labelOf = (row) => (groupBy === "source" ? sourceLabel(row.source) : groupBy === "item" ? `${row.code} ${row.name}` : groupBy === "product" ? row.productName || t("inventory.analysis.notAProduct") : row.day);
  const grouped = Object.values(
    (data?.rows ?? []).reduce((groups, row) => {
      const key = keyOf(row);
      groups[key] ??= { key, label: labelOf(row), value: 0, lines: 0 };
      groups[key].value += row.value;
      groups[key].lines += 1;
      return groups;
    }, {}),
  ).sort((a, b) => b.value - a.value);
  const detail = [
    { header: t("inventory.phase1.col.date"), value: (row) => row.day },
    // An item void ("Void", من إلغاء صنف) also names the void reason.
    { header: t("inventory.analysis.sourceColumn"), value: (row) => (row.voidReason ? `${sourceLabel(row.source)} - ${row.voidReason}` : sourceLabel(row.source)) },
    { header: t("inventory.analysis.reference"), value: (row) => row.reference },
    { header: t("inventory.phase1.col.product"), value: (row) => row.productName },
    { header: t("inventory.stock.col.code"), value: (row) => row.code },
    { header: t("inventory.stock.col.item"), value: (row) => row.name },
    { header: t("inventory.waste.quantity"), value: (row) => row.quantity },
    { header: t("inventory.counts.unit"), value: (row) => row.unitSymbol },
    { header: `${t("inventory.waste.value")}${money}`, value: (row) => row.value },
    // A refund or a void: who did it and who approved it (the refund's reason, like the void's, is beside the source).
    { header: t("inventory.analysis.recordedBy"), value: (row) => row.recordedByName ?? "" },
    { header: t("inventory.analysis.approvedBy"), value: (row) => row.approvedByName ?? "" },
    // Item 7: pending (still in "تالف", waiting for its minutes) or written off.
    { header: t("inventory.writeOff.wasteStatusColumn"), value: (row) => (row.writeOffStatus ? t(`inventory.writeOff.wasteStatus.${row.writeOffStatus}`) : "") },
  ];
  return (
    <div className="space-y-3">
      <PeriodFields period={period}>
        <label className="flex flex-col gap-1 text-muted">
          {t("inventory.analysis.groupBy")}
          <select className={SELECT} value={groupBy} onChange={(event) => setGroupBy(event.target.value)} aria-label={t("inventory.analysis.groupBy")}>
            {WASTE_GROUPS.map((id) => (
              <option key={id} value={id}>
                {t(`inventory.analysis.wasteGroup.${id}`)}
              </option>
            ))}
          </select>
        </label>
        <CsvButton fileName={`waste-${period.from}-${period.to}`} columns={detail} rows={data?.rows} />
      </PeriodFields>
      {data && (
        <div className="flex flex-wrap gap-3">
          <KpiTile label={`${t("inventory.analysis.wasteTotal")}${money}`} value={num(data.totalValue)} status="ready" />
          {Number(data.pendingWriteOffValue) > 0 && (
            <KpiTile label={`${t("inventory.writeOff.pendingInReport")}${money}`} value={num(data.pendingWriteOffValue)} status="ready" />
          )}
        </div>
      )}
      <ListView
        label={t("inventory.analysis.report.waste")}
        columns={[
          { key: "label", header: t(`inventory.analysis.wasteGroup.${groupBy}`), render: (row) => <span className="font-bold">{row.label}</span> },
          { key: "lines", header: t("inventory.phase1.col.lines"), type: "number", value: (row) => row.lines },
          { key: "value", header: `${t("inventory.waste.value")}${money}`, type: "currency", total: true, value: (row) => row.value },
        ]}
        rows={grouped}
        getRowKey={(row) => row.key}
        showTotals
        status={status(query)}
        emptyTitle={t("inventory.analysis.noWaste")}
        emptyMessage=""
      />
    </div>
  );
}

// ---- price variance ----

export function PriceVarianceReport({ companyId, branchId, currencyCode }) {
  const { t } = useI18n();
  const period = usePeriod();
  const [scope, setScope] = useState("branch");
  const query = usePriceVariance(companyId, scope === "branch" ? branchId : null, period.from, period.to);
  const data = query.data;
  const money = currencyCode ? ` (${currencyCode})` : "";
  const columns = [
    { key: "date", header: t("inventory.phase1.col.date"), value: (line) => line.receivedAtUtc.slice(0, 10), render: (line) => <span className="kit-num" dir="ltr">{new Date(line.receivedAtUtc).toLocaleDateString()}</span> },
    { key: "receipt", header: t("inventory.analysis.receipt"), value: (line) => `GRN-${line.goodsReceiptNumber}`, render: (line) => <span className="kit-num" dir="ltr">GRN-{line.goodsReceiptNumber}</span> },
    { key: "item", header: t("inventory.stock.col.item"), value: (line) => line.name, render: (line) => <span><span className="text-muted">{line.code}</span> <ItemLinks itemId={line.inventoryItemId} period={period}>{line.name}</ItemLinks></span> },
    { key: "quantity", header: t("inventory.waste.quantity"), type: "number", fractionDigits: 3, value: (line) => line.quantity },
    { key: "cost", header: `${t("inventory.analysis.purchaseCost")}${money}`, type: "currency", fractionDigits: 4, value: (line) => line.unitCost },
    { key: "standard", header: `${t("inventory.analysis.standardCost")}${money}`, type: "currency", fractionDigits: 4, value: (line) => line.standardCost },
    { key: "variance", header: `${t("inventory.analysis.priceVariance")}${money}`, type: "currency", total: true, value: (line) => line.variance },
  ];
  return (
    <div className="space-y-3">
      <PeriodFields period={period}>
        <label className="flex flex-col gap-1 text-muted">
          {t("inventory.analysis.scope")}
          <select className={SELECT} value={scope} onChange={(event) => setScope(event.target.value)} aria-label={t("inventory.analysis.scope")}>
            <option value="branch">{t("inventory.analysis.thisBranch")}</option>
            <option value="company">{t("inventory.analysis.allBranches")}</option>
          </select>
        </label>
        <CsvButton fileName={`price-variance-${period.from}-${period.to}`} columns={columns.map((column) => ({ header: column.header, value: column.value }))} rows={data?.lines} />
      </PeriodFields>
      <p className="text-xs text-muted">{t("inventory.analysis.priceHint")}</p>
      {data?.linesWithoutStandardCost > 0 && <p className="text-xs text-warning">{t("inventory.analysis.withoutStandard", { count: data.linesWithoutStandardCost })}</p>}
      <ListView label={t("inventory.analysis.report.price")} columns={columns} rows={data?.lines ?? []} getRowKey={(line) => `${line.goodsReceiptNumber}:${line.inventoryItemId}:${line.receivedAtUtc}:${line.quantity}:${line.unitCost}`} showTotals status={status(query)} emptyTitle={t("inventory.analysis.noPrice")} emptyMessage="" />
    </div>
  );
}

// ---- count history ----

export function CountHistoryReport({ companyId, branchId, currencyCode }) {
  const { t } = useI18n();
  const period = usePeriod(90);
  const query = useCountHistory(companyId, branchId, period.from, period.to);
  const [open, setOpen] = useState(null);
  const money = currencyCode ? ` (${currencyCode})` : "";
  const columns = [
    { key: "number", header: t("inventory.phase1.col.number"), value: (row) => `CNT-${row.number}`, render: (row) => <span className="kit-num font-bold" dir="ltr">CNT-{row.number}</span> },
    { key: "posted", header: t("inventory.phase1.col.posted"), value: (row) => row.postedAtUtc.slice(0, 10), render: (row) => new Date(row.postedAtUtc).toLocaleDateString() },
    { key: "counted", header: t("inventory.counts.countedLines"), value: (row) => row.countedCount, render: (row) => <span className="kit-num" dir="ltr">{row.countedCount} / {row.lineCount}</span> },
    { key: "skipped", header: t("inventory.counts.skipped"), type: "number", value: (row) => row.skippedCount },
    { key: "over", header: t("inventory.counts.overThresholdLines"), type: "number", value: (row) => row.overThresholdCount },
    { key: "gain", header: `${t("inventory.counts.gain")}${money}`, type: "currency", total: true, value: (row) => row.gainValue },
    { key: "loss", header: `${t("inventory.counts.loss")}${money}`, type: "currency", total: true, value: (row) => row.lossValue },
    { key: "net", header: `${t("inventory.counts.netVariance")}${money}`, type: "currency", total: true, value: (row) => row.netValue },
  ];
  const opened = (query.data ?? []).find((row) => row.countId === open);
  return (
    <div className="space-y-3">
      <PeriodFields period={period}>
        <CsvButton fileName={`counts-${period.from}-${period.to}`} columns={columns.map((column) => ({ header: column.header, value: column.value }))} rows={query.data} />
      </PeriodFields>
      <ListView label={t("inventory.analysis.report.counts")} columns={columns} rows={query.data ?? []} getRowKey={(row) => row.countId} onRowClick={(row) => setOpen(row.countId === open ? null : row.countId)} showTotals status={status(query)} emptyTitle={t("inventory.analysis.noCounts")} emptyMessage="" />
      {opened && (
        <section className="kit-frame space-y-1 border border-line bg-surface p-3 text-sm" aria-label={t("inventory.analysis.topVariances")}>
          <h3 className="font-bold text-ink">
            {t("inventory.analysis.topVariances")} · <bdi>CNT-{opened.number}</bdi>
          </h3>
          <ul>
            {opened.topVariances.map((line) => (
              <li key={line.inventoryItemId} className="flex justify-between gap-2">
                <span>{line.code} <ItemLinks itemId={line.inventoryItemId} className="text-ink">{line.name}</ItemLinks></span>
                <span className={`kit-num ${line.valueDelta < 0 ? "text-danger" : "text-success"}`} dir="ltr">{qty(line.quantityDelta)} · {num(line.valueDelta)} {currencyCode}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

// ---- in transit ----

export function InTransitReport({ companyId, branchId, currencyCode }) {
  const { t } = useI18n();
  const query = useInTransit(companyId, branchId);
  const data = query.data;
  const money = currencyCode ? ` (${currencyCode})` : "";
  const columns = [
    { key: "number", header: t("inventory.phase1.col.number"), value: (row) => `TRF-${row.number}`, render: (row) => <span className="kit-num font-bold" dir="ltr">TRF-{row.number}</span> },
    { key: "direction", header: t("inventory.transfers.direction"), value: (row) => t(`inventory.transfers.directions.${row.direction}`), render: (row) => t(`inventory.transfers.directions.${row.direction}`) },
    { key: "route", header: t("inventory.transfers.route"), value: (row) => `${row.sourceBranchName} → ${row.destinationBranchName}`, render: (row) => <bdi>{row.sourceBranchName} → {row.destinationBranchName}</bdi> },
    { key: "sent", header: t("inventory.transfers.sentAt"), value: (row) => row.sentAtUtc, render: (row) => new Date(row.sentAtUtc).toLocaleString() },
    {
      key: "age",
      header: t("inventory.analysis.ageHours"),
      value: (row) => row.ageHours,
      render: (row) => (
        <span className="flex items-center gap-1">
          <span className="kit-num" dir="ltr">{formatNumber(row.ageHours, 1)}</span>
          {row.isOverdue && <StatusBadge tone="warning">{t("inventory.analysis.overdue")}</StatusBadge>}
        </span>
      ),
    },
    { key: "value", header: `${t("inventory.transfers.sentValue")}${money}`, type: "currency", total: true, value: (row) => row.sentValue },
  ];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <CsvButton fileName="in-transit" columns={columns.map((column) => ({ header: column.header, value: column.value }))} rows={data?.rows} />
        {data && <span className="text-xs text-muted">{t("inventory.analysis.transitHint", { hours: data.transitAlertHours })}</span>}
      </div>
      <ListView label={t("inventory.analysis.report.transit")} columns={columns} rows={data?.rows ?? []} getRowKey={(row) => row.transferId} getRowClassName={(row) => (row.isOverdue ? "bg-warning-soft" : undefined)} showTotals status={status(query)} emptyTitle={t("inventory.analysis.noTransit")} emptyMessage="" />
    </div>
  );
}
