// Review item د: the CSV files of the loss-prevention screens (plain numbers; times as the screen shows them).
import { formatDateTime } from "../../../shared/utils/formatters";

const n = (value) => (value === null || value === undefined ? "" : Number(value));
const when = (iso) => (iso ? formatDateTime(iso) : "");

function totalsColumns(t) {
  return [
    { header: t("lossPrevention.col.sales"), value: (row) => n(row.totals.sales) },
    { header: t("lossPrevention.col.refunds"), value: (row) => n(row.totals.refundValue) },
    { header: `${t("lossPrevention.col.refunds")} (#)`, value: (row) => row.totals.refundCount ?? 0 },
    { header: t("lossPrevention.col.voids"), value: (row) => n(row.totals.voidValue) },
    { header: `${t("lossPrevention.col.voids")} (#)`, value: (row) => row.totals.voidCount ?? 0 },
    { header: t("lossPrevention.col.refundVoidPercent"), value: (row) => n(row.totals.refundVoidPercent) },
    { header: t("lossPrevention.col.discounts"), value: (row) => n(row.totals.discountValue) },
    { header: t("lossPrevention.col.waste"), value: (row) => n(row.totals.wasteValue) },
    { header: t("lossPrevention.col.counts"), value: (row) => n(row.totals.countVarianceValue) },
    { header: t("lossPrevention.col.cashVariance"), value: (row) => n(row.totals.cashVarianceAmount) },
  ];
}

export function lossShiftCsvColumns(t) {
  return [
    { header: t("lossPrevention.col.shift"), value: (row) => (row.shiftId ? `${row.terminalName ?? ""} · ${row.openedByName ?? ""}` : t("lossPrevention.outsideShifts")) },
    { header: t("lossPrevention.col.openedAt"), value: (row) => (row.shiftId ? when(row.openedAtUtc) : "") },
    { header: t("lossPrevention.csv.closedAt"), value: (row) => (row.shiftId ? when(row.closedAtUtc) : "") },
    ...totalsColumns(t),
  ];
}

export function lossEmployeeCsvColumns(t) {
  return [
    { header: t("lossPrevention.col.employee"), value: (row) => row.name ?? "" },
    { header: t("lossPrevention.col.shifts"), value: (row) => row.shiftCount ?? 0 },
    ...totalsColumns(t),
  ];
}

export function lossEventCsvColumns(t) {
  return [
    { header: t("lossPrevention.events.at"), value: (row) => when(row.atUtc) },
    { header: t("lossPrevention.events.kind"), value: (row) => `${t(`lossPrevention.kind.${row.kind}`)}${row.isCash ? ` · ${t("lossPrevention.cash")}` : ""}` },
    { header: t("lossPrevention.events.employee"), value: (row) => row.employeeName ?? "" },
    { header: t("lossPrevention.events.approvedBy"), value: (row) => row.approvedByName ?? "" },
    { header: t("lossPrevention.events.reference"), value: (row) => row.reference ?? "" },
    { header: t("lossPrevention.events.reason"), value: (row) => row.reason ?? "" },
    { header: t("lossPrevention.events.value"), value: (row) => n(row.value) },
    { header: t("lossPrevention.events.shift"), value: (row) => (row.shiftMatch && row.shiftMatch !== "Own" ? t(`lossPrevention.match.${row.shiftMatch}`) : "") },
  ];
}

/** `detail` is the screen's own sentence for an alert (alertDetail), so the file says the same thing. */
export function lossAlertCsvColumns(t, detail) {
  return [
    { header: t("lossPrevention.alert.col.kind"), value: (alert) => t(`lossPrevention.alert.kind.${alert.kind}`) },
    { header: t("lossPrevention.col.employee"), value: (alert) => alert.employeeName ?? "" },
    { header: t("lossPrevention.col.shift"), value: (alert) => (alert.shiftId ? `${alert.terminalName ?? ""} ${when(alert.shiftOpenedAtUtc)}` : `${t("lossPrevention.outsideShifts")} ${alert.day ?? ""}`) },
    { header: t("lossPrevention.alert.col.detail"), value: (alert) => detail(alert) },
    { header: t("lossPrevention.events.value"), value: (alert) => n(alert.value) },
    { header: t("lossPrevention.alert.col.last"), value: (alert) => when(alert.lastAtUtc) },
    { header: t("lossPrevention.alert.col.review"), value: (alert) => (alert.review ? `${alert.review.reviewedByName ?? ""} ${when(alert.review.reviewedAtUtc)}${alert.review.note ? ` — ${alert.review.note}` : ""}` : "") },
  ];
}
