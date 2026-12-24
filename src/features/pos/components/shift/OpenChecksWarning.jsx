import { useQuery } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { getOpenChecks } from "../../api/posApi";
import { formatMoney } from "../../../../shared/utils/formatters";
import { useI18n } from "../../../../i18n/I18nContext";

// Open check slice 4 (owner decision 5): before closing a shift, the branch's dine-in checks still open, with what is left to pay.
// Closing stays allowed -- the money counts in the shift that receives it.
export function OpenChecksWarning({ companyId, branchId, currencyCode, minorUnitDigits = 2, enabled = true }) {
  const { t } = useI18n();
  const query = useQuery({
    queryKey: ["pos", "open-checks", companyId, branchId],
    queryFn: () => getOpenChecks(companyId, branchId),
    enabled: Boolean(companyId && branchId) && enabled,
    retry: false,
  });
  const checks = query.data ?? [];
  if (!checks.length) return null;

  const money = (value) => formatMoney(Number(value) || 0, currencyCode, minorUnitDigits);
  const remaining = checks.reduce((sum, check) => sum + (Number(check.remainingAmount) || 0), 0);

  return (
    <div className="mt-3 rounded-xl bg-warning-soft px-3.5 py-2.5 text-sm text-warning" data-testid="open-checks-warning">
      <div className="flex items-center gap-1.5 font-extrabold">
        <AlertTriangle size={15} />
        {t("pos.closeShift.openChecks", { count: checks.length })} · <bdi className="pos-num">{money(remaining)}</bdi>
      </div>
      <p className="mt-0.5 text-xs">{t("pos.closeShift.openChecksHint")}</p>
      <ul className="mt-1.5 max-h-28 space-y-0.5 overflow-y-auto text-xs">
        {checks.map((check) => (
          <li key={check.salesOrderId} className="flex justify-between gap-2">
            <span>
              {check.tableName || check.tableCode || "—"} · {check.dailyOrderNumber ? `#${check.dailyOrderNumber}` : check.orderNumber}
              {check.hasPendingLines ? ` · ${t("pos.closeShift.openChecksUnsent")}` : ""}
            </span>
            <bdi className="pos-num font-bold">{money(check.remainingAmount)}</bdi>
          </li>
        ))}
      </ul>
    </div>
  );
}
