// The full-draft request (POST create / PUT .../draft). The backend REPLACES the whole draft on every
// update -- lines, discount, customer, table and the kitchen notes (order and line). So every caller
// must start from what it loaded and only override what it is changing; anything left out is wiped.

const blankToNull = (value) => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
};

// ByWeight lines must always re-serialize their modifiers as `modifierSelections` (option +
// independent quantity), never `modifierOptionIds` -- the latter would silently collapse a genuine
// "2 sauces" selection back to a flat, quantity-less presence the moment ANY other line is edited.
//
// Scale Label Barcodes Phase 1: for the same reason, every ByWeight line re-sends its own
// weightSource (and a ScaleLabel line its raw scaleLabelBarcode) on every update -- the backend
// re-verifies a label each time. A line with no recorded source sends none (stays unknown).
//
// KDS Phase 1: each line re-sends its kitchen note, so editing another line never drops it.
export function mapDraftLinesToRequest(lines = []) {
  return lines.map((line) => {
    const base = { productVariantId: line.productVariantId, quantity: Number(line.quantity) };
    if (line.sellingMode === "ByWeight" && line.weightSource) {
      base.weightSource = line.weightSource;
      if (line.weightSource === "ScaleLabel" && line.scaleLabelBarcode) {
        base.scaleLabelBarcode = line.scaleLabelBarcode;
      }
    }
    const kitchenNote = blankToNull(line.kitchenNote);
    if (kitchenNote) base.kitchenNote = kitchenNote;

    const modifiers = line.modifiers || [];
    if (line.sellingMode === "ByWeight" && modifiers.length > 0) {
      return {
        ...base,
        modifierSelections: modifiers.map((modifier) => ({
          modifierOptionId: modifier.modifierOptionId,
          quantity: Number(modifier.quantity),
        })),
      };
    }

    return {
      ...base,
      modifierOptionIds: modifiers.map((modifier) => modifier.modifierOptionId),
    };
  });
}

export function draftDiscountInput(draft) {
  return draft?.discount
    ? {
        type: draft.discount.type,
        value: Number(draft.discount.requestedValue),
        reason: draft.discount.reason,
      }
    : null;
}

export function buildDraftRequest({
  lines,
  discount = null,
  fulfillmentType,
  restaurantTableId = null,
  customerId = null,
  kitchenNote = null,
}) {
  return {
    fulfillmentType,
    restaurantTableId: fulfillmentType === "DineIn" ? restaurantTableId : null,
    customerId,
    lines,
    discount,
    kitchenNote: blankToNull(kitchenNote),
  };
}

// An update that starts from the loaded draft and changes only `overrides` (e.g. { customerId } or
// { fulfillmentType, restaurantTableId } or { kitchenNote }). Everything else -- the kitchen notes
// included -- is carried over as loaded.
export function buildDraftUpdateRequest(draft, overrides = {}) {
  return {
    ...buildDraftRequest({
      lines: mapDraftLinesToRequest(draft.lines),
      discount: draftDiscountInput(draft),
      fulfillmentType: draft.fulfillmentType,
      restaurantTableId: draft.restaurantTableId ?? null,
      customerId: draft.customerId ?? null,
      kitchenNote: draft.kitchenNote ?? null,
      ...overrides,
    }),
    expectedDraftVersion: draft.draftVersion,
  };
}

// KDS Phase 2 -- which existing request line a PerUnit add/edit may merge into. Same variant, same
// modifier set AND the same kitchen note (blank = no note): a line carrying a note is its own line
// ("no onions" and "extra spicy" burgers stay two lines), so a plain tap never lands on it.
export const modifierKey = (ids) => (ids ?? []).slice().sort().join("|");
export const noteKey = (note) => blankToNull(note) ?? "";

export function findMergeTarget(requestLines, { productVariantId, modifierOptionIds, kitchenNote = null, excludeIndex = -1 }) {
  const key = modifierKey(modifierOptionIds);
  const note = noteKey(kitchenNote);
  return requestLines.findIndex(
    (line, index) =>
      index !== excludeIndex &&
      line.productVariantId === productVariantId &&
      // a ByWeight line has no modifierOptionIds and is never a merge target
      Array.isArray(line.modifierOptionIds) &&
      modifierKey(line.modifierOptionIds) === key &&
      noteKey(line.kitchenNote) === note,
  );
}

// Sets one line's kitchen note (by its position in the loaded draft), leaving every other line as is.
export function withLineKitchenNote(draftLines, index, kitchenNote) {
  const requestLines = mapDraftLinesToRequest(draftLines);
  if (index < 0 || index >= requestLines.length) return null;
  const note = blankToNull(kitchenNote);
  const next = { ...requestLines[index] };
  delete next.kitchenNote;
  requestLines[index] = note ? { ...next, kitchenNote: note } : next;
  return requestLines;
}
