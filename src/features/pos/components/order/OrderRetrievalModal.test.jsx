import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const useRetrievableSalesOrders = vi.fn(() => ({ data: null, isLoading: false, hasNextPage: false }));
vi.mock("../../../sales-orders/hooks/useDraftSalesOrder", () => ({
  useRetrievableSalesOrders: (...args) => useRetrievableSalesOrders(...args),
}));
vi.mock("../PosModal", () => ({ PosModal: ({ children }) => <div>{children}</div> }));

import { OrderRetrievalModal } from "./OrderRetrievalModal";

afterEach(() => {
  cleanup();
  useRetrievableSalesOrders.mockClear();
});

describe("order retrieval", () => {
  it("lists closed orders only on the explicit Closed filter (to refund them)", () => {
    render(<OrderRetrievalModal currentCompanyId="c1" currentBranchId="b1" onClose={() => {}} onSelectOrder={() => {}} />);
    expect(useRetrievableSalesOrders.mock.calls.at(-1)[2].status).toBe("");
    fireEvent.click(screen.getByText("Closed"));
    expect(useRetrievableSalesOrders.mock.calls.at(-1)[2].status).toBe("Closed");
  });
});
