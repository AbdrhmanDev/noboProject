import { useState } from "react";
import { Package } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { Button, FieldInput } from "../../../shared/components/kit";
import { useItemUnits } from "../api/inventoryItemUnitsApi";
import { packsPlusLoose } from "../utils/inventoryUnits";

const qty = (value) => Number(value).toLocaleString("en-US", { maximumFractionDigits: 6 });

// One count line's quantity: in the base unit (one field), or -- Inventory Phase 3 -- in one of the item's units plus loose base units
// (3 cartons + 5 cans = 77), saved on leaving a field. A line already counted in a unit opens in that mode.
export function CountQuantityCell({ companyId, line, onCount }) {
  const { t } = useI18n();
  const [byUnit, setByUnit] = useState(Boolean(line.entryItemUnitId));
  const unitsQuery = useItemUnits(companyId, line.inventoryItemId, byUnit);
  const units = (unitsQuery.data?.units ?? []).filter((unit) => unit.isActive);
  const [unitId, setUnitId] = useState(line.entryItemUnitId || "");
  const [packs, setPacks] = useState(line.entryUnitQuantity != null ? String(line.entryUnitQuantity) : "");
  const [loose, setLoose] = useState(line.entryLooseQuantity != null ? String(line.entryLooseQuantity) : "");
  const selected = units.find((unit) => unit.itemUnitId === unitId) || (unitId ? null : units.find((unit) => unit.isDefaultPurchaseUnit) || units[0]);
  const total = selected && (packs !== "" || loose !== "") ? packsPlusLoose(packs || 0, selected.factorToBase, loose || 0) : null;

  const saveByUnit = () => {
    if (!selected || (packs === "" && loose === "")) return;
    const unitQuantity = Number(packs || 0);
    const looseQuantity = Number(loose || 0);
    if (!Number.isFinite(unitQuantity) || !Number.isFinite(looseQuantity) || unitQuantity < 0 || looseQuantity < 0) return;
    if (selected.itemUnitId === line.entryItemUnitId && unitQuantity === line.entryUnitQuantity && looseQuantity === line.entryLooseQuantity) return;
    onCount({ inventoryItemId: line.inventoryItemId, itemUnitId: selected.itemUnitId, unitQuantity, looseQuantity });
  };

  if (!byUnit)
    return (
      <span className="flex items-center gap-1" onClick={(event) => event.stopPropagation()}>
        <FieldInput
          type="number"
          min="0"
          step={line.allowsFractionalQuantity ? "0.001" : "1"}
          inputMode="decimal"
          dir="ltr"
          defaultValue={line.countedQuantity ?? ""}
          aria-label={`${t("inventory.counts.counted")} ${line.name}`}
          onBlur={(event) => {
            const raw = event.target.value.trim();
            if (raw === "" || (Number(raw) === line.countedQuantity && !line.entryItemUnitId)) return;
            onCount({ inventoryItemId: line.inventoryItemId, countedQuantity: Number(raw) });
          }}
          className="w-24 text-end"
        />
        <Button size="sm" variant="link" icon={<Package size={13} />} title={t("inventory.units.countByUnit")} aria-label={`${t("inventory.units.countByUnit")} ${line.name}`}
          onClick={() => setByUnit(true)} />
      </span>
    );

  return (
    <span className="flex flex-wrap items-center gap-1" onClick={(event) => event.stopPropagation()}>
      {unitsQuery.isLoading ? (
        <span className="text-xs text-muted">…</span>
      ) : units.length === 0 ? (
        <span className="text-xs text-muted">{t("inventory.units.noneForItem")}</span>
      ) : (
        <>
          <FieldInput type="number" min="0" inputMode="decimal" dir="ltr" value={packs} onChange={(event) => setPacks(event.target.value)} onBlur={saveByUnit}
            aria-label={`${t("inventory.units.packs")} ${line.name}`} className="w-16 text-end" />
          <select value={selected?.itemUnitId || ""} onChange={(event) => setUnitId(event.target.value)} onBlur={saveByUnit}
            aria-label={`${t("inventory.units.unit")} ${line.name}`} className="h-7 border-b border-line bg-transparent text-sm text-ink">
            {units.map((unit) => (
              <option key={unit.itemUnitId} value={unit.itemUnitId}>{unit.name} ({qty(unit.factorToBase)})</option>
            ))}
          </select>
          <span className="text-muted">+</span>
          <FieldInput type="number" min="0" inputMode="decimal" dir="ltr" value={loose} onChange={(event) => setLoose(event.target.value)} onBlur={saveByUnit}
            aria-label={`${t("inventory.units.loose")} ${line.name}`} className="w-16 text-end" />
          <span className="text-sm text-subtle">{line.unitSymbol}</span>
          {total !== null && <span className="kit-num text-xs font-bold text-ink" dir="ltr" data-testid="count-total">= {qty(total)} {line.unitSymbol}</span>}
        </>
      )}
      <Button size="sm" variant="link" onClick={() => setByUnit(false)}>{t("inventory.units.countInBase")}</Button>
    </span>
  );
}
