import { describe, expect, it } from "vitest";
import { getTableTone, TABLE_TONES } from "./floorOperationalState";

const session = { restaurantTableSessionId: "s1" };

describe("floor table tone", () => {
  it("paid, still seated has its own colour (open check slice 7)", () => {
    expect(getTableTone({ currentSession: session, activeOrders: [{ status: "Closed", isFullyPaid: true }], operationalState: "PAID_STILL_SEATED" })).toBe("paidSeated");
    expect(TABLE_TONES).toContain("paidSeated");
  });

  it("an unpaid or unsent order still shows first", () => {
    expect(getTableTone({ currentSession: session, activeOrders: [{ status: "Draft", isFullyPaid: false }], operationalState: "PAID_STILL_SEATED" })).toBe("notSent");
    expect(getTableTone({ currentSession: session, activeOrders: [{ status: "Confirmed", isFullyPaid: false }], operationalState: "PAID_STILL_SEATED" })).toBe("inKitchen");
  });

  // Bug A part 2 (dev 2026-12-25): seated with no order yet was green "the order reached the kitchen" -- there is no order.
  it("seated with no order yet has its own tone, not the kitchen one", () => {
    expect(getTableTone({ currentSession: session, activeOrders: [], operationalState: "OCCUPIED" })).toBe("seated");
    expect(TABLE_TONES).toContain("seated");
  });

  it("keeps the other tones as before", () => {
    expect(getTableTone({ currentSession: null, activeOrders: [], operationalState: "AVAILABLE" })).toBe("empty");
  });
});
