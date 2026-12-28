import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { useI18n } from "../../../../i18n/I18nContext";
import { Button, ControlPanel, FieldInput, KpiTile, ListView, Pager, formatNumber } from "../../../../shared/components/kit";
import { downloadCsv } from "../../../../shared/utils/csv";
import { isBranchEnterable, useMyBranches } from "../../../branches/hooks/useBranches";
import { OPEN_CHECK_PERIOD_TOO_LONG, OPEN_CHECK_REPORT_MAX_DAYS, useTableReport, useVoidReport } from "../../api/openCheckReportsApi";
import { countedWaste, groupKey, groupName, groupVoids, periodProblem, sumMoney } from "../../utils/salesReports";
import { addDays, companyNow } from "../../../dashboard/utils/dashboardPeriods";
import { OrderLink } from "../OrderLink";

// Sales reports (open check slice 9, owner decisions 2026-12-25): the item-void report and the table report, on the back-office kit
// like the inventory reports. Access is the API's (SalesOrders.View + branch access; an Own-scoped reader sees only their own).

const SELECT = "h-8 rounded-md border border-line bg-canvas px-2 text-sm text-ink disabled:opacity-50";
const DETAIL_PAGE_SIZE = 50;
const num = (value, digits = 2) => (value === null || value === undefined ? "—" : formatNumber(Number(value), digits));
const localStamp = (utc) => {
  const date = new Date(utc);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

// The default period is the last 7 days of the COMPANY's calendar (the report's days are the company's), not the browser's: a
// browser one hour behind Riyadh left the last hour's voids (after the company's midnight) out of "today".
function useReportFilters(defaultBranchId, timeZone) {
  const [to, setTo] = useState(() => companyNow(timeZone).date);
  const [from, setFrom] = useState(() => addDays(companyNow(timeZone).date, -6));
  const [branchId, setBranchId] = useState(defaultBranchId);
  return { from, to, setFrom, setTo, branchId: branchId || defaultBranchId, setBranchId };
}

function PeriodAndBranch({ companyId, filters, children }) {
  const { t } = useI18n();
  const { data: branches = [] } = useMyBranches(companyId);
  const choices = branches.filter(isBranchEnterable);
  return (
    <div className="flex flex-wrap items-end gap-3 text-sm">
      <label className="flex flex-col gap-1 text-muted">
        {t("salesReports.from")}
        <FieldInput type="date" value={filters.from} onChange={(event) => filters.setFrom(event.target.value)} aria-label={t("salesReports.from")} />
      </label>
      <label className="flex flex-col gap-1 text-muted">
        {t("salesReports.to")}
        <FieldInput type="date" value={filters.to} onChange={(event) => filters.setTo(event.target.value)} aria-label={t("salesReports.to")} />
      </label>
      {choices.length > 1 && (
        <label className="flex flex-col gap-1 text-muted">
          {t("salesReports.branch")}
          <select className={SELECT} value={filters.branchId} onChange={(event) => filters.setBranchId(event.target.value)} aria-label={t("salesReports.branch")}>
            {choices.map((branch) => (
              <option key={branch.branchId} value={branch.branchId}>
                {branch.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {children}
    </div>
  );
}

function PeriodMessage({ problem, error }) {
  const { t } = useI18n();
  const tooLong = problem === "tooLong" || error?.code === OPEN_CHECK_PERIOD_TOO_LONG;
  if (tooLong) return <p className="text-sm text-warning">{t("salesReports.periodTooLong", { days: OPEN_CHECK_REPORT_MAX_DAYS })}</p>;
  if (problem === "order") return <p className="text-sm text-warning">{t("salesReports.periodOrder")}</p>;
  if (problem === "missing") return <p className="text-sm text-warning">{t("salesReports.periodMissing")}</p>;
  return null;
}

function CsvButton({ fileName, columns, rows }) {
  const { t } = useI18n();
  return (
    <Button size="sm" icon={<Download size={14} />} disabled={!rows?.length} onClick={() => downloadCsv(fileName, columns, rows)}>
      {t("salesReports.csv")}
    </Button>
  );
}

const status = (query, problem) => (problem ? "ready" : query.isLoading ? "loading" : query.isError ? "error" : "ready");

// ---- item voids ----

const VOID_GROUPS = ["reason", "employee", "manager", "item"];
/** The choices of one filter (reason / employee / manager), from all the period's voids. */
function options(rows, by) {
  const seen = new Map();
  for (const row of rows) if (!seen.has(groupKey[by](row))) seen.set(groupKey[by](row), groupName[by](row));
  return [...seen.entries()].map(([key, name]) => ({ key, name })).sort((a, b) => a.name.localeCompare(b.name));
}

export function VoidReport({ companyId, branchId, currencyCode, timeZone }) {
  const { t } = useI18n();
  const filters = useReportFilters(branchId, timeZone);
  const problem = periodProblem(filters.from, filters.to);
  const query = useVoidReport(companyId, filters.branchId, { fromDate: filters.from, toDate: filters.to }, !problem);
  const [reason, setReason] = useState("");
  const [employee, setEmployee] = useState("");
  const [manager, setManager] = useState("");
  const [groupBy, setGroupBy] = useState("reason");
  const [page, setPage] = useState(1);
  const money = currencyCode ? ` (${currencyCode})` : "";
  const all = useMemo(() => (problem ? [] : query.data?.rows ?? []), [problem, query.data]);
  const rows = useMemo(
    () =>
      all.filter(
        (row) => (!reason || row.voidReasonId === reason) && (!employee || row.requestedByUserId === employee) && (!manager || row.approvedByUserId === manager),
      ),
    [all, reason, employee, manager],
  );
  const grouped = useMemo(() => groupVoids(rows, groupBy), [rows, groupBy]);
  const totals = useMemo(
    () => ({ amount: sumMoney(rows, (row) => row.amount), waste: sumMoney(rows, countedWaste), restocked: sumMoney(rows, (row) => row.restockedValue) }),
    [rows],
  );
  const pageRows = rows.slice((page - 1) * DETAIL_PAGE_SIZE, page * DETAIL_PAGE_SIZE);
  const stockLabel = (action) => t(`salesReports.voids.stock.${["Restock", "Waste", "None"].includes(action) ? action : "None"}`);
  const order = (row) => (row.dailyOrderNumber ? `#${row.dailyOrderNumber}` : String(row.orderNumber));

  const detail = [
    { key: "time", header: t("salesReports.voids.time"), value: (row) => localStamp(row.voidedAtUtc), render: (row) => <span className="kit-num" dir="ltr">{localStamp(row.voidedAtUtc)}</span> },
    { key: "order", header: t("salesReports.voids.order"), value: order, render: (row) => <OrderLink salesOrderId={row.salesOrderId} className="kit-num">{order(row)}</OrderLink> },
    { key: "table", header: t("salesReports.voids.table"), value: (row) => row.tableCode ?? "", render: (row) => <bdi>{row.tableCode || "—"}</bdi> },
    { key: "round", header: t("salesReports.voids.round"), type: "number", value: (row) => row.roundNumber },
    { key: "item", header: t("salesReports.voids.item"), value: groupName.item, render: (row) => <span className="font-bold">{groupName.item(row)}</span> },
    { key: "quantity", header: t("salesReports.voids.quantity"), type: "number", fractionDigits: 3, total: true, value: (row) => row.quantity },
    { key: "amount", header: `${t("salesReports.voids.amount")}${money}`, type: "currency", total: true, value: (row) => row.amount },
    { key: "reason", header: t("salesReports.voids.reason"), value: (row) => row.reasonName },
    { key: "stock", header: t("salesReports.voids.stockAction"), value: (row) => stockLabel(row.stockAction) },
    {
      key: "waste",
      header: `${t("salesReports.voids.wasteValue")}${money}`,
      type: "currency",
      value: (row) => row.wasteValue,
      render: (row) =>
        row.wasteInWasteReport ? (
          <span className="text-muted" title={t("salesReports.voids.inWasteReport")} data-in-waste-report="true">
            <span className="kit-num" dir="ltr">{num(row.wasteValue)}</span>
            <span className="block text-xs">{t("salesReports.voids.inWasteReport")}</span>
          </span>
        ) : (
          <span className="kit-num" dir="ltr">{num(row.wasteValue)}</span>
        ),
    },
    { key: "employee", header: t("salesReports.voids.employee"), value: (row) => row.requestedByName },
    { key: "manager", header: t("salesReports.voids.manager"), value: (row) => row.approvedByName },
    { key: "note", header: t("salesReports.voids.note"), value: (row) => row.note ?? "", render: (row) => <span className="text-muted">{row.note || ""}</span> },
  ];
  const csv = detail.flatMap((column) => {
    const field = { header: column.header, value: column.value };
    if (column.key !== "waste") return [field];
    const countedIn = (row) => t(row.wasteInWasteReport ? "salesReports.voids.countedIn.waste" : "salesReports.voids.countedIn.voids");
    return [field, { header: t("salesReports.voids.countedIn"), value: countedIn }];
  });

  const filterSelect = (label, value, setValue, by) => (
    <label className="flex flex-col gap-1 text-muted">
      {label}
      <select
        className={SELECT}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setPage(1);
        }}
        aria-label={label}
      >
        <option value="">{t("salesReports.all")}</option>
        {options(all, by).map((option) => (
          <option key={option.key} value={option.key}>
            {option.name}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="space-y-3">
      <PeriodAndBranch companyId={companyId} filters={filters}>
        {filterSelect(t("salesReports.voids.reason"), reason, setReason, "reason")}
        {filterSelect(t("salesReports.voids.employee"), employee, setEmployee, "employee")}
        {filterSelect(t("salesReports.voids.manager"), manager, setManager, "manager")}
        <CsvButton fileName={`voids-${filters.from}-${filters.to}`} columns={csv} rows={rows} />
      </PeriodAndBranch>
      <PeriodMessage problem={problem} error={query.error} />
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <KpiTile label={t("salesReports.voids.count")} value={num(rows.length, 0)} status={status(query, problem)} />
        <KpiTile label={`${t("salesReports.voids.amount")}${money}`} value={num(totals.amount)} status={status(query, problem)} />
        <KpiTile label={`${t("salesReports.voids.wasteValue")}${money}`} value={num(totals.waste)} status={status(query, problem)} />
        <KpiTile label={`${t("salesReports.voids.restockedValue")}${money}`} value={num(totals.restocked)} status={status(query, problem)} />
      </div>
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1 text-muted">
          {t("salesReports.groupBy")}
          <select className={SELECT} value={groupBy} onChange={(event) => setGroupBy(event.target.value)} aria-label={t("salesReports.groupBy")}>
            {VOID_GROUPS.map((id) => (
              <option key={id} value={id}>
                {t(`salesReports.voids.group.${id}`)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <ListView
        label={t("salesReports.voids.totalsLabel")}
        columns={[
          { key: "name", header: t(`salesReports.voids.group.${groupBy}`), render: (row) => <span className="font-bold">{row.name}</span> },
          { key: "count", header: t("salesReports.voids.count"), type: "number", total: true, value: (row) => row.count },
          { key: "quantity", header: t("salesReports.voids.quantity"), type: "number", fractionDigits: 3, total: true, value: (row) => row.quantity },
          { key: "amount", header: `${t("salesReports.voids.amount")}${money}`, type: "currency", total: true, value: (row) => row.amount },
          { key: "waste", header: `${t("salesReports.voids.wasteValue")}${money}`, type: "currency", total: true, value: (row) => row.wasteValue },
        ]}
        rows={grouped}
        getRowKey={(row) => row.key}
        showTotals
        status={status(query, problem)}
        emptyTitle={t("salesReports.voids.empty")}
        emptyMessage=""
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-ink">{t("salesReports.voids.detail")}</h3>
        {rows.length > DETAIL_PAGE_SIZE && <Pager page={page} pageSize={DETAIL_PAGE_SIZE} total={rows.length} onPageChange={setPage} />}
      </div>
      <ListView
        label={t("salesReports.voids.detail")}
        columns={detail}
        rows={pageRows}
        getRowKey={(row) => row.voidId}
        status={status(query, problem)}
        emptyTitle={t("salesReports.voids.empty")}
        emptyMessage=""
      />
    </div>
  );
}

// ---- tables ----

const minutes = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), 1));

export function TableReport({ companyId, branchId, currencyCode, timeZone }) {
  const { t } = useI18n();
  const filters = useReportFilters(branchId, timeZone);
  const problem = periodProblem(filters.from, filters.to);
  const query = useTableReport(companyId, filters.branchId, { fromDate: filters.from, toDate: filters.to }, !problem);
  const data = problem ? null : query.data;
  const money = currencyCode ? ` (${currencyCode})` : "";
  const tableLabel = (row) =>
    row.restaurantTableId ? [row.tableCode, row.tableName].filter(Boolean).join(" · ") || "—" : t("salesReports.tables.noTable");
  const columns = [
    { key: "table", header: t("salesReports.tables.table"), value: tableLabel, render: (row) => <bdi className="font-bold">{tableLabel(row)}</bdi> },
    { key: "checks", header: t("salesReports.tables.checks"), type: "number", total: true, value: (row) => row.checkCount },
    { key: "total", header: `${t("salesReports.tables.total")}${money}`, type: "currency", total: true, value: (row) => row.totalValue },
    { key: "average", header: `${t("salesReports.tables.average")}${money}`, type: "currency", value: (row) => row.averageValue },
    {
      key: "checkMinutes",
      header: t("salesReports.tables.checkMinutes"),
      value: (row) => row.averageCheckMinutes ?? "",
      render: (row) => <span className="kit-num" dir="ltr">{minutes(row.averageCheckMinutes)}</span>,
    },
    {
      key: "seatedMinutes",
      header: t("salesReports.tables.seatedMinutes"),
      value: (row) => row.averageSeatedMinutes ?? "",
      render: (row) => <span className="kit-num" dir="ltr">{minutes(row.averageSeatedMinutes)}</span>,
    },
  ];
  const st = status(query, problem);
  return (
    <div className="space-y-3">
      <PeriodAndBranch companyId={companyId} filters={filters}>
        <CsvButton fileName={`tables-${filters.from}-${filters.to}`} columns={columns.map((column) => ({ header: column.header, value: column.value }))} rows={data?.tables} />
      </PeriodAndBranch>
      <PeriodMessage problem={problem} error={query.error} />
      <p className="text-xs text-muted">{t("salesReports.tables.hint")}</p>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
        <KpiTile label={t("salesReports.tables.checks")} value={data ? num(data.checkCount, 0) : ""} status={st} />
        <KpiTile label={`${t("salesReports.tables.total")}${money}`} value={data ? num(data.totalValue) : ""} status={st} />
        <KpiTile label={`${t("salesReports.tables.average")}${money}`} value={data ? num(data.averageValue) : ""} status={st} />
        <KpiTile label={t("salesReports.tables.checkMinutes")} value={data ? minutes(data.averageCheckMinutes) : ""} status={st} />
        <KpiTile label={t("salesReports.tables.seatedMinutes")} value={data ? minutes(data.averageSeatedMinutes) : ""} status={st} />
      </div>
      <ListView
        label={t("salesReports.report.tables")}
        columns={columns}
        rows={data?.tables ?? []}
        getRowKey={(row) => row.restaurantTableId ?? "none"}
        showTotals
        status={st}
        emptyTitle={t("salesReports.tables.empty")}
        emptyMessage=""
      />
    </div>
  );
}

const REPORTS = { voids: VoidReport, tables: TableReport };

export function SalesReportsView({ companyId, branchId, currencyCode = "", timeZone }) {
  const { t } = useI18n();
  const [report, setReport] = useState("voids");
  const Report = REPORTS[report];
  return (
    <div className="space-y-3">
      <ControlPanel
        breadcrumbs={[{ label: t("nav.sales") }, { label: t("salesOrders.tabs.reports") }, { label: t(`salesReports.report.${report}`) }]}
        actions={
          <span className="flex flex-wrap gap-1" role="group" aria-label={t("salesOrders.tabs.reports")}>
            {Object.keys(REPORTS).map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={report === id}
                onClick={() => setReport(id)}
                className={`rounded-md px-2.5 py-1 text-xs font-bold transition ${report === id ? "bg-accent-soft text-accent" : "text-muted hover:bg-hover"}`}
              >
                {t(`salesReports.report.${id}`)}
              </button>
            ))}
          </span>
        }
      />
      <Report key={report} companyId={companyId} branchId={branchId} currencyCode={currencyCode} timeZone={timeZone} />
    </div>
  );
}
