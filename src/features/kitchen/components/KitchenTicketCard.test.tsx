import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// KDS Phase 2: the order number (no "ORD-") is the biggest text; the order note sits right under the
// header, before the items; a redundant variant name is trimmed; the one button is Accept (stations
// that require it) -> Start -> Ready; the card turns late at its station's target; tapping elsewhere
// opens the details; a cut card shows "+N more".
vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key: string, vars?: Record<string, unknown>) => (vars ? `${key} ${JSON.stringify(vars)}` : key) }),
}));

import { KitchenTicketCard } from "./KitchenTicketCard";

const created = "2026-12-02T11:58:00Z";
const now = Date.parse("2026-12-02T12:00:00Z");
const baseTicket = {
  kitchenTicketId: "0190a1b2-c3d4-7e5f-8a9b-0123456789ab",
  salesOrderId: "order-1",
  kitchenStationId: "grill",
  status: "New",
  createdAtUtc: created,
  startedAtUtc: null,
  fulfillmentType: "Takeaway",
  restaurantTable: null,
  orderNumber: "ORD-100245",
  kitchenNote: "no onions on anything",
  createdByName: "Sara",
  items: [
    { kitchenTicketItemId: "i1", salesOrderLineId: "l1", lineNumber: 1, productName: "DEMO-Orange-Juice", variantName: "DEMO-Orange-Juice-Large", quantity: 2,
      salesUnitOfMeasure: { code: "EA", name: "Each", symbol: "ea" }, modifiers: [], kitchenNote: "no ice" },
    { kitchenTicketItemId: "i2", salesOrderLineId: "l2", lineNumber: 2, productName: "Burger", variantName: "Burger", quantity: 1,
      salesUnitOfMeasure: { code: "EA", name: "Each", symbol: "ea" }, modifiers: [{ modifierGroupName: "Extras", modifierOptionName: "Cheese", quantity: 1 }] },
  ],
};

function renderCard(ticket: Record<string, unknown>, props: Record<string, unknown> = {}) {
  const handlers = { onAction: vi.fn(), onOpen: vi.fn() };
  const { container } = render(
    <KitchenTicketCard ticket={ticket} now={now} targetMinutes={15} canManage busy={false} {...handlers} {...props} />,
  );
  return { ...handlers, container };
}

describe("KitchenTicketCard", () => {
  afterEach(cleanup);

  it("shows the order number without ORD-, the order note before the items, and trims the variant", () => {
    const { container } = renderCard(baseTicket);
    expect(container.querySelector(".kds-ch .no")?.textContent).toBe("100245");
    const note = container.querySelector(".kds-onote");
    const items = container.querySelector(".kds-items");
    expect(note?.textContent).toBe("no onions on anything");
    expect(note!.compareDocumentPosition(items!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText("Large")).toBeTruthy();                      // "DEMO-Orange-Juice-Large" -> "Large"
    expect(container.querySelectorAll(".kds-it .v")).toHaveLength(1);   // "Burger · Burger" -> no variant
    expect(screen.getByText("no ice")).toBeTruthy();
    expect(screen.getByText(/Cheese/)).toBeTruthy();
    expect(container.querySelector(".kds-card")?.className).toContain("is-new");
    expect(container.querySelector(".kds-ch .cd")?.textContent).toBe("13:00");   // counts down from 15
  });

  it("Accept only at a station that requires it, then Start, then Ready", () => {
    const plain = renderCard(baseTicket);
    fireEvent.click(screen.getByRole("button", { name: "kitchen.board.start" }));
    expect(plain.onAction).toHaveBeenCalledWith(expect.objectContaining({ status: "New" }), "start");
    expect(plain.onOpen).not.toHaveBeenCalled();
    cleanup();

    const accepting = renderCard(baseTicket, { requireAccept: true });
    fireEvent.click(screen.getByRole("button", { name: "kitchen.board.accept" }));
    expect(accepting.onAction).toHaveBeenCalledWith(expect.anything(), "accept");
    cleanup();

    const accepted = renderCard({ ...baseTicket, status: "Accepted" }, { requireAccept: true });
    expect(accepted.container.querySelector(".kds-card")?.className).toContain("is-preparing");   // yellow
    fireEvent.click(screen.getByRole("button", { name: "kitchen.board.start" }));
    expect(accepted.onAction).toHaveBeenCalledWith(expect.anything(), "start");
    cleanup();

    const preparing = renderCard({ ...baseTicket, status: "Preparing" });
    fireEvent.click(screen.getByRole("button", { name: "kitchen.board.ready" }));
    expect(preparing.onAction).toHaveBeenCalledWith(expect.anything(), "ready");
  });

  it("turns late at its station's target and shows +mm:ss", () => {
    const { container } = renderCard(baseTicket, { targetMinutes: 1 });
    expect(container.querySelector(".kds-card")?.className).toContain("is-late");
    expect(container.querySelector(".kds-ch .cd")?.textContent).toBe("+01:00");
  });

  it("opens the details when tapped outside the button; a cut card shows +N more", () => {
    const { onOpen, container } = renderCard(baseTicket, { shown: 1, hidden: 1 });
    fireEvent.click(container.querySelector(".kds-card")!);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(container.querySelectorAll(".kds-it")).toHaveLength(1);
    expect(screen.getByText('kitchen.board.moreItems {"count":1}')).toBeTruthy();
  });

  it("a cancelled ticket is struck through, with no button", () => {
    const { container } = renderCard({ ...baseTicket, status: "Cancelled", cancelledAtUtc: "2026-12-02T11:59:30Z" });
    expect(container.querySelector(".kds-card")?.className).toContain("is-cancelled");
    expect(screen.queryByRole("button", { name: /kitchen.board/ })).toBeNull();
  });
});
