// Purchase units and unit conversions on the screens: the same rules and rounding as the backend (InventoryQuantityConversion).
// A purchase unit belongs to an item (a carton = 24 cans). Quantities derived by a conversion keep 6 decimals; a receipt / PO line
// value is purchase quantity x price, rounded ONCE to 4 decimals; a base unit cost keeps 6.

function roundHalfAwayFromZero(value, digits) {
  const factor = 10 ** digits;
  const scaled = Math.abs(value) * factor;
  const rounded = Math.round(Number(scaled.toPrecision(15))) / factor;
  return value < 0 ? -rounded : rounded;
}

export const round6 = (value) => roundHalfAwayFromZero(Number(value), 6);
export const toBase = (quantity, factor) => round6(Number(quantity) * Number(factor));
export const fromBase = (baseQuantity, factor) => round6(Number(baseQuantity) / Number(factor));
export const packsPlusLoose = (packs, factor, loose) => round6(Number(packs || 0) * Number(factor) + Number(loose || 0));
export const lineValue = (purchaseQuantity, price) => roundHalfAwayFromZero(Number(purchaseQuantity) * Number(price), 4);
export const baseUnitCostFromPrice = (price, factor) => roundHalfAwayFromZero(Number(price) / Number(factor), 6);
export const isWhole = (value) => Number.isInteger(round6(value));

/** Global units that convert to the base unit: the same dimension, both with a reference factor (g / kg); always the base itself. */
export function compatibleUnits(units, baseUnit) {
  if (!baseUnit) return [];
  const base = units.find((unit) => unit.id === baseUnit.id) || baseUnit;
  return units.filter(
    (unit) =>
      unit.id === base.id ||
      (unit.dimension && unit.dimension === base.dimension && unit.toReferenceFactor != null && base.toReferenceFactor != null),
  );
}

/** A quantity in one global unit as another of the same dimension (150 g -> 0.15 kg); null when they do not convert. */
export function convertUnits(quantity, from, to) {
  if (!from || !to) return null;
  if (from.id === to.id) return Number(quantity);
  if (from.dimension !== to.dimension || from.toReferenceFactor == null || to.toReferenceFactor == null) return null;
  return round6((Number(quantity) * Number(from.toReferenceFactor)) / Number(to.toReferenceFactor));
}

/** "1 Carton = 24 ea" */
export const describeUnit = (unit, baseSymbol) => `1 ${unit.name} = ${Number(unit.factorToBase).toLocaleString("en-US", { maximumFractionDigits: 6 })} ${baseSymbol}`;

/**
 * A recipe quantity entered in some global unit -> what is saved: the base quantity (converted, 6 decimals) and, when the unit is not the
 * base unit, the entry itself (to show the line as it was entered). null when the unit does not convert or the result rounds to 0.
 */
export function recipeEntry(units, baseUnitId, entryUnitId, amount) {
  if (!entryUnitId || entryUnitId === baseUnitId) return { quantity: amount, entryUnitOfMeasureId: null, entryQuantity: null };
  const converted = convertUnits(amount, units.find((unit) => unit.id === entryUnitId), units.find((unit) => unit.id === baseUnitId));
  if (converted === null || converted === 0) return null;
  return { quantity: converted, entryUnitOfMeasureId: entryUnitId, entryQuantity: amount };
}
