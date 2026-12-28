import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ document: null, created: [], updated: [], posts: 0, approvals: 0 }));

vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key), lang: "en" }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("../api/inventoryWasteApi", async (importOriginal) => ({
  ...(await importOriginal()),
  useWaste: () => ({ data: state.document, isLoading: false, isError: false }),
  useWasteList: () => ({ data: [], isLoading: false, isError: false }),
  useWasteOptions: () => ({
    data: {
      locations: [{ inventoryLocationId: "loc", code: "MAIN", name: "Main store", isDefault: true }],
      items: [{ inventoryItemId: "patty", code: "PATTY", name: "Patty", barcode: null, unitSymbol: "kg", categoryName: null, classification: "Raw" }],
      variants: [{ productVariantId: "burger", productName: "Burger", variantName: "Regular", sellingMode: "PerUnit", salesUnitSymbol: "ea", isActive: true, componentCount: 2 }],
    },
    isLoading: false,
    isError: false,
  }),
  useWasteMutation: (_c, _b, run) => ({ isPending: false, mutate: (args, options) => Promise.resolve(run(args)).then((result) => options?.onSuccess?.(result)) }),
  inventoryWasteApi: {
    create: async (_c, _b, body) => {
      state.created.push(body);
      return { ...state.document, id: "new-id" };
    },
    update: async (_c, _b, _id, body) => {
      state.updated.push(body);
      return state.document;
    },
    post: async () => {
      state.posts += 1;
      return { outcome: "Posted", document: state.document };
    },
    approve: async () => {
      state.approvals += 1;
      return { outcome: "Posted", document: state.document };
    },
    cancel: async () => state.document,
    reject: async () => state.document,
  },
}));

import { toast } from "sonner";
import { InventoryWasteCreate, InventoryWasteForm } from "./InventoryWasteViews";
import { parseWasteQuantity } from "../utils/inventoryWaste";

const line = (patch = {}) => ({
  lineNumber: 1, kind: "Product", inventoryItemId: null, productVariantId: "burger", code: "", name: "Burger — Regular", unitSymbol: "ea", quantity: 4,
  reason: "KitchenError", note: null, value: 26, problem: null,
  components: [
    { inventoryItemId: "bun", code: "BUN", name: "Bun", unitSymbol: "ea", quantity: 4, unitCost: 0.5, value: 2, costMissing: false },
    { inventoryItemId: "patty", code: "PATTY", name: "Patty", unitSymbol: "kg", quantity: 0.6, unitCost: 40, value: 24, costMissing: false },
  ],
  ...patch,
});
const doc = (status, lines, patch = {}) => ({
  id: "w1", number: 7, status, branchId: "b1", inventoryLocationId: "loc", note: null, createdByUserId: "u1", createdAtUtc: "2026-12-21T08:00:00Z",
  postedByUserId: null, postedAtUtc: null, cancelledAtUtc: null, stockTransactionId: null, showsValues: true, totalValue: 26, costMissing: false,
  approval: null, lines, ...patch,
});
const renderForm = (props = {}) =>
  render(
    <MemoryRouter>
      <InventoryWasteForm companyId="c1" branchId="b1" documentId="w1" canRecord canAdjust canConfigure currencyCode="SAR" {...props} />
    </MemoryRouter>,
  );

beforeEach(() => {
  state.created = [];
  state.updated = [];
  state.posts = 0;
  state.approvals = 0;
  vi.mocked(toast.error).mockClear();
});
afterEach(cleanup);

describe("waste form", () => {
  it("a draft shows what each line will take out of stock (the recipe components) and the estimated total", () => {
    state.document = doc("Draft", [line()]);
    renderForm();
    const table = screen.getByRole("table", { name: "inventory.waste.lines" });
    // Feature 6: each component on its own row with its quantity and cost; totals per component under the lines.
    const components = within(table).getByTestId("waste-line-components").querySelectorAll("li");
    expect([...components].map((row) => row.textContent)).toEqual([expect.stringMatching(/^Bun4 ea/), expect.stringMatching(/^Patty0\.600 kg/)]);
    expect(screen.getByRole("table", { name: "inventory.writeOff.byComponent" }).textContent).toContain("Patty");
    expect(screen.getByText("inventory.waste.estimatedTotal")).toBeTruthy();
    expect(screen.getByText(/26\.00 SAR/)).toBeTruthy();
  });

  it("a line that cannot be posted (no recipe) is flagged and blocks posting", () => {
    state.document = doc("Draft", [line({ problem: "NoRecipe", components: [], value: 0 })]);
    renderForm();
    expect(screen.getAllByText("inventory.waste.problems.NoRecipe").length).toBeGreaterThan(0);
    expect(screen.getByText("inventory.waste.problems.NoRecipe", { selector: "span" }).closest("tr").className).toContain("bg-danger-soft");
    expect(screen.getByText("inventory.phase1.post").closest("button").disabled).toBe(true);
  });

  it("a recorder edits the draft but cannot post, and sees no costs", () => {
    state.document = doc("Draft", [line({ value: null, components: line().components.map((component) => ({ ...component, unitCost: null, value: null })) })], { showsValues: false, totalValue: null });
    renderForm({ canAdjust: false, canConfigure: false });
    expect(screen.queryByText("inventory.phase1.post")).toBeNull();
    expect(screen.getByText("inventory.phase1.save")).toBeTruthy();
    expect(screen.queryByText("inventory.waste.estimatedTotal")).toBeNull();
    expect(screen.queryByText("inventory.waste.value")).toBeNull();
  });

  it("posting asks for confirmation; a pending approval blocks posting and offers approve to an Inventory.Configure user", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    state.document = doc("Draft", [line()]);
    renderForm();
    fireEvent.click(screen.getByText("inventory.phase1.post").closest("button"));
    await vi.waitFor(() => expect(state.posts).toBe(1));
    cleanup();

    state.document = doc("Draft", [line()], { approval: { approvalRequestId: "a1", status: "Pending", expiresAtUtc: "2026-12-22T08:00:00Z", requestedByUserId: "u2", approvedByUserId: null } });
    renderForm();
    expect(screen.getByText(/inventory\.waste\.awaitingApproval/)).toBeTruthy();
    expect(screen.getByText("inventory.phase1.post").closest("button").disabled).toBe(true);
    fireEvent.click(screen.getByText("inventory.counts.approve").closest("button"));
    await vi.waitFor(() => expect(state.approvals).toBe(1));
  });

  it("a posted document is read only and shows what it took", () => {
    state.document = doc("Posted", [line()], { postedAtUtc: "2026-12-21T09:00:00Z" });
    renderForm();
    expect(screen.queryByText("inventory.phase1.save")).toBeNull();
    expect(screen.queryByText("inventory.phase1.post")).toBeNull();
    expect(screen.getByText("inventory.waste.tookTitle")).toBeTruthy();
    expect(screen.getByText("inventory.waste.total")).toBeTruthy();
  });
});

describe("new waste", () => {
  it("a menu product line is sent with its variant; Other without a note is stopped before sending", async () => {
    state.document = doc("Draft", []);
    const created = vi.fn();
    render(
      <MemoryRouter>
        <InventoryWasteCreate companyId="c1" branchId="b1" onCreated={created} onBack={() => {}} />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText("inventory.waste.kind 1"), { target: { value: "Product" } });
    fireEvent.change(screen.getByLabelText("inventory.phase1.col.product 1"), { target: { value: "burger" } });
    fireEvent.change(screen.getByLabelText("inventory.waste.quantity 1"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("inventory.waste.reason 1"), { target: { value: "Other" } });
    fireEvent.click(screen.getByText("inventory.waste.create").closest("button"));
    expect(toast.error).toHaveBeenCalledWith('inventory.waste.lineNeedsNote {"line":1}');
    expect(state.created).toEqual([]);

    fireEvent.change(screen.getByLabelText("inventory.phase1.col.note 1"), { target: { value: "Dropped tray" } });
    fireEvent.click(screen.getByText("inventory.waste.create").closest("button"));
    await vi.waitFor(() => expect(created).toHaveBeenCalledWith("new-id"));
    expect(state.created).toEqual([
      { inventoryLocationId: "loc", note: null, lines: [{ kind: "Product", inventoryItemId: null, productVariantId: "burger", quantity: 2, reason: "Other", note: "Dropped tray" }] },
    ]);
  });

  it("the unit shows beside the quantity, and a comma works as the decimal sign", async () => {
    state.document = doc("Draft", []);
    render(
      <MemoryRouter>
        <InventoryWasteCreate companyId="c1" branchId="b1" onCreated={() => {}} onBack={() => {}} />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText("inventory.stock.col.item 1"), { target: { value: "patty" } });
    expect(screen.getByText("kg")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("inventory.waste.quantity 1"), { target: { value: "1,5" } });
    fireEvent.click(screen.getByText("inventory.waste.create").closest("button"));
    await vi.waitFor(() => expect(state.created).toHaveLength(1));
    expect(state.created[0].lines[0]).toEqual({ kind: "Item", inventoryItemId: "patty", productVariantId: null, quantity: 1.5, reason: "Spoiled", note: null });
  });
});

describe("parseWasteQuantity", () => {
  it("accepts more than zero, a comma as the decimal sign; refuses zero, negatives and text", () => {
    expect(parseWasteQuantity("2")).toBe(2);
    expect(parseWasteQuantity(" 0,25 ")).toBe(0.25);
    expect(parseWasteQuantity("0")).toBeNull();
    expect(parseWasteQuantity("-1")).toBeNull();
    expect(parseWasteQuantity("abc")).toBeNull();
    expect(parseWasteQuantity("")).toBeNull();
  });
});
