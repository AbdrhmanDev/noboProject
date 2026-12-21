import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ document: null, posts: [], counted: [], approvals: 0, found: null, added: [] }));

vi.mock("../api/inventoryItemUnitsApi", () => ({
  useItemUnits: () => ({ data: { baseUnitSymbol: "ea", allowsFractionalQuantity: false, units: [{ itemUnitId: "carton", name: "Carton", factorToBase: 24, isActive: true, isDefaultPurchaseUnit: true }] }, isLoading: false }),
}));
vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key), lang: "en" }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("../../companies/context/CompanyContext", () => ({ useCompany: () => ({ currentCompanyId: "c1" }) }));
vi.mock("../../branches/context/BranchContext", () => ({ useBranch: () => ({ currentBranchId: "b1" }) }));
vi.mock("../../companies/hooks/useCompanies", () => ({ useHasPermission: () => ({ isLoading: false, hasPermission: true }) }));
vi.mock("../api/inventoryCountsApi", async (importOriginal) => ({
  ...(await importOriginal()),
  useCount: () => ({ data: state.document, isLoading: false, isError: false }),
  useCounts: () => ({ data: [], isLoading: false, isError: false }),
  useCountOptions: () => ({ data: { locations: [{ inventoryLocationId: "loc", code: "MAIN", name: "Main store", isDefault: true }], items: [] }, isLoading: false }),
  useCategories: () => ({ data: [], isLoading: false }),
  useCountMutation: (_c, _b, run) => ({ isPending: false, mutate: (args, options) => Promise.resolve(run(args)).then((result) => options?.onSuccess?.(result)) }),
  useCountLine: () => ({ isPending: false, mutate: (args, options) => { state.counted.push(args); options?.onSuccess?.(); } }),
  inventoryCountsApi: {
    post: async (_c, _b, _id, acceptUncounted) => {
      state.posts.push(acceptUncounted);
      return { outcome: "Posted", document: state.document };
    },
    approve: async () => {
      state.approvals += 1;
      return { outcome: "Posted", document: state.document };
    },
    findItem: async () => state.found,
    addLine: async (_c, _b, _id, itemId) => {
      state.added.push(itemId);
      return state.document;
    },
  },
}));

import { toast } from "sonner";
import { InventoryCountForm } from "./InventoryCountViews";
import InventoryCountSheetPage from "../../../Pages/InventoryCountSheetPage/InventoryCountSheetPage";
import { parseCountedQuantity } from "../utils/inventoryCounts";

const line = (code, patch = {}) => ({
  inventoryItemId: code.toLowerCase(), code, name: `${code} name`, barcode: null, classification: "Raw", categoryName: null, unitSymbol: "kg", unitName: "Kilogram",
  allowsFractionalQuantity: true, countedQuantity: null, countedAtUtc: null, countedByUserId: null, note: null, snapshotQuantity: 10, expectedQuantity: null,
  varianceQuantity: null, variancePercent: null, unitCost: null, varianceValue: null, isOverThreshold: false, ...patch,
});
const doc = (status, lines, patch = {}) => ({
  id: "k1", number: 4, status, branchId: "b1", inventoryLocationId: "loc", scope: "Full", scopeClassification: null, scopeCategoryId: null, isBlind: false, note: null,
  createdByUserId: "u1", createdAtUtc: "2026-12-21T08:00:00Z", startedAtUtc: "2026-12-21T08:05:00Z", reviewRequestedAtUtc: null, postedAtUtc: null, cancelledAtUtc: null,
  stockTransactionId: null, postedUncountedLineCount: null, lineCount: lines.length, countedCount: lines.filter((l) => l.countedQuantity !== null).length,
  uncountedCount: lines.filter((l) => l.countedQuantity === null).length, showsSystemQuantities: true, showsValues: true,
  overThresholdCount: lines.filter((l) => l.isOverThreshold).length, totalVarianceValue: 49.7, totalGainValue: 60, totalLossValue: -10.3,
  variancePercentThreshold: 5, varianceValueThreshold: 50, approval: null, lines, ...patch,
});
const renderForm = (props = {}) =>
  render(
    <MemoryRouter>
      <InventoryCountForm companyId="c1" branchId="b1" documentId="k1" canCount canAdjust canConfigure currencyCode="SAR" {...props} />
    </MemoryRouter>,
  );

beforeEach(() => {
  state.posts = [];
  state.counted = [];
  state.approvals = 0;
  state.added = [];
  vi.mocked(toast.error).mockClear();
});
afterEach(cleanup);

describe("count form in review", () => {
  it("shows the variance per line, highlights lines over the threshold and totals gain / loss / net", () => {
    state.document = doc("Review", [
      line("FLOUR", { countedQuantity: 45, expectedQuantity: 50, varianceQuantity: -5, variancePercent: -10, unitCost: 2, varianceValue: -10, isOverThreshold: true }),
      line("SALT", { countedQuantity: 199, expectedQuantity: 200, varianceQuantity: -1, variancePercent: -0.5, unitCost: 0.3, varianceValue: -0.3 }),
    ]);
    renderForm();
    expect(screen.getByText("inventory.counts.status.Review").closest("[aria-current]")).toBeTruthy();
    expect(screen.getByText("FLOUR name").closest("tr").className).toContain("bg-warning-soft");
    expect(screen.getByText("SALT name").closest("tr").className).not.toContain("bg-warning-soft");
    expect(screen.getByText("-5")).toBeTruthy();
    expect(screen.getByText(/49\.70 SAR/)).toBeTruthy();
    expect(screen.getByText(/-10\.30 SAR/)).toBeTruthy();
  });

  it("posting with uncounted lines lists them (name and system quantity) and posts only once confirmed", async () => {
    state.document = doc("Review", [line("FLOUR", { countedQuantity: 50, expectedQuantity: 50, varianceQuantity: 0 }), line("CHEESE", { snapshotQuantity: 7 })]);
    renderForm();
    fireEvent.click(screen.getByText("inventory.phase1.post").closest("button"));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("CHEESE name")).toBeTruthy();
    expect(within(dialog).getByText(/inventory\.counts\.systemQty: 7 kg/)).toBeTruthy();
    expect(state.posts).toEqual([]);
    fireEvent.click(within(dialog).getByText('inventory.counts.postSkipping {"count":1}').closest("button"));
    await vi.waitFor(() => expect(state.posts).toEqual([true]));
  });

  it("a pending approval blocks posting and offers approve to an Inventory.Configure user", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    state.document = doc("Review", [line("FLOUR", { countedQuantity: 40, expectedQuantity: 50, varianceQuantity: -10 })], {
      approval: { approvalRequestId: "a1", status: "Pending", expiresAtUtc: "2026-12-22T08:00:00Z", requestedByUserId: "u2", approvedByUserId: null },
    });
    renderForm();
    expect(screen.getByText(/inventory\.counts\.awaitingApproval/)).toBeTruthy();
    expect(screen.getByText("inventory.phase1.post").closest("button").disabled).toBe(true);
    fireEvent.click(screen.getByText("inventory.counts.approve").closest("button"));
    await vi.waitFor(() => expect(state.approvals).toBe(1));
  });

  it("a blind count shows a counter no system quantity, variance or cost", () => {
    state.document = doc("InProgress", [line("FLOUR", { snapshotQuantity: null })], { isBlind: true, showsSystemQuantities: false, showsValues: false });
    renderForm({ canAdjust: false, canConfigure: false });
    expect(screen.getByText("inventory.counts.blindNotice")).toBeTruthy();
    expect(screen.queryByText("inventory.counts.expected")).toBeNull();
    expect(screen.queryByText("inventory.counts.variance")).toBeNull();
    expect(screen.queryByText("inventory.counts.avgCost")).toBeNull();
    expect(screen.queryByText("inventory.phase1.post")).toBeNull();
    expect(screen.getByText("inventory.counts.openSheet")).toBeTruthy();
  });
});

describe("counting screen", () => {
  const renderSheet = () =>
    render(
      <MemoryRouter initialEntries={["/inventory/counts/k1/sheet"]}>
        <Routes>
          <Route path="/inventory/counts/:countId/sheet" element={<InventoryCountSheetPage />} />
        </Routes>
      </MemoryRouter>,
    );

  it("big boxes with the unit beside them; Enter saves the number; whole units refuse a fraction", () => {
    state.document = doc("InProgress", [line("FLOUR"), line("EGGS", { unitSymbol: "pc", unitName: "Piece", allowsFractionalQuantity: false })], { isBlind: true, showsSystemQuantities: false });
    renderSheet();
    expect(screen.getByText('inventory.counts.sheet.progress {"counted":0,"total":2}')).toBeTruthy();
    expect(screen.queryByText(/inventory\.counts\.sheet\.system/)).toBeNull();   // blind
    const flour = screen.getByLabelText("inventory.counts.counted FLOUR name (kg)");
    fireEvent.change(flour, { target: { value: "12,5" } });
    fireEvent.keyDown(flour, { key: "Enter" });
    expect(state.counted).toEqual([{ inventoryItemId: "flour", countedQuantity: 12.5 }]);

    const eggs = screen.getByLabelText("inventory.counts.counted EGGS name (pc)");
    fireEvent.change(eggs, { target: { value: "2.5" } });
    fireEvent.keyDown(eggs, { key: "Enter" });
    expect(state.counted).toHaveLength(1);
    expect(toast.error).toHaveBeenCalledWith('inventory.counts.sheet.wholeOnly {"unit":"Piece"}');
  });

  it("a scanned code not on the count is found and added after confirming", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    state.document = doc("InProgress", [line("FLOUR")]);
    state.found = "milk";
    renderSheet();
    const scan = screen.getByLabelText("inventory.counts.sheet.scanPlaceholder");
    fireEvent.change(scan, { target: { value: "6281000123" } });
    fireEvent.keyDown(scan, { key: "Enter" });
    await vi.waitFor(() => expect(state.added).toEqual(["milk"]));
  });
});

describe("parseCountedQuantity", () => {
  it("accepts 0 and more, a comma as the decimal sign, whole numbers only for whole units", () => {
    expect(parseCountedQuantity("0", false)).toBe(0);
    expect(parseCountedQuantity(" 3,25 ", true)).toBe(3.25);
    expect(parseCountedQuantity("3.5", false)).toBeNull();
    expect(parseCountedQuantity("-1", true)).toBeNull();
    expect(parseCountedQuantity("abc", true)).toBeNull();
    expect(parseCountedQuantity("", true)).toBeNull();
  });
});
