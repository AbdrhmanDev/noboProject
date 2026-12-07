import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The Sales Orders list on the back-office kit must behave as before: the same server-side query
// (page, page size 80, one status / one order type / one date range, debounced order-number search),
// grouping of the loaded page, list <-> kanban, and a row opens its order.
type Filters = Record<string, unknown>;
const calls: { companyId: string; branchId: string; filters: Filters; enabled: boolean }[] = [];
let result: Record<string, unknown> = {};

vi.mock("../../hooks/useSalesOrders", () => ({
  useSalesOrders: (companyId: string, branchId: string, filters: Filters, enabled: boolean) => {
    calls.push({ companyId, branchId, filters, enabled });
    return result;
  },
}));
vi.mock("../../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key: string, vars?: Record<string, unknown>) => (vars ? `${key} ${JSON.stringify(vars)}` : key) }),
}));
vi.mock("./SalesOrdersKanban", () => ({
  SalesOrdersKanban: ({ columns }: { columns: { key: string; rows: unknown[] }[] }) => (
    <div data-testid="kanban">{columns.map((column) => `${column.key}:${column.rows.length}`).join(",")}</div>
  ),
  SalesOrdersKanbanSkeleton: () => <div data-testid="kanban-skeleton" />,
  SalesOrdersSummary: ({ totalCount }: { totalCount: number }) => <div data-testid="summary">{totalCount}</div>,
}));

import { SalesOrdersListView } from "./SalesOrdersListView";

const order = (id: string, status: string, fulfillmentType: string, payableAmount: number) => ({
  salesOrderId: id, orderNumber: 100000 + Number(id), orderNumberFormatted: `ORD-${100000 + Number(id)}`, status, fulfillmentType,
  restaurantTableCode: fulfillmentType === "DineIn" ? "T4" : null, createdAtUtc: "2026-12-01T10:00:00Z", confirmedAtUtc: null,
  cancelledAtUtc: null, closedAtUtc: null, payableAmount, netPaidAmount: 0, remainingAmount: payableAmount, isFullyPaid: false,
  currencyCode: "SAR", currencyMinorUnitDigits: 2,
});
const ORDERS = [order("1", "Draft", "DineIn", 10.1), order("2", "Confirmed", "Takeaway", 0.2), order("3", "Draft", "Takeaway", 5)];
const lastFilters = () => calls[calls.length - 1].filters;
const onOpenOrder = vi.fn();
const renderList = () => render(<SalesOrdersListView companyId="c1" branchId="b1" canQuery onOpenOrder={onOpenOrder} />);
const openMenu = () => fireEvent.click(screen.getByRole("button", { name: "kit.search.options" }));
const showList = () => fireEvent.click(screen.getByRole("button", { name: "kit.views.list" }));

beforeEach(() => {
  vi.useFakeTimers();
  calls.length = 0;
  onOpenOrder.mockClear();
  result = { data: { items: ORDERS, totalCount: 200, totalPages: 3 }, isLoading: false, isError: false };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("sales orders list on the kit", () => {
  it("asks for page 1 of 80 with no filters, for the given company and branch, and opens on the kanban", () => {
    renderList();
    expect(calls[0]).toMatchObject({ companyId: "c1", branchId: "b1", enabled: true });
    expect(lastFilters()).toEqual({
      pageNumber: 1, pageSize: 80, status: "", fulfillmentType: "", createdFromUtc: undefined, createdToUtc: undefined, orderNumber: "",
    });
    expect(screen.getByTestId("kanban").textContent).toBe("Draft:2,Confirmed:1,Closed:0,Cancelled:0");
    expect(screen.queryByRole("table")).toBeNull();
    // only the two views this page has
    expect(screen.queryByRole("button", { name: "kit.views.graph" })).toBeNull();
    expect(screen.queryByRole("button", { name: "kit.views.pivot" })).toBeNull();
  });

  it("a filter is sent to the server, one value per section, shows as a chip, and goes back to page 1", () => {
    renderList();
    fireEvent.click(screen.getByRole("button", { name: "kit.pager.next" }));
    expect(lastFilters().pageNumber).toBe(2);

    openMenu();
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "salesOrders.status.confirmed" }));
    expect(lastFilters()).toMatchObject({ status: "Confirmed", pageNumber: 1 });
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "salesOrders.status.draft" }));
    expect(lastFilters().status).toBe("Draft"); // replaces, does not add
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "salesOrders.fulfillment.takeaway" }));
    expect(lastFilters()).toMatchObject({ status: "Draft", fulfillmentType: "Takeaway" });

    fireEvent.click(screen.getByRole("button", { name: 'kit.search.removeFacet {"label":"salesOrders.status.draft"}' }));
    expect(lastFilters()).toMatchObject({ status: "", fulfillmentType: "Takeaway", pageNumber: 1 });
    // pressing the active option again clears it
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "salesOrders.fulfillment.takeaway" }));
    expect(lastFilters().fulfillmentType).toBe("");
  });

  it("a date preset sends a created-from / created-to range; the custom range shows its two date inputs", () => {
    renderList();
    openMenu();
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "salesOrders.overview.dateRange.today" }));
    expect(typeof lastFilters().createdFromUtc).toBe("string");
    expect(typeof lastFilters().createdToUtc).toBe("string");
    expect(screen.queryByLabelText("salesOrders.filters.dateFrom")).toBeNull();

    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "salesOrders.overview.dateRange.custom" }));
    expect(screen.getByLabelText("salesOrders.filters.dateFrom")).toBeTruthy();
    expect(screen.getByLabelText("salesOrders.filters.dateTo")).toBeTruthy();
  });

  it("the order-number search is trimmed, sent after 350 ms, and resets the page", () => {
    renderList();
    fireEvent.click(screen.getByRole("button", { name: "kit.pager.next" }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "  100245 " } });
    expect(lastFilters().orderNumber).toBe("");
    act(() => {
      vi.advanceTimersByTime(349);
    });
    expect(lastFilters().orderNumber).toBe("");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(lastFilters()).toMatchObject({ orderNumber: "100245", pageNumber: 1 });
  });

  it("the pager shows the server total and stops at both ends", () => {
    renderList();
    expect(screen.getByTestId("kit-pager-range").textContent).toBe("1-80 / 200");
    expect((screen.getByRole("button", { name: "kit.pager.previous" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "kit.pager.next" }));
    fireEvent.click(screen.getByRole("button", { name: "kit.pager.next" }));
    expect(lastFilters().pageNumber).toBe(3);
    expect(screen.getByTestId("kit-pager-range").textContent).toBe("161-200 / 200");
    expect((screen.getByRole("button", { name: "kit.pager.next" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("the list shows the loaded orders and a row opens its order", () => {
    renderList();
    showList();
    expect(screen.queryByTestId("kanban")).toBeNull();
    const rows = screen.getAllByRole("row").filter((row) => row.hasAttribute("data-row-key"));
    expect(rows.map((row) => row.getAttribute("data-row-key"))).toEqual(["1", "2", "3"]);
    expect(within(rows[0]).getByText("ORD-100001")).toBeTruthy();
    expect(within(rows[0]).getByText("salesOrders.fulfillment.dineIn · T4")).toBeTruthy();
    expect(within(rows[0]).getByText("10.10 SAR")).toBeTruthy();
    expect(screen.queryByRole("checkbox")).toBeNull(); // no selection on this page
    fireEvent.click(rows[1]);
    expect(onOpenOrder).toHaveBeenCalledWith("2");
    fireEvent.keyDown(rows[2], { key: "Enter" });
    expect(onOpenOrder).toHaveBeenLastCalledWith("3");
  });

  it("group by regroups the loaded page without asking the server, with a count and a money total per group", () => {
    const { container } = renderList();
    showList();
    const before = calls.length;
    openMenu();
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "salesOrders.list.groupBy.status" }));
    expect(calls.slice(before).every((call) => call.filters.pageNumber === 1 && call.filters.status === "")).toBe(true);

    const draft = container.querySelector('[data-group-key="Draft"]') as HTMLElement;
    expect(draft.textContent).toContain("salesOrders.status.draft");
    expect(draft.textContent).toContain("(2)");
    expect(draft.querySelector('[data-group-total="total"]')?.textContent).toBe("15.10 SAR");
    expect(container.querySelector('[data-group-key="Confirmed"] [data-group-total="total"]')?.textContent).toBe("0.20 SAR");
    expect(container.querySelector("tfoot")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: 'kit.search.removeFacet {"label":"salesOrders.list.groupBy.status"}' }));
    expect(container.querySelector("[data-group-key]")).toBeNull();
  });

  it("shows loading, the server's error message, and the empty state", () => {
    result = { data: undefined, isLoading: true, isError: false };
    const view = renderList();
    expect(screen.getByTestId("kanban-skeleton")).toBeTruthy();
    expect(screen.queryByTestId("summary")).toBeNull();
    showList();
    expect(screen.getByRole("status").getAttribute("aria-busy")).toBe("true");

    result = { data: undefined, isLoading: false, isError: true, error: { message: "Server said no" } };
    view.rerender(<SalesOrdersListView companyId="c1" branchId="b1" canQuery onOpenOrder={onOpenOrder} />);
    expect(screen.getByText("Server said no")).toBeTruthy();
    expect(screen.getAllByText("salesOrders.error.title").length).toBe(1);

    result = { data: { items: [], totalCount: 0, totalPages: 0 }, isLoading: false, isError: false };
    view.rerender(<SalesOrdersListView companyId="c1" branchId="b1" canQuery onOpenOrder={onOpenOrder} />);
    expect(screen.getByText("salesOrders.empty.message")).toBeTruthy();
    expect(screen.getByTestId("kit-pager-range").textContent).toBe("0");
    expect(screen.getByTestId("summary").textContent).toBe("0");
  });

  it("does not query when the page says it must not", () => {
    render(<SalesOrdersListView companyId="c1" branchId="b1" canQuery={false} onOpenOrder={onOpenOrder} />);
    expect(calls[0].enabled).toBe(false);
  });
});
