import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Dev bug 2026-12-25: an occupied table was disabled in the POS (its check could not be opened from it), and with a sent check on
// screen every table was disabled. Picking now always reaches handleTableSelect; only the "transfer" picker keeps the free-table rule.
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
        { restaurantTableId: "t1", code: "T1", name: null, isOccupied: false, openSalesOrderCount: 0 },
        { restaurantTableId: "t2", code: "T2", name: null, isOccupied: true, openSalesOrderCount: 1 },
      ],
    },
  ],
};

const renderHeader = (props) => {
  const handleTableSelect = vi.fn();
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
      handleTableSelect={handleTableSelect}
      {...props}
    />,
  );
  return handleTableSelect;
};

const tableButton = (code) => screen.getByText(code).closest("button");

describe("POS table grid", () => {
  it("an occupied table can be tapped to open its check", () => {
    const select = renderHeader();
    expect(tableButton("T2").disabled).toBe(false);
    fireEvent.click(tableButton("T2"));
    expect(select).toHaveBeenCalledWith(expect.objectContaining({ restaurantTableId: "t2" }), "pick");
  });

  it("tables stay tappable while a sent check is on screen (a free one starts a new order)", () => {
    const select = renderHeader({ canEditDraft: false });
    expect(tableButton("T1").disabled).toBe(false);
    fireEvent.click(tableButton("T1"));
    expect(select).toHaveBeenCalledWith(expect.objectContaining({ restaurantTableId: "t1" }), "pick");
  });

  it("nothing is tappable while the order is being saved", () => {
    renderHeader({ isDraftMutationPending: true });
    expect(tableButton("T1").disabled).toBe(true);
    expect(tableButton("T2").disabled).toBe(true);
  });
});
