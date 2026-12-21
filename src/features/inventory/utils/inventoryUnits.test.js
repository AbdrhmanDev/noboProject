import { describe, expect, it } from "vitest";
import { baseUnitCostFromPrice, compatibleUnits, convertUnits, fromBase, isWhole, lineValue, packsPlusLoose, toBase } from "./inventoryUnits";

const kg = { id: "kg", dimension: "Mass", toReferenceFactor: 1 };
const g = { id: "g", dimension: "Mass", toReferenceFactor: 0.001 };
const l = { id: "l", dimension: "Volume", toReferenceFactor: 1 };
const ea = { id: "ea", dimension: "Count", toReferenceFactor: null };

describe("purchase units and conversions (the backend's numbers)", () => {
  it("cartons, packs plus loose, values and costs", () => {
    expect(toBase(3, 24)).toBe(72);
    expect(fromBase(72, 24)).toBe(3);
    expect(packsPlusLoose(3, 24, 5)).toBe(77);
    expect(lineValue(1, 10)).toBe(10);
    expect(lineValue(3.333333, 10)).toBe(33.3333);
    expect(baseUnitCostFromPrice(30, 24)).toBe(1.25);
    expect(baseUnitCostFromPrice(10, 3)).toBe(3.333333);
    expect(isWhole(toBase(0.5, 24))).toBe(true);
    expect(isWhole(toBase(0.3, 24))).toBe(false);
  });

  it("only units of the same dimension with a factor convert; the base unit always does", () => {
    expect(convertUnits(150, g, kg)).toBe(0.15);
    expect(convertUnits(-20, g, kg)).toBe(-0.02);
    expect(convertUnits(1, l, kg)).toBeNull();
    expect(convertUnits(2, ea, ea)).toBe(2);
    expect(compatibleUnits([kg, g, l, ea], kg).map((unit) => unit.id)).toEqual(["kg", "g"]);
    expect(compatibleUnits([kg, g, l, ea], ea).map((unit) => unit.id)).toEqual(["ea"]);
  });
});

describe("recipe entry units", () => {
  it("150 g for an item kept in kg is saved as 0.15 kg with the entry kept; the base unit keeps no entry", async () => {
    const { recipeEntry } = await import("./inventoryUnits");
    const units = [kg, g, l];
    expect(recipeEntry(units, "kg", "g", 150)).toEqual({ quantity: 0.15, entryUnitOfMeasureId: "g", entryQuantity: 150 });
    expect(recipeEntry(units, "kg", "kg", 0.2)).toEqual({ quantity: 0.2, entryUnitOfMeasureId: null, entryQuantity: null });
    expect(recipeEntry(units, "kg", "l", 1)).toBeNull();
    expect(recipeEntry(units, "kg", "g", 0.0000001)).toBeNull();
  });
});
