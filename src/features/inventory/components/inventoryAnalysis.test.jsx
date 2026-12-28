import { cleanup, fireEvent, render as rtlRender, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ downloads: [] }));

vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key), lang: "en" }),
}));
vi.mock("../../../shared/utils/csv", () => ({ downloadCsv: (name, columns, rows) => state.downloads.push({ name, columns, rows }) }));
vi.mock("../api/inventoryCountsApi", async (importOriginal) => ({
  ...(await importOriginal()),
  useCounts: () => ({ data: [{ id: "k2", number: 2, postedAtUtc: "2026-12-11T08:00:00Z" }], isLoading: false }),
}));
vi.mock("../api/inventoryAnalysisApi", async (importOriginal) => ({
  ...(await importOriginal()),
  useUsageVariance: () => ({
    data: {
      countId: "k2", countNumber: 2, inventoryLocationId: "main",
      theoreticalValue: 126, wasteValue: 10, manualAdjustmentValue: 4, unexplainedValue: 6,
      categories: [],
      lines: [{
        inventoryItemId: "flour", code: "FLOUR", name: "Flour", unitSymbol: "kg", categoryName: null, openingCountNumber: 1, openingCountedAtUtc: "2026-12-10T07:00:00Z",
        closingCountedAtUtc: "2026-12-11T02:00:00Z", openingQuantity: 100, received: 50, transferredIn: 3, transferredOut: 10, returned: 0, closingQuantity: 70,
        actualUsage: 73, theoreticalUsage: 63, wasteQuantity: 5, manualAdjustmentUsage: 2, unexplainedQuantity: 3,
        theoreticalValue: 126, wasteValue: 10, manualAdjustmentValue: 4, unexplainedValue: 6,
      }],
      notComparable: [{ inventoryItemId: "oil", code: "OIL", name: "Oil", why: "NoEarlierCount" }],
    },
    isLoading: false,
    isError: false,
  }),
  useWasteReport: () => ({
    data: {
      fromDay: "2026-12-10", toDay: "2026-12-11", totalValue: 140, pendingWriteOffValue: 80, bySource: { Expired: 80, Refund: 20, TransitLoss: 40 },
      rows: [
        { day: "2026-12-10", source: "Expired", reference: "WST-4", productVariantId: null, productName: null, inventoryItemId: "patty", code: "PATTY", name: "Patty", unitSymbol: "kg", quantity: 2, value: 80, writeOffStatus: "Pending" },
        { day: "2026-12-10", source: "Refund", reference: "ORD-77", productVariantId: "v1", productName: "Burger — Regular", inventoryItemId: "patty", code: "PATTY", name: "Patty", unitSymbol: "kg", quantity: 0.5, value: 20, voidReason: "Cold", writeOffStatus: "WrittenOff", recordedByName: "Sami", approvedByName: "Mona" },
        { day: "2026-12-11", source: "TransitLoss", reference: "TRF-9", productVariantId: null, productName: null, inventoryItemId: "patty", code: "PATTY", name: "=cmd|calc", unitSymbol: "kg", quantity: 1, value: 40 },
      ],
    },
    isLoading: false,
    isError: false,
  }),
}));

import { UsageVarianceReport, WasteReport } from "./InventoryAnalysisReports";
import { MemoryRouter } from "react-router-dom";
// Report review item ب: the item names are links now.
const render = (ui, options) => rtlRender(<MemoryRouter>{ui}</MemoryRouter>, options);

afterEach(() => {
  cleanup();
  state.downloads = [];
});

describe("usage variance report", () => {
  it("shows waste, manual adjustments and the unexplained rest apart and the items not comparable; no yield warning (theoretical is gross)", () => {
    render(<UsageVarianceReport companyId="c1" branchId="b1" currencyCode="SAR" />);
    expect(screen.queryByText("inventory.analysis.yieldWarning")).toBeNull();
    const table = screen.getByRole("table", { name: "inventory.analysis.report.usage" });
    expect(within(table).getByText("inventory.analysis.manual")).toBeTruthy();
    expect(within(table).getByText("inventory.analysis.unexplained")).toBeTruthy();
    expect(within(table).getByText(/^3 kg$/)).toBeTruthy();
    expect(screen.getByText(/OIL Oil — inventory\.analysis\.why\.NoEarlierCount/)).toBeTruthy();
  });

  it("exports the lines with plain numbers", () => {
    render(<UsageVarianceReport companyId="c1" branchId="b1" currencyCode="SAR" />);
    fireEvent.click(screen.getByText("inventory.analysis.csv").closest("button"));
    const [download] = state.downloads;
    expect(download.name).toBe("usage-variance-CNT-2");
    const manual = download.columns.find((column) => column.header === "inventory.analysis.manual");
    expect(manual.value(download.rows[0])).toBe(2);
    expect(download.columns.find((column) => column.header === "inventory.analysis.transfersNet").value(download.rows[0])).toBe(-7);
  });
});

describe("waste report", () => {
  it("groups by source (reason, refund, transit loss) and exports every row", () => {
    render(<WasteReport companyId="c1" branchId="b1" currencyCode="SAR" />);
    const table = screen.getByRole("table", { name: "inventory.analysis.report.waste" });
    expect(within(table).getByText("inventory.analysis.source.Expired")).toBeTruthy();
    expect(within(table).getByText("inventory.analysis.source.Refund")).toBeTruthy();
    expect(within(table).getByText("inventory.analysis.source.TransitLoss")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("inventory.analysis.groupBy"), { target: { value: "day" } });
    expect(within(screen.getByRole("table", { name: "inventory.analysis.report.waste" })).getByText("2026-12-11")).toBeTruthy();
    fireEvent.click(screen.getByText("inventory.analysis.csv").closest("button"));
    expect(state.downloads[0].rows).toHaveLength(3);
    // Item 7: the part still waiting for its write-off minutes, and the status per row in the CSV.
    expect(screen.getByText(/inventory.writeOff.pendingInReport/)).toBeTruthy();
    const status = state.downloads[0].columns.find((column) => column.header === "inventory.writeOff.wasteStatusColumn");
    expect(state.downloads[0].rows.map(status.value)).toEqual(["inventory.writeOff.wasteStatus.Pending", "inventory.writeOff.wasteStatus.WrittenOff", ""]);
    // A refund recorded as waste ("من مرتجع"): its reason beside the source, who refunded and who approved.
    const header = (key) => state.downloads[0].columns.find((column) => column.header === key);
    expect(header("inventory.analysis.sourceColumn").value(state.downloads[0].rows[1])).toBe("inventory.analysis.source.Refund - Cold");
    expect([header("inventory.analysis.recordedBy").value(state.downloads[0].rows[1]), header("inventory.analysis.approvedBy").value(state.downloads[0].rows[1])]).toEqual(["Sami", "Mona"]);
  });
});
