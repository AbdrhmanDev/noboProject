import { Plus, Trash2 } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { formatMoney } from "../../../shared/utils/formatters";
import { formatPurchaseAmount, purchaseLineTotal } from "../utils/procurementFormatters";
import { baseUnitCostFromPrice, isWhole, toBase } from "../../inventory/utils/inventoryUnits";
import { InventoryItemPicker } from "./InventoryItemPicker";

const INPUT_CLASS = "h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink outline-none focus:border-accent-line disabled:opacity-50";
const qty = (value) => Number(value).toLocaleString("en-US", { maximumFractionDigits: 6 });


// Draft-only editor: quantity/cost text inputs stay decimal-safe by keeping
// the raw string in state and only parsing to a number at save time (the
// parent already does that) — this avoids the classic "0.10" -> "0.1"
// re-render fight controlled numeric inputs cause.
//
// Inventory Phase 3: each line is in the item's base unit or in one of its purchase units (unitsByItem: { [itemId]: { baseUnitSymbol,
// allowsFractionalQuantity, units } }). Quantity and price are then PER THAT UNIT, and the base equivalent shows under the line
// ("= 72 ea @ 1.25"). Picking an item whose units are known preselects its default purchase unit.
//
// currencyCode is the PO's (or, pre-save, the Company's default) currency —
// null only in the brief window before either is known, in which case line
// totals fall back to a numeric-only display (see formatPurchaseAmount).
export function PurchaseOrderLineEditor({ lines, onChange, items, disabled, currencyCode, currencyMinorUnitDigits, unitsByItem = {} }) {
  const { t } = useI18n();

  const addLine = () => {
    onChange([...lines, { key: crypto.randomUUID(), inventoryItemId: "", purchaseUnitId: "", orderedQuantity: "", unitCost: "" }]);
  };

  const updateLine = (key, patch) => {
    onChange(lines.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  };

  const removeLine = (key) => {
    onChange(lines.filter((line) => line.key !== key));
  };

  const selectedIds = lines.map((line) => line.inventoryItemId).filter(Boolean);
  const money = (value) => (currencyCode ? formatMoney(value, currencyCode, currencyMinorUnitDigits ?? undefined) : formatPurchaseAmount(value));

  return (
    <div className="space-y-2">
      <div className="hidden grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] gap-2 px-1 text-xs font-bold uppercase tracking-wide text-subtle lg:grid">
        <span>{t("procurement.po.form.item")}</span>
        <span>{t("inventory.units.unit")}</span>
        <span>{t("procurement.po.form.orderedQuantity")}</span>
        <span>{t("procurement.po.form.unitCost")}</span>
        <span>{t("procurement.po.form.lineTotal")}</span>
        <span />
      </div>

      {lines.map((line) => {
        const info = unitsByItem[line.inventoryItemId];
        const itemUnits = (info?.units || []).filter((unit) => unit.isActive || unit.itemUnitId === line.purchaseUnitId);
        const unit = itemUnits.find((candidate) => candidate.itemUnitId === line.purchaseUnitId);
        const baseSymbol = info?.baseUnitSymbol || items.find((item) => item.inventoryItemId === line.inventoryItemId)?.baseUnitOfMeasure?.symbol || "";
        const quantity = Number(line.orderedQuantity);
        const price = Number(line.unitCost);
        const hasNumbers = line.orderedQuantity !== "" && line.unitCost !== "" && Number.isFinite(quantity) && Number.isFinite(price);
        const baseQuantity = unit && hasNumbers ? toBase(quantity, unit.factorToBase) : null;
        const notWhole = baseQuantity !== null && info?.allowsFractionalQuantity === false && !isWhole(baseQuantity);

        return (
          <div key={line.key} className="rounded-xl border border-line bg-raised p-2.5">
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] lg:items-center">
              <div className="col-span-2 lg:col-span-1">
                <InventoryItemPicker
                  items={items}
                  value={line.inventoryItemId}
                  onChange={(inventoryItemId) => {
                    const preferred = (unitsByItem[inventoryItemId]?.units || []).find((candidate) => candidate.isActive && candidate.isDefaultPurchaseUnit);
                    updateLine(line.key, { inventoryItemId, purchaseUnitId: preferred?.itemUnitId || "" });
                  }}
                  excludeIds={selectedIds.filter((id) => id !== line.inventoryItemId)}
                  disabled={disabled}
                />
              </div>
              <select
                value={line.purchaseUnitId || ""}
                onChange={(event) => updateLine(line.key, { purchaseUnitId: event.target.value })}
                disabled={disabled || !line.inventoryItemId}
                aria-label={t("inventory.units.unit")}
                className={INPUT_CLASS}
              >
                <option value="">{baseSymbol || t("inventory.units.baseUnit")}</option>
                {itemUnits.map((candidate) => (
                  <option key={candidate.itemUnitId} value={candidate.itemUnitId}>
                    {candidate.name} ({qty(candidate.factorToBase)} {baseSymbol})
                  </option>
                ))}
              </select>
              <input
                type="text"
                inputMode="decimal"
                value={line.orderedQuantity}
                onChange={(event) => updateLine(line.key, { orderedQuantity: event.target.value })}
                placeholder={t("procurement.po.form.orderedQuantity")}
                aria-label={t("procurement.po.form.orderedQuantity")}
                disabled={disabled}
                className={INPUT_CLASS}
              />
              <input
                type="text"
                inputMode="decimal"
                value={line.unitCost}
                onChange={(event) => updateLine(line.key, { unitCost: event.target.value })}
                placeholder={unit ? t("inventory.units.pricePer", { unit: unit.name }) : t("procurement.po.form.unitCost")}
                aria-label={t("procurement.po.form.unitCost")}
                disabled={disabled}
                className={INPUT_CLASS}
              />
              <div className="text-sm font-bold text-ink">{money(purchaseLineTotal(line))}</div>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => removeLine(line.key)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-danger bg-danger-soft text-danger hover:brightness-110"
                  aria-label={t("procurement.po.form.removeLine")}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
            {unit && baseQuantity !== null && (
              <div className={`mt-1 px-1 text-xs ${notWhole ? "text-danger" : "text-muted"}`} dir="ltr" data-testid="base-equivalent">
                = {qty(baseQuantity)} {baseSymbol} @ {qty(baseUnitCostFromPrice(price, unit.factorToBase))}
                {notWhole && <span className="ms-2">{t("inventory.units.wholeUnitsOnly")}</span>}
              </div>
            )}
          </div>
        );
      })}

      {!disabled && (
        <button
          type="button"
          onClick={addLine}
          className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line text-sm font-bold text-muted hover:bg-raised"
        >
          <Plus size={14} />
          {t("procurement.po.form.addItem")}
        </button>
      )}
    </div>
  );
}
