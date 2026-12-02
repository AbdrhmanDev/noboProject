import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// KDS Phase 1: the card shows the order number (not a ticket-id fragment), the order and line kitchen
// notes, and moves an Accepted ticket on with "start"; a New ticket at a station that requires the
// accept step is accepted first.
vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key: string, vars?: Record<string, unknown>) => (vars ? `${key} ${JSON.stringify(vars)}` : key) }),
}));
vi.mock("../../devices/components/PrintJobStatusBadge", () => ({ PrintJobStatusBadge: () => null }));

import { KitchenTicketCard } from "./KitchenTicketCard";

const now = Date.parse("2026-12-02T12:00:00Z");
const baseTicket = {
  kitchenTicketId: "0190a1b2-c3d4-7e5f-8a9b-0123456789ab",
  salesOrderId: "order-1",
  kitchenStationId: "grill",
  status: "New",
  createdAtUtc: "2026-12-02T11:58:00Z",
  startedAtUtc: null,
  fulfillmentType: "Takeaway",
  restaurantTable: null,
  orderNumber: "ORD-100245",
  kitchenNote: "no onions on anything",
  createdByName: "Sara",
  items: [
    { kitchenTicketItemId: "i1", salesOrderLineId: "l1", lineNumber: 1, productName: "Burger", variantName: "Burger", quantity: 2,
      salesUnitOfMeasure: { code: "EA", name: "Each", symbol: "ea" }, modifiers: [], kitchenNote: "well done" },
  ],
};

function renderCard(ticket: Record<string, unknown>, props: Record<string, unknown> = {}) {
  const handlers = { onStart: vi.fn(), onReady: vi.fn(), onAccept: vi.fn() };
  render(
    <KitchenTicketCard ticket={ticket} now={now} targetMinutes={15} isFresh={false} canManage busy={false}
      itemSpace={400} printJob={undefined} {...handlers} {...props} />,
  );
  return handlers;
}

describe("KitchenTicketCard", () => {
  afterEach(cleanup);

  it("shows the order number and both kitchen notes", () => {
    renderCard(baseTicket);
    expect(screen.getByText("ORD-100245")).toBeTruthy();
    expect(screen.queryByText(/#89AB/)).toBeNull();
    expect(screen.getByText("well done")).toBeTruthy();
    expect(screen.getByText(/no onions on anything/)).toBeTruthy();
  });

  it("starts a New ticket when the station has no accept step, and accepts it first when it has", () => {
    const plain = renderCard(baseTicket);
    fireEvent.click(screen.getByRole("button", { name: "kitchen.board.start" }));
    expect(plain.onStart).toHaveBeenCalledTimes(1);
    cleanup();

    const accepting = renderCard(baseTicket, { requireAccept: true });
    fireEvent.click(screen.getByRole("button", { name: "kitchen.board.accept" }));
    expect(accepting.onAccept).toHaveBeenCalledTimes(1);
    expect(accepting.onStart).not.toHaveBeenCalled();
  });

  it("starts an Accepted ticket, and marks a Preparing one ready", () => {
    const accepted = renderCard({ ...baseTicket, status: "Accepted" }, { requireAccept: true });
    fireEvent.click(screen.getByRole("button", { name: "kitchen.board.start" }));
    expect(accepted.onStart).toHaveBeenCalledTimes(1);
    cleanup();

    const preparing = renderCard({ ...baseTicket, status: "Preparing" });
    fireEvent.click(screen.getByRole("button", { name: "kitchen.board.ready" }));
    expect(preparing.onReady).toHaveBeenCalledTimes(1);
  });

  it("falls back to the ticket-id fragment when an older response has no order number", () => {
    renderCard({ ...baseTicket, orderNumber: undefined });
    expect(screen.getByText("#89AB")).toBeTruthy();
  });
});
