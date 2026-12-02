// KDS Phase 2: small text rules for the kitchen card.

// Placeholder variant names that never add information (the POS hides "Standard" the same way).
const GENERIC_VARIANTS = new Set(["standard", "default", "regular"]);
const SEPARATORS = /^[\s\-_·–—:/|،,.]+|[\s\-_·–—:/|،,.]+$/g;
const normalize = (value) => (value || "").trim().toLocaleLowerCase();

// The variant name only when it adds information: hidden when it equals the product name; when it
// contains the product name only the rest is kept ("DEMO-Juice-Large" for "DEMO-Juice" -> "Large").
export function variantSuffix(productName, variantName) {
  const variant = (variantName || "").trim();
  const product = (productName || "").trim();
  if (!variant || GENERIC_VARIANTS.has(normalize(variant))) return null;
  if (!product) return variant;
  if (normalize(variant) === normalize(product)) return null;
  const at = normalize(variant).indexOf(normalize(product));
  if (at < 0) return variant;
  const rest = (variant.slice(0, at) + " " + variant.slice(at + product.length)).replace(/\s+/g, " ").replace(SEPARATORS, "");
  return rest || null;
}

// "ORD-100241" -> "100241"
export function shortOrderNumber(orderNumber) {
  if (!orderNumber) return null;
  return String(orderNumber).replace(/^ORD-/i, "");
}
