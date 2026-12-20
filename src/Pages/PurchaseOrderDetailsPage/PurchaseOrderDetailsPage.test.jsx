import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ order: null, receipts: [], permissions: { "Purchases.View": true, "Purchases.Manage": true, "Purchases.Receive": true } }));

vi.mock("../../i18n/I18nContext", () => ({ useI18n: () => ({ t: (key) => key, lang: "en" }) }));
vi.mock("../../components/AppLayout", () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../../features/companies/context/CompanyContext", () => ({ useCompany: () => ({ currentCompanyId: "c1" }) }));
vi.mock("../../features/branches/context/BranchContext", () => ({ useBranch: () => ({ currentBranchId: "b1" }) }));
vi.mock("../../features/companies/hooks/useCompanies", () => ({
  useHasPermission: (_companyId, permission) => ({ isLoading: false, hasPermission: Boolean(state.permissions[permission]) }),
}));
vi.mock("../../features/procurement/hooks/usePurchaseOrders", () => ({
  usePurchaseOrderDetails: () => ({ data: { order: state.order, receipts: state.receipts }, isLoading: false, isError: false }),
  useSubmitPurchaseOrder: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useCancelPurchaseOrder: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useClosePurchaseOrder: () => ({ isPending: false, mutateAsync: vi.fn() }),
}));
vi.mock("../../features/procurement/components/GoodsReceiptDialog", () => ({ GoodsReceiptDialog: () => <div data-testid="receive-dialog" /> }));

import PurchaseOrderDetailsPage from "./PurchaseOrderDetailsPage";

afterEach(cleanup);

const order = (status) => ({
  purchaseOrderId: "po1", purchaseOrderNumber: 12, purchaseOrderNumberFormatted: "PO-000012", status, supplierName: "Bakery",
  expectedDeliveryDateUtc: null, createdAtUtc: "2026-12-20T10:00:00Z", submittedAtUtc: null, note: null, currencyCode: "SAR", currencyMinorUnitDigits: 2,
  totalAmount: 50,
  lines: [{ purchaseOrderLineId: "l1", inventoryItemName: "Bun", inventoryItemCode: "BUN", orderedQuantity: 10, receivedQuantity: 4, remainingQuantity: 6, unitCost: 5, lineTotal: 50 }],
});

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/purchases/po1"]}>
      <Routes>
        <Route path="/purchases/:purchaseOrderId" element={<PurchaseOrderDetailsPage />} />
      </Routes>
    </MemoryRouter>,
  );

describe("purchase order form (kit)", () => {
  it("shows the PO states as a status bar, a receipts smart button and the actions of a partly received order", () => {
    state.order = order("PartiallyReceived");
    state.receipts = [{ purchaseGoodsReceiptId: "r1", grnNumber: 3, grnNumberFormatted: "GRN-000003", receivedAtUtc: "2026-12-20T11:00:00Z",
      inventoryLocationId: "loc", inventoryLocationCode: "MAIN", inventoryLocationName: "Main", note: null,
      lines: [{ purchaseOrderLineId: "l1", inventoryItemName: "Bun", receivedQuantity: 4 }] }];
    renderPage();

    const current = screen.getByText("procurement.po.status.partiallyReceived").closest("[aria-current]");
    expect(current?.getAttribute("aria-current")).toBe("step");
    expect(screen.getByText("procurement.actions.receiveGoods")).toBeTruthy();
    expect(screen.getByText("procurement.actions.close")).toBeTruthy();
    expect(screen.queryByText("procurement.actions.submit")).toBeNull();
    expect(screen.queryByText("procurement.actions.cancel")).toBeNull(); // a receipt exists

    fireEvent.click(screen.getAllByText("procurement.receipt.history")[0].closest("button"));
    expect(screen.getByText("GRN-000003")).toBeTruthy();
  });

  it("a draft can be submitted, edited and cancelled; a cancelled order shows the exception", () => {
    state.order = order("Draft");
    state.receipts = [];
    renderPage();
    expect(screen.getByText("procurement.actions.submit")).toBeTruthy();
    expect(screen.getByText("procurement.actions.edit")).toBeTruthy();
    expect(screen.getByText("procurement.actions.cancel")).toBeTruthy();
    cleanup();

    state.order = order("Cancelled");
    renderPage();
    expect(screen.getAllByText("procurement.po.status.cancelled").length).toBeGreaterThan(0);
    expect(screen.queryByText("procurement.actions.receiveGoods")).toBeNull();
  });
});
