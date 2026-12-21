import { FieldInput } from "../../../shared/components/kit";
import { useI18n } from "../../../i18n/I18nContext";
import { effectiveYield, grossFromNet } from "../utils/inventoryYield";

const qty = (value) => Number(value).toLocaleString("en-US", { maximumFractionDigits: 6 });
const pct = (value) => Number(value).toLocaleString("en-US", { maximumFractionDigits: 2 });

/** A recipe line's yield override (empty = the item's yield, shown as the placeholder); saved on leaving the field. */
export function YieldOverrideInput({ line, name, disabled, onSave }) {
  const { t } = useI18n();
  const current = line.yieldPercentOverride === null || line.yieldPercentOverride === undefined ? "" : String(line.yieldPercentOverride);
  return (
    <span className="flex items-center gap-1">
      <FieldInput
        type="text"
        inputMode="decimal"
        dir="ltr"
        defaultValue={current}
        placeholder={String(line.itemYieldPercent ?? 100)}
        disabled={disabled}
        aria-label={`${t("inventory.yield.override")} ${name}`}
        title={t("inventory.yield.overrideHint")}
        onClick={(event) => event.stopPropagation()}
        onBlur={(event) => {
          if (event.target.value.trim() === current) return;
          onSave(event.target.value);
        }}
        className="w-20 text-end"
      />
      <span className="text-sm text-subtle">%</span>
    </span>
  );
}

/** Net (the recipe) and gross (what leaves stock) side by side: "50 g → 55.556 g". */
export function NetGross({ net, line, unitSymbol }) {
  const { t } = useI18n();
  const percent = effectiveYield(line.yieldPercentOverride, line.itemYieldPercent);
  const gross = grossFromNet(net, percent);
  if (percent === 100) return <span className="kit-num text-muted" dir="ltr">{qty(net)} {unitSymbol}</span>;
  return (
    <span className="kit-num" dir="ltr" title={t("inventory.yield.netGrossHint", { yield: pct(percent) })}>
      <span className="text-muted">{qty(net)}</span> → <b>{qty(gross)}</b> {unitSymbol}
      <span className="ms-1 text-xs text-muted">({pct(percent)}%)</span>
    </span>
  );
}
