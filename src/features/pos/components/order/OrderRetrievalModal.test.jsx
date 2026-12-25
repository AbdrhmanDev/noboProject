import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { translations } from "../../../../i18n/translations";

// Real Arabic strings, so the test sees what the cashier sees.
vi.mock("../../../../i18n/I18nContext", async () => {
  const { translations: all } = await import("../../../../i18n/translations");
  return { useI18n: () => ({ t: (key) => all.ar[key] ?? key, lang: "ar", dir: "rtl" }) };
});

const useRetrievableSalesOrders = vi.fn(() => ({ data: null, isLoading: false, hasNextPage: false }));
vi.mock("../../../sales-orders/hooks/useDraftSalesOrder", () => ({
  useRetrievableSalesOrders: (...args) => useRetrievableSalesOrders(...args),
}));
vi.mock("../PosModal", () => ({
  PosModal: ({ title, children }) => (
    <div>
      <h2>{title}</h2>
      {children}
    </div>
  ),
}));

import { OrderRetrievalModal } from "./OrderRetrievalModal";

const ar = translations.ar;

afterEach(() => {
  cleanup();
  useRetrievableSalesOrders.mockReset();
  useRetrievableSalesOrders.mockImplementation(() => ({ data: null, isLoading: false, hasNextPage: false }));
});

const renderModal = () =>
  render(<OrderRetrievalModal currentCompanyId="c1" currentBranchId="b1" onClose={() => {}} onSelectOrder={() => {}} />);

describe("order retrieval", () => {
  it("lists closed orders only on the explicit Closed filter (to refund them)", () => {
    renderModal();
    expect(useRetrievableSalesOrders.mock.calls.at(-1)[2].status).toBe("");
    fireEvent.click(screen.getByRole("button", { name: ar["pos.retrieve.status.Closed"] }));
    expect(useRetrievableSalesOrders.mock.calls.at(-1)[2].status).toBe("Closed");
    expect(screen.getByText(ar["pos.retrieve.emptyClosed"])).toBeTruthy();
  });

  it("is in Arabic and right-to-left: title, filters, search, empty state", () => {
    const { container } = renderModal();
    expect(screen.getByRole("heading", { name: "استرجاع طلب" })).toBeTruthy();
    for (const label of ["الكل", "مسودة", "مؤكد", "مقفول"]) expect(screen.getByRole("button", { name: label })).toBeTruthy();
    expect(screen.getByPlaceholderText(ar["pos.retrieve.search"])).toBeTruthy();
    expect(screen.getByText(ar["pos.retrieve.empty"])).toBeTruthy();
    expect(container.querySelector('[dir="rtl"]')).toBeTruthy();
    expect(container.textContent).not.toMatch(/Retrieve Order|Load more|No active orders|Search order number/);
  });

  it("writes an order row in Arabic (status, type, table, what is left to pay)", () => {
    useRetrievableSalesOrders.mockImplementation(() => ({
      data: {
        pages: [
          {
            items: [
              {
                salesOrderId: "o1",
                status: "Confirmed",
                fulfillmentType: "DineIn",
                restaurantTableCode: "T4",
                isFullyPaid: false,
                remainingAmount: 25,
                payableAmount: 40,
                currencyCode: "SAR",
                updatedAtUtc: new Date().toISOString(),
                orderNumberFormatted: "ORD-100245",
              },
            ],
          },
        ],
      },
      isLoading: false,
      hasNextPage: true,
    }));
    const { container } = renderModal();
    const text = container.textContent;
    for (const part of ["مؤكد", "صالة", "ترابيزة", "T4", "الباقي", "آخر تعديل"]) expect(text).toContain(part);
    expect(screen.getByRole("button", { name: "تحميل المزيد" })).toBeTruthy();
    expect(text).not.toMatch(/Confirmed|Dine-In|Table |Remaining|Updated|ago/);
  });
});
