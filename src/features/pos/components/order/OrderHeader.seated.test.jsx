import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Bug A part 2 (dev 2026-12-25, owner decision): the POS showed a table with seated guests and no order as free; it now says "جالسين"
// (pos.table.seated), like the floor screen, and stays tappable (the new order joins that table's session).
vi.mock("../../../../i18n/I18nContext", () => ({ useI18n: () => ({ t: (key) => key, lang: "en", dir: "ltr" }) }));
vi.mock("../../../restaurant/components/RestaurantSeatingOnboarding", () => ({ RestaurantSeatingOnboarding: () => null }));
vi.mock("../../../shortcuts/components/ShortcutHint", () => ({ ShortcutHint: () => null }));

import { OrderHeader } from "./OrderHeader";

afterEach(cleanup);

const seating = {
  data: [
    {
      restaurantFloorId: "f1",
      name: "Hall",
      tables: [
        { restaurantTableId: "t1", code: "T1", name: null, isOccupied: false, isSeated: false, openSalesOrderCount: 0 },
        { restaurantTableId: "t2", code: "T2", name: null, isOccupied: false, isSeated: true, openSalesOrderCount: 0 },
      ],
    },
  ],
};

describe("POS table grid: seated, no order", () => {
  it("says seated on that table only, and it stays tappable", () => {
    render(
      <OrderHeader
        navigate={vi.fn()}
        draftLines={[]}
        customer={null}
        draftOrder={null}
        orderType="DineIn"
        orderTypes={["Takeaway", "DineIn", "Delivery"]}
        canEditDraft
        isDraftMutationPending={false}
        handleOrderTypeChange={vi.fn()}
        restaurantPermissionQuery={{ hasPermission: true }}
        seatingQuery={seating}
        selectedRestaurantTable={null}
        handleTableSelect={vi.fn()}
      />,
    );

    const seated = screen.getByText("T2").closest("button");
    expect(seated.textContent).toContain("pos.table.seated");
    expect(seated.disabled).toBe(false);
    expect(screen.getByText("T1").closest("button").textContent).not.toContain("pos.table.seated");
  });
});
