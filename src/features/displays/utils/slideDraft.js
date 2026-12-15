// Editing slides on the admin page: a local draft list, saved as a whole (PUT .../slides with the version it started from).

let localId = 0;
export const newKey = () => `new-${++localId}`;

export function fromAdmin(slide) {
  return {
    key: slide.slideId,
    slideId: slide.slideId,
    type: slide.type,
    enabled: slide.enabled,
    productVariantId: slide.productVariantId,
    titleAr: slide.titleAr ?? "",
    titleAlt: slide.titleAlt ?? "",
    subtitleAr: slide.subtitleAr ?? "",
    subtitleAlt: slide.subtitleAlt ?? "",
    priceOverride: slide.priceOverride === null || slide.priceOverride === undefined ? "" : String(slide.priceOverride),
    imageSource: slide.imageSource,
    hasCustomImage: slide.hasCustomImage,
    imageUrl: slide.imageUrl,
    durationSeconds: slide.durationSeconds,
    showCounter: slide.showCounter,
    windows: slide.windows.map((window) => ({ ...window })),
  };
}

export function newDraft(type) {
  return {
    key: newKey(),
    slideId: null,
    type,
    enabled: true,
    productVariantId: null,
    titleAr: "",
    titleAlt: "",
    subtitleAr: "",
    subtitleAlt: "",
    priceOverride: "",
    imageSource: type === "BestSellers" ? "None" : "Product",
    hasCustomImage: false,
    imageUrl: null,
    durationSeconds: 10,
    showCounter: type !== "Promo",
    windows: [],
  };
}

const text = (value) => (value?.trim() ? value.trim() : null);

export function toInput(draft) {
  const product = draft.type === "BestSellers" ? null : draft.productVariantId || null;
  return {
    slideId: draft.slideId,
    type: draft.type,
    enabled: draft.enabled,
    productVariantId: product,
    titleAr: text(draft.titleAr),
    titleAlt: text(draft.titleAlt),
    subtitleAr: text(draft.subtitleAr),
    subtitleAlt: text(draft.subtitleAlt),
    priceOverride: draft.priceOverride === "" || draft.priceOverride === null ? null : Number(draft.priceOverride),
    imageSource: draft.imageSource === "Product" && !product ? "None" : draft.imageSource,
    durationSeconds: Number(draft.durationSeconds) || 10,
    showCounter: draft.showCounter,
    windows: draft.windows,
  };
}

/**
 * The POS price when the slide's own price differs from it (the cashier will charge the POS price), else null.
 * Compared at 2 decimals, the way both are shown.
 */
export function priceWarning(draft, product) {
  if (!product || draft.priceOverride === "" || draft.priceOverride === null || draft.priceOverride === undefined) return null;
  const override = Math.round(Number(draft.priceOverride) * 100);
  return Number.isFinite(override) && override !== Math.round(Number(product.posPrice) * 100) ? product.posPrice : null;
}

export const move = (list, index, by) => {
  const target = index + by;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
};
