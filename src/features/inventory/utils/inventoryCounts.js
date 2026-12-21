import { ROUTES } from "../../../utils/routes";

// The storeroom counting screen of one count (phone / tablet).
export const countSheetPath = (countId) => ROUTES.INVENTORY_COUNT_SHEET.replace(":countId", countId);

// Parses what was typed in a count box: a number of 0 or more; whole units must stay whole. null = not valid.
export function parseCountedQuantity(raw, allowsFractional) {
  const text = String(raw ?? "").trim().replace(",", ".");
  if (text === "" || !/^\d+(\.\d+)?$/.test(text)) return null;
  const value = Number(text);
  if (!Number.isFinite(value) || value < 0) return null;
  if (!allowsFractional && !Number.isInteger(value)) return null;
  return value;
}
