import { Ban, ChefHat } from "lucide-react";
import { formatMoney } from "../../../../shared/utils/formatters";
import { useI18n } from "../../../../i18n/I18nContext";
import { formatQuantity } from "../../utils/posFormatters";

// Open check: the items already sent to the kitchen, by round. They are never edited here; a sent item shrinks only by a void with a
// manager's PIN (onVoid). Lines voided down to 0 stay listed (struck through) so the cashier sees what happened.
export function OpenCheckSentLines({ lines, currencyCode, minorUnitDigits = 2, canVoid, onVoid }) {
  const { t } = useI18n();
  if (!lines?.length) return null;

  const rounds = new Map();
  lines.forEach((line) => {
    const round = line.roundNumber ?? 1;
    if (!rounds.has(round)) rounds.set(round, []);
    rounds.get(round).push(line);
  });

  return (
    <div className="mb-2 space-y-2" data-testid="open-check-sent-lines">
      {Array.from(rounds.entries())
        .sort(([a], [b]) => a - b)
        .map(([round, roundLines]) => (
          <div key={round} className="rounded-pos border border-pos-border bg-pos-bg/40">
            <div className="flex items-center gap-1.5 border-b border-pos-border px-3 py-1.5 text-xs font-bold text-pos-muted">
              <ChefHat size={13} />
              {t("pos.openCheck.round", { number: round })}
              <span className="ms-auto font-normal">{t("pos.openCheck.sent")}</span>
            </div>
            <ul>
              {roundLines.map((line) => {
                const voidedAll = Number(line.quantity) === 0;
                const name = line.variantName && line.variantName !== line.productName ? `${line.productName} (${line.variantName})` : line.productName;
                return (
                  <li key={line.salesOrderLineId} className="flex items-center gap-2 px-3 py-2 text-sm">
                    <div className={`min-w-0 flex-1 ${voidedAll ? "text-pos-muted line-through" : ""}`}>
                      <div className="truncate font-bold">
                        <span className="pos-num">{formatQuantity(line.quantity)}</span> × {name}
                      </div>
                      {line.modifiers?.length > 0 && (
                        <div className="truncate text-xs text-pos-muted">{line.modifiers.map((m) => m.modifierOptionName).join("، ")}</div>
                      )}
                      {Number(line.voidedQuantity) > 0 && (
                        <div className="text-xs text-pos-danger-text no-underline">
                          {t("pos.openCheck.voided", { quantity: formatQuantity(line.voidedQuantity) })}
                        </div>
                      )}
                    </div>
                    <span className="pos-num shrink-0 text-sm">{formatMoney(line.discountedAmount ?? line.lineSubtotalAmount, currencyCode, minorUnitDigits)}</span>
                    {canVoid && !voidedAll && (
                      <button
                        type="button"
                        onClick={() => onVoid(line)}
                        title={t("pos.openCheck.voidItem")}
                        aria-label={t("pos.openCheck.voidItem")}
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-pos-border text-pos-danger transition"
                      >
                        <Ban size={15} />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
    </div>
  );
}
