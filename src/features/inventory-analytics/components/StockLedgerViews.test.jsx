import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// Inventory phase 2, items 5 + 6: the stock ledger (columns, totals per location, the bridge to COGS, "not costed" cells, the items
// without a cost, the drill-down with its documents and CSV) and the valuation as of a day -- plus the helpers.
const state = vi.hoisted(() => ({ ledger: null, lines: null, valuation: null, asked: [], csv: [], writeOff: false }));
vi.mock("../../feature-flags/hooks/useFeatures", () => ({ useFeature: () => ({ enabled: state.writeOff, isLoading: false }) }));
vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ lang: "en", t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key) }),
}));
vi.mock("../../companies/context/CompanyContext", () => ({ useCompany: () => ({ currentCompanyId: "c" }) }));
vi.mock("../../branches/context/BranchContext", () => ({ useBranch: () => ({ currentBranchId: "b" }) }));
vi.mock("../../inventory/hooks/useInventory", () => ({
  useOperationalInventoryLocations: () => ({ data: [{ inventoryLocationId: "l1", name: "Main" }] }),
}));
vi.mock("../../../shared/utils/csv", () => ({ downloadCsv: (name, columns, rows) => state.csv.push({ name, columns, rows }) }));
vi.mock("../api/inventoryAnalyticsApi", () => ({
  useStockLedger: (companyId, scope, from, to, enabled) => {
    state.asked.push({ report: "ledger", scope, from, to, enabled });
    return { data: state.ledger, isLoading: false, isError: false };
  },
  useStockLedgerLines: (companyId, branchId, locationId, itemId, from, to) => {
    state.asked.push({ report: "lines", branchId, locationId, itemId, from, to });
    return { data: state.lines, isLoading: false, isError: false };
  },
  useStockValuation: (companyId, scope, date, enabled) => {
    state.asked.push({ report: "valuation", scope, date, enabled });
    return { data: state.valuation, isLoading: false, isError: false };
  },
  // StockHealthViews' own hooks (the shared pieces live in that file).
  useCogs: () => ({}), useDaysOnHand: () => ({}), useSlowStock: () => ({}), useTurnover: () => ({}),
}));

import { StockLedgerView, StockValuationView } from "./StockLedgerViews";
import { columnKey, documentLink, ledgerCsvColumns, ledgerDifference, uncostedReasons, valuationCsvColumns } from "../utils/stockLedger";

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} disconnect() {} unobserve() {} };
});
afterEach(() => {
  cleanup();
  Object.assign(state, { ledger: null, lines: null, valuation: null, asked: [], csv: [] });
});

const cell = (quantity, value, uncostedLines = 0) => ({ quantity, value, uncostedLines });
const beefColumns = () => ({
  opening: cell(10, 100), receipts: cell(5, 60), transfersIn: cell(0, 0), revaluation: cell(0, 0), salesReturns: cell(0.2, 2.2), sales: cell(2, 22),
  transfersOut: cell(4.5, 49.5), transitLoss: cell(0.5, 5.5), waste: cell(1, 11), countVariance: cell(-0.5, -5.5), manualAdjustments: cell(1, 11),
  closing: cell(7.7, 79.7),
});
const oilColumns = () => ({
  opening: cell(5, 0, 1), receipts: cell(0, 0), transfersIn: cell(0, 0), revaluation: cell(0, 0), salesReturns: cell(0, 0), sales: cell(1, 0, 1),
  transfersOut: cell(0, 0), transitLoss: cell(0, 0), waste: cell(0, 0), countVariance: cell(0, 0), manualAdjustments: cell(0, 0), closing: cell(4, 0, 2),
});
const row = (code, name, columns, costMissing = false) => ({
  inventoryLocationId: "l1", locationCode: "MAIN", locationName: "Main", branchId: "b", branchName: "B1", inventoryItemId: code.toLowerCase(), code, name,
  unitSymbol: "kg", categoryId: null, categoryName: null, columns, costMissing,
});
const uncostedOil = { inventoryItemId: "z", code: "Z", name: "Oil", unitSymbol: "l", inventoryLocationId: "l1", locationCode: "MAIN", locationName: "Main",
  branchId: "b", branchName: "B1", quantityOnHand: 4, noCostNow: true, unvaluedLines: 1, zeroCostLines: 1 };
const ledger = () => ({
  fromDay: "2026-11-29", toDay: "2026-12-28", timeZone: "UTC", scope: "Branch", branchId: "b", inventoryLocationId: null,
  totals: { ...beefColumns(), closing: cell(0, 79.7, 2) }, costMissing: true, uncostedLines: 2,
  locations: [{ inventoryLocationId: "l1", code: "MAIN", name: "Main", branchId: "b", branchName: "B1", itemCount: 2, columns: beefColumns(), costMissing: true }],
  rows: [row("X", "Beef", beefColumns()), row("Z", "Oil", oilColumns(), true)],
  cogsLink: { sales: 22, salesReturns: 2.2, refundWaste: 5.5, voidWaste: 3.3, cogsSold: 11 },
  uncosted: [uncostedOil],
});

const wrap = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe("StockLedgerView", () => {
  // Item 7: the two write-off columns only with inventory.writeOff on and something in them.
  it("shows the write-off columns only for a company with pending write-off and movements in them", () => {
    const heldBeef = { ...beefColumns(), waste: cell(0, 0), writeOffHold: cell(-1, -11), writtenOff: cell(0, 0) };
    const header = "inventoryAnalytics.ledger.col.writeOffHold";
    state.writeOff = false;
    state.ledger = { ...ledger(), rows: [row("X", "Beef", heldBeef)] };
    wrap(<StockLedgerView />);
    expect(screen.queryAllByText(header)).toHaveLength(0);
    cleanup();
    state.writeOff = true;
    state.ledger = ledger();
    wrap(<StockLedgerView />);
    expect(screen.queryAllByText(header)).toHaveLength(0);                     // on, but nothing moved
    cleanup();
    state.ledger = { ...ledger(), rows: [row("X", "Beef", heldBeef)] };
    wrap(<StockLedgerView />);
    expect(screen.getAllByText(header).length).toBeGreaterThan(0);
    expect(screen.getAllByText("inventoryAnalytics.ledger.col.writtenOff").length).toBeGreaterThan(0);
    state.writeOff = false;
  });

  it("shows the KPIs, the totals per location (balanced), the COGS bridge, the items without a cost, and the rows; CSV exports the rows", () => {
    state.ledger = ledger();
    wrap(<StockLedgerView />);
    expect(state.asked[0]).toMatchObject({ report: "ledger", scope: { branchId: "b", locationId: null }, enabled: true });
    expect(screen.getAllByText("79.70").length).toBeGreaterThan(0);
    expect(within(document.querySelector('[data-ledger-location="l1"]')).getByLabelText("inventoryAnalytics.cogs.balanced")).toBeTruthy();
    expect(screen.getByTestId("ledger-cogs-link").textContent).toContain('"sold":"11.00"');
    const uncosted = screen.getByTestId("uncosted-items");
    expect(within(uncosted).getByText("Oil")).toBeTruthy();
    expect(within(uncosted).getByText("inventoryAnalytics.uncosted.reason.noCostNow {\"zero\":1,\"unvalued\":1}")).toBeTruthy();
    expect(within(uncosted).getByText("inventoryAnalytics.uncosted.fix").getAttribute("href")).toBe("/inventory?tab=valuation");
    // Oil's sales and closing are "not costed (n)", not 0.00.
    const oil = document.querySelector('[data-ledger-row="MAIN:Z"]');
    expect(within(oil).getByText('inventoryAnalytics.ledger.uncosted {"count":2}')).toBeTruthy();
    expect(within(oil).getAllByText('inventoryAnalytics.ledger.uncosted {"count":1}')).toHaveLength(2);
    fireEvent.click(screen.getAllByText("inventory.analysis.csv")[0]);
    expect(state.csv.at(-1).name).toBe(`stock-ledger-${state.asked[0].from}-${state.asked[0].to}`);
    expect(state.csv.at(-1).rows).toHaveLength(2);
  }, 15_000);

  it("filters the rows by the search", () => {
    state.ledger = ledger();
    wrap(<StockLedgerView />);
    fireEvent.change(screen.getByLabelText("inventoryAnalytics.ledger.search"), { target: { value: "bee" } });
    expect(document.querySelector('[data-ledger-row="MAIN:X"]')).toBeTruthy();
    expect(document.querySelector('[data-ledger-row="MAIN:Z"]')).toBeNull();
  });

  it("opens an item's lines: their column, a link to each document of this branch, the running balance; a column filter and CSV", () => {
    state.ledger = ledger();
    state.lines = {
      inventoryItemId: "x", code: "X", name: "Beef", unitSymbol: "kg", inventoryLocationId: "l1", locationCode: "MAIN", locationName: "Main", branchId: "b",
      branchName: "B1", fromDay: "2026-11-29", toDay: "2026-12-28", opening: cell(10, 100), closing: cell(7.7, 79.7), isTruncated: true,
      lines: [
        { stockTransactionId: "t1", kind: "SalesConsumption", column: "Sales", createdAtUtc: "2026-12-10T09:00:00Z", reason: null, quantityDelta: -2, valueDelta: -22,
          unitCost: 11, runningQuantity: 13, runningValue: 138, uncosted: false, branchId: "b", documentType: "SalesOrder", documentId: "o1", documentNumber: "1042",
          salesOrderId: "o1", purchaseOrderId: null },
        { stockTransactionId: "t2", kind: "Waste", column: "Waste", createdAtUtc: "2026-12-10T12:00:00Z", reason: "Waste #77", quantityDelta: -1, valueDelta: -11,
          unitCost: 11, runningQuantity: 12, runningValue: 127, uncosted: false, branchId: "b", documentType: "Waste", documentId: "w1", documentNumber: "77",
          salesOrderId: null, purchaseOrderId: null },
        { stockTransactionId: "t3", kind: "TransferInOtherBranch", column: "TransfersIn", createdAtUtc: "2026-12-10T18:00:00Z", reason: null, quantityDelta: 1,
          valueDelta: 0, unitCost: 0, runningQuantity: 13, runningValue: 127, uncosted: true, branchId: "b2", documentType: "Transfer", documentId: "tr",
          documentNumber: "5", salesOrderId: null, purchaseOrderId: null },
      ],
    };
    wrap(<StockLedgerView />);
    fireEvent.click(screen.getByLabelText('inventoryAnalytics.ledger.open {"name":"Beef","location":"Main"}'));
    expect(state.asked.find((ask) => ask.report === "lines")).toMatchObject({ branchId: "b", locationId: "l1", itemId: "x" });
    const panel = screen.getByTestId("ledger-lines");
    expect(screen.getByTestId("ledger-lines-truncated")).toBeTruthy();
    expect(within(panel).getByText("inventoryAnalytics.ledger.doc.SalesOrder #1042").getAttribute("href")).toBe("/sales/orders/o1");
    expect(within(panel).getByText("inventoryAnalytics.ledger.doc.Waste #77").getAttribute("href")).toBe("/inventory?tab=waste&waste=w1");
    // Another branch's document: its number, no link (the inventory page reads the current branch).
    expect(within(panel).getByText("inventoryAnalytics.ledger.doc.Transfer #5").tagName).toBe("SPAN");
    expect(within(panel).getByText("inventoryAnalytics.ledger.uncostedLine")).toBeTruthy();
    fireEvent.change(within(panel).getByLabelText("inventoryAnalytics.ledger.col.column"), { target: { value: "waste" } });
    expect(panel.querySelectorAll("[data-line]")).toHaveLength(1);
    fireEvent.click(within(panel).getByText("inventory.analysis.csv"));
    expect(state.csv.at(-1).name).toMatch(/^stock-ledger-X-/);
    expect(state.csv.at(-1).rows).toHaveLength(1);
    fireEvent.click(within(panel).getByText("inventoryAnalytics.ledger.lines.close"));
    expect(screen.queryByTestId("ledger-lines")).toBeNull();
  });

  it("does not ask for a custom period longer than allowed", () => {
    state.ledger = ledger();
    wrap(<StockLedgerView />);
    fireEvent.click(screen.getByText("inventoryAnalytics.preset.custom"));
    fireEvent.change(screen.getByLabelText("inventoryAnalytics.filter.from"), { target: { value: "2026-01-01" } });
    fireEvent.change(screen.getByLabelText("inventoryAnalytics.filter.to"), { target: { value: "2026-12-01" } });
    expect(state.asked.at(-1).enabled).toBe(false);
  });
});

describe("StockValuationView", () => {
  it("shows the value per location and item at the end of the day, the not-costed ones, and exports CSV", () => {
    state.valuation = {
      asOfDay: "2026-12-10", asOfUtc: "2026-12-11T00:00:00Z", timeZone: "UTC", scope: "Branch", branchId: "b", inventoryLocationId: null, totalValue: 79.7,
      costMissing: true, uncostedLines: 3,
      locations: [{ inventoryLocationId: "l1", code: "MAIN", name: "Main", branchId: "b", branchName: "B1", itemCount: 2, value: 79.7, costMissing: true }],
      rows: [
        { ...row("X", "Beef"), quantity: 7.7, value: 79.7, averageUnitCost: 10.3506, costMissing: false, uncostedLines: 0 },
        { ...row("Z", "Oil"), quantity: 4, value: 0, averageUnitCost: 0, costMissing: true, uncostedLines: 3 },
      ],
      uncosted: [uncostedOil],
    };
    wrap(<StockValuationView />);
    expect(state.asked[0]).toMatchObject({ report: "valuation", enabled: true });
    expect(within(document.querySelector('[data-valuation-row="MAIN:X"]')).getByText("10.35")).toBeTruthy();
    expect(within(document.querySelector('[data-valuation-row="MAIN:Z"]')).getByText('inventoryAnalytics.ledger.uncosted {"count":3}')).toBeTruthy();
    expect(screen.getByTestId("uncosted-items")).toBeTruthy();
    fireEvent.click(screen.getAllByText("inventory.analysis.csv")[0]);
    expect(state.csv.at(-1).rows).toHaveLength(2);
    fireEvent.change(screen.getByLabelText("inventoryAnalytics.valuation.date"), { target: { value: "2999-01-01" } });
    expect(screen.getByText("inventoryAnalytics.valuation.future")).toBeTruthy();
    expect(state.asked.at(-1).enabled).toBe(false);
  });
});

describe("stock ledger helpers", () => {
  it("adds the columns up, names the columns, links the documents, explains the missing cost", () => {
    expect(ledgerDifference(beefColumns())).toBeCloseTo(0, 6);
    expect(ledgerDifference(beefColumns(), "quantity")).toBeCloseTo(0, 6);
    expect(ledgerDifference({ ...beefColumns(), closing: cell(7.7, 80) })).toBeCloseTo(-0.3, 6);
    expect(columnKey("SalesReturns")).toBe("salesReturns");
    expect(documentLink({ documentType: "Count", documentId: "k", branchId: "b" }, "b")).toBe("/inventory?tab=counts&count=k");
    expect(documentLink({ documentType: "Valuation", documentId: "v", branchId: "b" }, "b")).toBe("/inventory?tab=valuation&valuation=v");
    expect(documentLink({ documentType: "GoodsReceipt", documentId: "g", purchaseOrderId: "p", branchId: "b" }, "b")).toBe("/purchases/p");
    expect(documentLink({ documentType: "CreditNote", documentId: "i", salesOrderId: "o", branchId: "b" }, "b")).toBe("/sales/orders/o");
    expect(documentLink({ documentType: "Count", documentId: "k", branchId: "b2" }, "b")).toBeNull();
    expect(documentLink({ documentType: null, branchId: "b" }, "b")).toBeNull();
    expect(documentLink({ documentType: "WriteOff", documentId: "m", branchId: "b" }, "b")).toBe("/inventory?tab=waste&writeoff=m");
    // An older answer without the item 7 columns still adds up and exports.
    expect(ledgerDifference({ opening: cell(1, 1), closing: cell(1, 1) })).toBe(0);
    expect(uncostedReasons({ noCostNow: true, zeroCostLines: 2, unvaluedLines: 0 })).toEqual([
      "inventoryAnalytics.uncosted.reason.noCostNow", "inventoryAnalytics.uncosted.reason.zeroCost",
    ]);
    const t = (key) => key;
    const columns = ledgerCsvColumns(t);
    expect(columns).toHaveLength(6 + 14 * 2 + 2);   // item 7: + written off, + to / from write-off
    expect(columns.find((column) => column.header === "inventoryAnalytics.ledger.col.sales — inventoryAnalytics.ledger.value").value(row("X", "Beef", beefColumns())))
      .toBe(22);
    expect(valuationCsvColumns(t).map((column) => column.header)).toContain("inventoryAnalytics.valuation.col.average");
  });
});
