import { Fragment, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { useCompany } from "../../companies/context/CompanyContext";
import { useBranch } from "../../branches/context/BranchContext";
import { BlockState, Button, formatNumber } from "../../../shared/components/kit";
import { formatDateTime } from "../../../shared/utils/formatters";
import { useLossAlerts, useReviewLossAlert } from "../api/lossPreventionApi";
import { OrderLink } from "../../sales/components/OrderLink";
import { CsvButton } from "../../../shared/components/CsvButton";
import { lossAlertCsvColumns } from "../utils/lossCsv";

const money = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), 2));
const when = (iso) => (iso ? formatDateTime(iso) : "—");

// What the alert went over, in a sentence.
function alertDetail(t, alert) {
  switch (alert.kind) {
    case "RefundVoidPercent":
    case "DiscountPercent":
      return t("lossPrevention.alert.detail.percent", { percent: formatNumber(Number(alert.percent), 1), sales: money(alert.sales), threshold: formatNumber(alert.threshold, 1) });
    case "RefundVoidCount":
    case "DiscountCount":
      return t("lossPrevention.alert.detail.count", { count: alert.count, threshold: alert.threshold });
    case "OwnOrder":
      return t("lossPrevention.alert.detail.ownOrder", {
        kind: t(`lossPrevention.kind.${alert.eventKind}`), reference: alert.reference ?? "", minutes: alert.minutesAfterPayment ?? 0, threshold: alert.threshold,
      });
    default:
      return "";
  }
}

function ReviewForm({ alert, period, onDone }) {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const review = useReviewLossAlert(currentCompanyId, currentBranchId);
  const [note, setNote] = useState("");
  const save = async () => {
    try {
      await review.mutateAsync({ alertKey: alert.key, note: note.trim() || null, from: period.from, to: period.to });
      onDone();
    } catch {
      // the error is shown below
    }
  };
  return (
    <div className="flex flex-wrap items-start gap-2 py-2" data-testid="loss-review-form">
      <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} rows={2} dir="auto"
        aria-label={t("lossPrevention.alert.note")} placeholder={t("lossPrevention.alert.notePlaceholder")}
        className="min-w-64 flex-1 rounded-md border border-line bg-surface px-2 py-1 text-sm text-ink" />
      <Button size="sm" onClick={save} disabled={review.isPending}>{t("lossPrevention.alert.saveReview")}</Button>
      <Button size="sm" variant="link" onClick={onDone}>{t("lossPrevention.alert.cancel")}</Button>
      {review.isError && <p className="w-full text-xs text-danger" role="alert">{review.error?.message}</p>}
    </div>
  );
}

/**
 * Item 8b: the branch's alerts of the period -- per employee per shift (refund / void share and count, discount share and count) and per
 * event (their own order within M minutes of its payment). Reviewing one (a note) hides it until it grows; "show reviewed" lists them too.
 */
export function LossAlertsView({ period, enabled = true }) {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const [showReviewed, setShowReviewed] = useState(false);
  const [reviewing, setReviewing] = useState(null);
  const query = useLossAlerts(currentCompanyId, currentBranchId, period.from, period.to, showReviewed, enabled);
  const data = query.data;
  const status = !enabled ? "ready" : query.isLoading ? "loading" : query.isError ? "error" : "ready";
  const rows = data?.alerts ?? [];

  return (
    <section className="kit-frame kit-surface overflow-x-auto border border-line px-3 py-2" data-testid="loss-alerts">
      <header className="mb-2 flex flex-wrap items-center gap-3 text-sm">
        {data && <span className="font-bold text-ink">{t("lossPrevention.alert.summary", { open: data.openCount, reviewed: data.reviewedCount })}</span>}
        <label className="flex items-center gap-1 text-xs text-muted">
          <input type="checkbox" checked={showReviewed} onChange={(event) => setShowReviewed(event.target.checked)} />
          {t("lossPrevention.alert.showReviewed")}
        </label>
        {rows.length > 0 && (
          <span className="ms-auto">
            <CsvButton fileName={`loss-alerts-${period.from}-${period.to}`} columns={lossAlertCsvColumns(t, (alert) => alertDetail(t, alert))} rows={rows} />
          </span>
        )}
      </header>
      <BlockState status={status} errorMessage={query.error?.message} rows={4}>
        {rows.length === 0 ? (
          <p className="flex items-center gap-2 py-4 text-sm text-muted" data-testid="loss-alerts-none">
            <CheckCircle2 size={16} className="text-success" aria-hidden="true" />{t("lossPrevention.alert.none")}
          </p>
        ) : (
          <table className="w-full border-collapse text-sm" aria-label={t("lossPrevention.view.alerts")}>
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th scope="col" className="py-1 text-start">{t("lossPrevention.alert.col.kind")}</th>
                <th scope="col" className="py-1 text-start">{t("lossPrevention.col.employee")}</th>
                <th scope="col" className="py-1 text-start">{t("lossPrevention.col.shift")}</th>
                <th scope="col" className="py-1 text-start">{t("lossPrevention.alert.col.detail")}</th>
                <th scope="col" className="py-1 text-end">{t("lossPrevention.events.value")}</th>
                <th scope="col" className="py-1 text-start">{t("lossPrevention.alert.col.last")}</th>
                <th scope="col" className="py-1 text-start">{t("lossPrevention.alert.col.review")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((alert) => (
                <Fragment key={alert.key}>
                  <tr className="border-b border-line last:border-b-0" data-alert={alert.kind}>
                    <td className="py-1 font-bold text-ink">{t(`lossPrevention.alert.kind.${alert.kind}`)}</td>
                    <td className="py-1 text-ink">{alert.employeeName ?? "—"}</td>
                    <td className="py-1 text-muted">
                      {alert.shiftId ? (<>{alert.terminalName ?? "—"} <span className="text-xs" dir="ltr">{when(alert.shiftOpenedAtUtc)}</span></>)
                        : (<>{t("lossPrevention.outsideShifts")} <span className="text-xs" dir="ltr">{alert.day}</span></>)}
                    </td>
                    <td className="py-1 text-muted" dir="auto">
                      {alertDetail(t, alert)}
                      {alert.salesOrderId && (
                        <OrderLink salesOrderId={alert.salesOrderId} className="ms-2 text-xs">{t("lossPrevention.alert.openOrder")}</OrderLink>
                      )}
                    </td>
                    <td className="py-1 text-end kit-num" dir="ltr">{money(alert.value)}</td>
                    <td className="py-1 text-xs text-muted" dir="ltr">{when(alert.lastAtUtc)}</td>
                    <td className="py-1">
                      {alert.review ? (
                        <span className="text-xs text-muted" data-testid="loss-alert-reviewed">
                          {t(alert.review.stillCovers ? "lossPrevention.alert.reviewedBy" : "lossPrevention.alert.grewSince", { name: alert.review.reviewedByName ?? "—",
                            at: when(alert.review.reviewedAtUtc) })}
                          {alert.review.note && <span className="block text-ink" dir="auto">{alert.review.note}</span>}
                        </span>
                      ) : null}
                      {(!alert.review || !alert.review.stillCovers) && reviewing !== alert.key && (
                        <Button size="sm" variant="secondary" onClick={() => setReviewing(alert.key)} aria-label={`${t("lossPrevention.alert.review")} ${alert.employeeName ?? ""}`}>
                          {t("lossPrevention.alert.review")}
                        </Button>
                      )}
                    </td>
                  </tr>
                  {reviewing === alert.key && (
                    <tr>
                      <td colSpan={7}><ReviewForm alert={alert} period={period} onDone={() => setReviewing(null)} /></td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        )}
      </BlockState>
    </section>
  );
}
