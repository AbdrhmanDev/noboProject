import { describe, expect, it } from "vitest";
import { effectiveYield, grossFromNet, parseYield } from "./inventoryYield";

describe("recipe yield", () => {
  it("gross = net x 100 / yield, 6 decimals, the same numbers as the backend", () => {
    expect(grossFromNet(50, 90)).toBe(55.555556);
    expect(grossFromNet(0.05, 90)).toBe(0.055556);
    expect(grossFromNet(-0.04, 80)).toBe(-0.05);
    expect(grossFromNet(1, 3)).toBe(33.333333);
    expect(grossFromNet(2, 100)).toBe(2);
    expect(grossFromNet(2, null)).toBe(2);
  });

  it("an override wins, else the item's yield", () => {
    expect(effectiveYield(null, 90)).toBe(90);
    expect(effectiveYield(80, 90)).toBe(80);
    expect(effectiveYield(undefined, undefined)).toBe(100);
  });

  it("1-100 with at most 2 decimals; whole-unit items keep 100; an empty override means the item's", () => {
    expect(parseYield("87.5")).toEqual({ value: 87.5, errorKey: null });
    expect(parseYield("92,25")).toEqual({ value: 92.25, errorKey: null });
    expect(parseYield("0.5").errorKey).toBe("inventory.yield.invalid");
    expect(parseYield("100.5").errorKey).toBe("inventory.yield.invalid");
    expect(parseYield("90.125").errorKey).toBe("inventory.yield.invalid");
    expect(parseYield("90", { allowsFractional: false }).errorKey).toBe("inventory.yield.wholeUnits");
    expect(parseYield("100", { allowsFractional: false })).toEqual({ value: 100, errorKey: null });
    expect(parseYield("", { allowEmpty: true })).toEqual({ value: null, errorKey: null });
    expect(parseYield("").errorKey).toBe("inventory.yield.invalid");
  });
});
