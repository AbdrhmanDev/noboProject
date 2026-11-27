import { Gift } from "lucide-react";
import { formatMoney } from "../../../../shared/utils/formatters";
import { Metric } from "../PosPrimitives";
import { useI18n } from "../../../../i18n/I18nContext";


function getTaxLabel(t, draftOrder) {
  const summaries = draftOrder?.taxSummaries || [];

  if (!draftOrder?.isTaxEnabled || summaries.length === 0) {
    return t("pos.sum.vat");
  }

  const distinctRates = Array.from(
    new Set(summaries.map((summary) => Number(summary.ratePercent))),
  );

  if (distinctRates.length === 1) {
    return t("pos.sum.vatRate", { rate: distinctRates[0] });
  }

  return t("pos.sum.vatMulti");
}

export function OrderSummary({
  draftOrder,
  subtotal,
  discountValue,
  vat,
  total,
  catalogCurrencyCode,
  shouldShowPaymentPanel,
  netPaidAmount,
  settlementCurrencyCode,
  settlementMinorUnitDigits,
  remainingAmount,
  isFullyPaid,
}) {
  const { t } = useI18n();
  return (
    <div className="mt-2 shrink-0 border-t border-pos-border pt-3 md:mt-0 md:border-t-0 md:pt-0">
      <div className="space-y-1.5 text-[15px]">
        <div className="flex justify-between text-pos-text">
          <span>{t("pos.sum.subtotal")}</span>
          <bdi className="pos-num font-bold">{formatMoney(subtotal, catalogCurrencyCode, 2)}</bdi>
        </div>
        <div className={`flex justify-between ${discountValue > 0 ? "text-pos-warning-text" : "text-pos-muted"}`}>
          <span className="flex items-center gap-1.5">
            {t("pos.sum.discount")}
            {draftOrder?.discount && <Gift size={13} />}
          </span>
          <bdi className="pos-num font-bold">- {formatMoney(discountValue, catalogCurrencyCode, 2)}</bdi>
        </div>
        <div className="flex justify-between text-pos-text">
          <span>{getTaxLabel(t, draftOrder)}</span>
          <bdi className="pos-num font-bold">{formatMoney(vat, catalogCurrencyCode, 2)}</bdi>
        </div>
      </div>
      <div className="mt-2.5 flex items-baseline justify-between border-t-2 border-pos-text pt-2.5">
        <span className="text-[17px] font-black text-pos-text">{t("pos.sum.total")}</span>
        <bdi className="pos-num text-[28px] font-black leading-none text-pos-text">{formatMoney(total, catalogCurrencyCode, 2)}</bdi>
      </div>
      {shouldShowPaymentPanel && (
        <div className="mt-2 grid grid-cols-3 gap-2 text-[10px]">
          <Metric
            label={t("pos.sum.paid")}
            value={formatMoney(netPaidAmount ?? 0, settlementCurrencyCode, settlementMinorUnitDigits)}
            tone="green"
          />
          <Metric
            label={t("pos.sum.refunded")}
            value={formatMoney(
              draftOrder?.refundedAmount ?? 0,
              settlementCurrencyCode,
              settlementMinorUnitDigits,
            )}
            tone="pink"
          />
          <Metric
            label={t("pos.sum.remaining")}
            value={formatMoney(remainingAmount, settlementCurrencyCode, settlementMinorUnitDigits)}
            tone={isFullyPaid ? "green" : "gold"}
          />
        </div>
      )}
    </div>
  );
}
