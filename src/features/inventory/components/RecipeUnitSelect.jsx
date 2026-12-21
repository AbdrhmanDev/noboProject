import { useI18n } from "../../../i18n/I18nContext";
import { compatibleUnits } from "../utils/inventoryUnits";

/** The units a recipe quantity can be entered in: the item's base unit and the global units of the same kind (g for kg). */
export function RecipeUnitSelect({ units, baseUnit, value, onChange, disabled, name, className = "" }) {
  const { t } = useI18n();
  const options = compatibleUnits(units, baseUnit);
  if (options.length <= 1) return <span className="text-sm text-subtle">{baseUnit?.symbol}</span>;
  return (
    <select
      value={value || baseUnit.id}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      aria-label={`${t("inventory.units.entryUnit")}${name ? ` ${name}` : ""}`}
      onClick={(event) => event.stopPropagation()}
      className={`h-8 border-b border-line bg-transparent text-sm text-ink outline-none focus:border-accent disabled:opacity-50 ${className}`}
    >
      {options.map((unit) => (
        <option key={unit.id} value={unit.id}>
          {unit.symbol}
        </option>
      ))}
    </select>
  );
}
