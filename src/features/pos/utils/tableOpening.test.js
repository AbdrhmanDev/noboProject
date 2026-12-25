import { describe, expect, it } from "vitest";
import { payLaterStep, tableCheckChoice, tableTapAction } from "./tableOpening";

const free = { restaurantTableId: "t1", code: "T1", isOccupied: false };
const busy = { restaurantTableId: "t2", code: "T2", isOccupied: true };

describe("one tap on a table (dev bug: tapping did nothing)", () => {
  it("an occupied table opens its check, whatever is on screen", () => {
    expect(tableTapAction({ table: busy, canEditDraftContext: true })).toBe("openCheck");
    expect(tableTapAction({ table: busy, canEditDraftContext: false })).toBe("openCheck");
  });

  it("a free table takes the new order / draft, or starts a new order when a sent check is on screen", () => {
    expect(tableTapAction({ table: free, canEditDraftContext: true })).toBe("assign");
    expect(tableTapAction({ table: free, canEditDraftContext: false })).toBe("startNew");
  });

  it("moving a draft only goes to a free table, and only while the draft can change", () => {
    expect(tableTapAction({ table: free, mode: "transfer", canEditDraftContext: true })).toBe("assign");
    expect(tableTapAction({ table: busy, mode: "transfer", canEditDraftContext: true })).toBe("ignore");
    expect(tableTapAction({ table: free, mode: "transfer", canEditDraftContext: false })).toBe("ignore");
    expect(tableTapAction({ table: null, canEditDraftContext: true })).toBe("ignore");
  });
});

describe("which check an occupied table opens", () => {
  const order = (id, status, table = "t2") => ({ salesOrderId: id, status, restaurantTableId: table });

  it("one open order: that one; several: the cashier picks; none: nothing (stale list)", () => {
    expect(tableCheckChoice([order("o1", "Confirmed")], "t2", null)).toEqual({ kind: "open", salesOrderId: "o1" });
    expect(tableCheckChoice([order("o1", "Confirmed"), order("o2", "Draft")], "t2", null).kind).toBe("pick");
    expect(tableCheckChoice([order("o1", "Closed"), order("o3", "Confirmed", "t9")], "t2", null)).toEqual({ kind: "none" });
  });

  it("the order already on screen is not opened again", () => {
    expect(tableCheckChoice([order("o1", "Confirmed")], "t2", "o1")).toEqual({ kind: "current" });
  });
});

describe("payLaterStep", () => {
  it("a new dine-in order is confirmed (round 1)", () => {
    expect(payLaterStep({ status: "Draft", pendingCount: 3 })).toBe("confirm");
  });
  it("a sent check with new items sends them as the next round", () => {
    expect(payLaterStep({ status: "Confirmed", pendingCount: 2 })).toBe("send");
  });
  it("a sent check with nothing new just goes back to a clean POS", () => {
    expect(payLaterStep({ status: "Confirmed", pendingCount: 0 })).toBe("none");
  });
  it("is not a pay-later situation for a closed or cancelled order", () => {
    expect(payLaterStep({ status: "Closed" })).toBeNull();
    expect(payLaterStep({ status: "Cancelled" })).toBeNull();
  });
});
