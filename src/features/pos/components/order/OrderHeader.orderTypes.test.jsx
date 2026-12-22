import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { availableOrderTypes, DEFAULT_ORDER_TYPE } from "../../utils/orderTypes";

// Owner decision 2026-12-22: with RESTAURANT off the POS shows no Dine-in button; Takeaway is the default.
vi.mock("../../../../i18n/I18nContext", () => ({ useI18n: () => ({ t: (key) => key, lang: "en", dir: "ltr" }) }));
vi.mock("../../../restaurant/components/RestaurantSeatingOnboarding", () => ({ RestaurantSeatingOnboarding: () => null }));
vi.mock("../../../shortcuts/components/ShortcutHint", () => ({ ShortcutHint: () => null }));

import { OrderHeader } from "./OrderHeader";

afterEach(cleanup);

const renderHeader = (orderTypes, onChange = vi.fn()) =>
  render(
    <OrderHeader
      navigate={vi.fn()}
      draftLines={[]}
      customer={null}
      draftOrder={null}
      orderType={DEFAULT_ORDER_TYPE}
      orderTypes={orderTypes}
      canEditDraft
      isDraftMutationPending={false}
      handleOrderTypeChange={onChange}
      restaurantPermissionQuery={{ hasPermission: false }}
      seatingQuery={{ data: null }}
    />,
  );

describe("POS order types", () => {
  it("RESTAURANT off: Takeaway (default) and Delivery only", () => {
    expect(availableOrderTypes(false)).toEqual(["Takeaway", "Delivery"]);
    expect(DEFAULT_ORDER_TYPE).toBe("Takeaway");
    const onChange = vi.fn();
    renderHeader(availableOrderTypes(false), onChange);
    expect(screen.queryByText("pos.type.DineIn")).toBeNull();
    expect(screen.getByText("pos.type.Takeaway").closest("button").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByText("pos.type.Delivery"));
    expect(onChange).toHaveBeenCalledWith("Delivery");
  });

  it("RESTAURANT on: Dine-in is offered", () => {
    expect(availableOrderTypes(true)).toEqual(["Takeaway", "DineIn", "Delivery"]);
    renderHeader(availableOrderTypes(true));
    expect(screen.getByText("pos.type.DineIn")).not.toBeNull();
  });
});
