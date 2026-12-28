// Report review items ب + و: an item in a report opens its card and its movements for the report's period; the movements screen
// (on the kit) opens filtered from the URL and asks for the company's days in UTC.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { I18nProvider } from "../../../i18n/I18nProvider";
import { ItemLinks } from "./ItemLinks";
import { itemCardHref, itemLedgerHref } from "../utils/itemLinks";

const state = vi.hoisted(() => ({ filters: null }));
vi.mock("../hooks/useInventory", () => ({
  useInventoryLocations: () => ({ data: [{ inventoryLocationId: "loc", name: "Main" }] }),
  useActiveInventoryItems: () => ({ data: [{ inventoryItemId: "bun", name: "Bun" }] }),
  useInventoryStockTransactions: (_company, _branch, filters) => {
    state.filters = filters;
    return {
      isLoading: false, isError: false, refetch: () => {},
      data: { pageNumber: 1, totalPages: 1, totalCount: 1, items: [{
        inventoryStockTransactionId: "t1", transactionType: "SaleConsumption", createdAtUtc: "2026-12-28T10:00:00Z", inventoryLocationName: "Main",
        inventoryLocationCode: "MAIN", lineCount: 2, sourceSalesOrderId: "o-1", reason: null, createdByName: "Cashier Sami", createdByUserId: "u1" }] },
    };
  },
  useInventoryStockTransactionDetails: () => ({ isLoading: false, isError: false, data: null }),
}));

const { InventoryLedgerPanel } = await import("./InventoryLedgerPanel");
afterEach(cleanup);
const wrap = (node) => render(<MemoryRouter><I18nProvider>{node}</I18nProvider></MemoryRouter>);

describe("item links", () => {
  it("builds the card and the movements URLs", () => {
    expect(itemCardHref("bun", "loc")).toBe("/inventory?tab=stock&item=bun&location=loc");
    expect(itemLedgerHref("bun", { from: "2026-12-01", to: "2026-12-29" })).toBe("/inventory?tab=ledger&item=bun&from=2026-12-01&to=2026-12-29");
  });

  it("the name opens the card, الحركات the movements over the period; no id = plain name", () => {
    wrap(<ItemLinks itemId="bun" period={{ from: "2026-12-01", to: "2026-12-29" }}>Bun</ItemLinks>);
    expect(screen.getByTestId("item-link").getAttribute("href")).toBe("/inventory?tab=stock&item=bun");
    expect(screen.getByTestId("item-ledger-link").getAttribute("href")).toBe("/inventory?tab=ledger&item=bun&from=2026-12-01&to=2026-12-29");
  });

  it("without an id it is the plain name", () => {
    wrap(<ItemLinks itemId={null}>Gone</ItemLinks>);
    expect(screen.queryByTestId("item-link")).toBeNull();
    expect(screen.getByText("Gone")).toBeTruthy();
  });
});

describe("stock movements on the kit", () => {
  it("opens on one item over a report's period, in the company's days, with names and the order link", () => {
    wrap(<InventoryLedgerPanel companyId="c" branchId="b" canView initialItemId="bun" initialFrom="2026-12-01" initialTo="2026-12-29" />);
    expect(state.filters).toMatchObject({ inventoryItemId: "bun", createdFromUtc: "2026-11-30T21:00:00.000Z", createdToUtc: "2026-12-29T20:59:59.999Z", pageNumber: 1 });
    expect(screen.getByTestId("ledger-from-report")).toBeTruthy();
    expect(screen.getByText("Cashier Sami")).toBeTruthy();
    expect(screen.getByTestId("order-link").getAttribute("href")).toBe("/sales/orders/o-1");
    expect(screen.getByTestId("csv-button")).toBeTruthy();
  });
});
