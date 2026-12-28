import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ minutes: null, print: null, pending: null, setting: { enabled: false, sinceUtc: null, holdingLocationIds: [] }, calls: [] }));

vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key), lang: "en" }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("../api/inventoryWriteOffApi", async (importOriginal) => ({
  ...(await importOriginal()),
  useWriteOff: () => ({ data: state.minutes, isLoading: false, isError: false }),
  useWriteOffList: () => ({ data: [], isLoading: false, isError: false }),
  useWriteOffPending: () => ({ data: state.pending, isLoading: false, isError: false }),
  useWriteOffPrint: () => ({ data: state.print, isLoading: false, isError: false }),
  usePendingWriteOffSetting: () => ({ data: state.setting, isLoading: false }),
  useSetPendingWriteOff: () => ({ isPending: false, mutate: (enabled, options) => { state.calls.push(["setting", enabled]); options?.onSuccess?.(); } }),
  useWriteOffMutation: (_c, _b, run) => ({ isPending: false, mutate: (args, options) => Promise.resolve(run(args)).then((result) => options?.onSuccess?.(result)) }),
  inventoryWriteOffApi: {
    create: async (_c, _b, body) => { state.calls.push(["create", body]); return { ...state.minutes, id: "new-id" }; },
    change: async (_c, _b, _id, body) => { state.calls.push(["change", body]); return state.minutes; },
    reduce: async (_c, _b, _id, lineId, quantity) => { state.calls.push(["reduce", lineId, quantity]); return state.minutes; },
    remove: async (_c, _b, _id, lineId) => { state.calls.push(["remove", lineId]); return state.minutes; },
    approve: async () => { state.calls.push(["approve"]); return state.minutes; },
    cancel: async () => { state.calls.push(["cancel"]); return state.minutes; },
  },
}));

import { InventoryWriteOffForm, InventoryWriteOffList, WriteOffPrintSheet } from "./InventoryWriteOffViews";

const line = (patch = {}) => ({
  id: "l1", lineNumber: 1, sourceKind: "WasteComponent", sourceId: "c1", signatureOnly: false, inventoryItemId: "onion", itemCode: "ONION", itemName: "Onion",
  unitSymbol: "kg", originLocationId: "loc", locationName: "Main store", reference: "W-12", recordedAtUtc: "2026-12-27T09:00:00Z", recordedQuantity: 9,
  quantity: 9, unitCost: 3.333333, recordedValue: 30, value: 30, reason: "Expired", status: "Active", ...patch,
});
const minutes = (patch = {}) => ({
  id: "m1", number: 4, status: "Draft", fromDay: "2026-12-01", toDay: "2026-12-28", note: null, createdByUserId: "u1", createdAtUtc: "2026-12-28T10:00:00Z",
  approvedByUserId: null, approvedAtUtc: null, cancelledByUserId: null, cancelledAtUtc: null, totalValue: 31, heldValue: 30, signatureOnlyValue: 1,
  lines: [line(), line({ id: "l2", lineNumber: 2, sourceKind: "RefundWaste", signatureOnly: true, itemName: "Bun", quantity: 2, recordedQuantity: 2, value: 1, reason: "Refund", reference: "#88" })],
  byLocation: [{ key: "loc", name: "Main store", lineCount: 2, value: 31 }], byReason: [{ key: "Expired", name: "Expired", lineCount: 1, value: 30 }, { key: "Refund", name: "Refund", lineCount: 1, value: 1 }],
  committee: [], canEdit: true, canApprove: false, ...patch,
});
const renderForm = () =>
  render(
    <MemoryRouter>
      <InventoryWriteOffForm companyId="c1" branchId="b1" minutesId="m1" currencyCode="SAR" onBack={() => {}} onList={() => {}} />
    </MemoryRouter>,
  );

beforeEach(() => {
  state.calls = [];
  state.minutes = minutes();
  state.pending = { fromDay: "2026-11-29", toDay: "2026-12-28", wasteLineCount: 2, wasteValue: 32, signatureLineCount: 1, signatureValue: 1 };
  state.setting = { enabled: false, sinceUtc: null, holdingLocationIds: [] };
  vi.spyOn(window, "confirm").mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("write-off minutes", () => {
  it("lists with the pending summary, creates for the chosen period, and the owner turns the setting on", async () => {
    const onOpen = vi.fn();
    render(<MemoryRouter><InventoryWriteOffList companyId="c1" branchId="b1" canRecord canConfigure currencyCode="SAR" onOpen={onOpen} onBack={() => {}} /></MemoryRouter>);
    expect(screen.getByTestId("write-off-pending").textContent).toContain('"waste":2');
    fireEvent.change(screen.getByLabelText("inventory.writeOff.from"), { target: { value: "2026-12-01" } });
    fireEvent.click(screen.getByText("inventory.writeOff.create"));
    await vi.waitFor(() => expect(onOpen).toHaveBeenCalledWith("new-id"));
    expect(state.calls[0]).toEqual(["create", { fromDay: "2026-12-01", note: null }]);
    fireEvent.click(within(screen.getByTestId("pending-write-off-setting")).getByText("inventory.writeOff.setting.turnOn"));
    expect(state.calls).toContainEqual(["setting", true]);
  });

  it("on with open work: turning off is disabled and the blockers are listed, with links in this branch only", () => {
    state.setting = {
      enabled: true, sinceUtc: "2026-12-28T10:00:00Z", holdingLocationIds: ["h1"],
      openWork: [
        { branchId: "b1", branchName: "Main", pendingWasteDocumentCount: 1, pendingWasteDocuments: [{ id: "w52", number: 52 }], draftMinutes: [{ id: "m1", number: 1 }, { id: "m4", number: 4 }] },
        { branchId: "b2", branchName: "Mall", pendingWasteDocumentCount: 0, pendingWasteDocuments: [], draftMinutes: [{ id: "m9", number: 9 }] },
      ],
    };
    const onOpen = vi.fn();
    const onOpenWaste = vi.fn();
    render(<MemoryRouter><InventoryWriteOffList companyId="c1" branchId="b1" canRecord canConfigure onOpen={onOpen} onOpenWaste={onOpenWaste} onBack={() => {}} /></MemoryRouter>);
    const setting = screen.getByTestId("pending-write-off-setting");
    expect(within(setting).getByText("inventory.writeOff.setting.turnOff").closest("button").disabled).toBe(true);
    const blockers = within(setting).getByTestId("pending-write-off-blockers");
    fireEvent.click(within(blockers).getByText("WO-000004"));
    expect(onOpen).toHaveBeenCalledWith("m4");
    fireEvent.click(within(blockers).getByText("WST-52"));
    expect(onOpenWaste).toHaveBeenCalledWith("w52");
    // Another branch's draft is named, not a link (the list is per branch).
    expect(within(blockers).getByText("WO-000009").closest("button")).toBeNull();
    expect(within(blockers).getByText("inventory.writeOff.setting.otherBranch")).toBeTruthy();
  });

  it("nothing pending: no new minutes", () => {
    state.pending = { ...state.pending, wasteLineCount: 0, signatureLineCount: 0 };
    render(<MemoryRouter><InventoryWriteOffList companyId="c1" branchId="b1" canRecord canConfigure={false} onOpen={() => {}} onBack={() => {}} /></MemoryRouter>);
    expect(screen.getByText("inventory.writeOff.create").closest("button").disabled).toBe(true);
    expect(within(screen.getByTestId("pending-write-off-setting")).queryByText("inventory.writeOff.setting.turnOn")).toBeNull();
  });

  it("review: a waste line is reduced (never up), a refund line only removed; the preparer sees no approve", async () => {
    renderForm();
    expect(screen.queryByText("inventory.writeOff.approve")).toBeNull();
    expect(screen.getByText("inventory.writeOff.approverNote")).toBeTruthy();
    expect(screen.queryByLabelText("inventory.writeOff.reduce 2")).toBeNull();
    vi.spyOn(window, "prompt").mockReturnValueOnce("12").mockReturnValueOnce("6");
    fireEvent.click(screen.getByLabelText("inventory.writeOff.reduce 1"));
    expect(state.calls).toEqual([]);
    fireEvent.click(screen.getByLabelText("inventory.writeOff.reduce 1"));
    await vi.waitFor(() => expect(state.calls).toContainEqual(["reduce", "l1", 6]));
    fireEvent.click(screen.getByLabelText("inventory.writeOff.remove 2"));
    await vi.waitFor(() => expect(state.calls).toContainEqual(["remove", "l2"]));
    expect(screen.getByTestId("write-off-total").textContent).toContain("31");
  });

  it("the committee is saved with names; an approver approves", async () => {
    state.minutes = minutes({ canApprove: true });
    renderForm();
    fireEvent.click(screen.getByText("inventory.writeOff.addMember"));
    fireEvent.change(screen.getByLabelText("inventory.writeOff.memberName 1"), { target: { value: " Ahmad " } });
    fireEvent.click(screen.getByText("inventory.phase1.save"));
    await vi.waitFor(() => expect(state.calls).toContainEqual(["change", { note: null, committee: [{ name: "Ahmad", title: null }] }]));
    fireEvent.click(screen.getByText("inventory.writeOff.approve"));
    await vi.waitFor(() => expect(state.calls).toContainEqual(["approve"]));
  });

  it("feature 6: a menu item with its components under it (each with cost), totals per menu item and per component, also on the A4 sheet", () => {
    const burger = { parentKey: "waste:wl1", parentName: "وجبة برجر", parentQuantity: 1 };
    const burgerMinutes = minutes({
      lines: [
        line({ id: "p1", lineNumber: 1, inventoryItemId: "beef", itemName: "Beef Patty", itemCode: "BEEF", quantity: 0.176, recordedQuantity: 0.176, unitCost: 25, value: 4.4, ...burger }),
        line({ id: "p2", lineNumber: 2, inventoryItemId: "bun", itemName: "Burger Bun", itemCode: "BUN", unitSymbol: "ea", quantity: 1, recordedQuantity: 1, unitCost: 0.5, value: 0.5, ...burger }),
        line({ id: "p3", lineNumber: 3, quantity: 3, recordedQuantity: 3, value: 10 }),
      ],
    });
    state.minutes = burgerMinutes;
    renderForm();
    expect(screen.getByTestId("write-off-menu-item").textContent).toBe("وجبة برجر × 1");
    const table = screen.getByTestId("write-off-menu-item").closest("tr");
    expect(table.textContent).toContain("4.90");
    const byComponent = screen.getByTestId("write-off-by-component");
    expect(byComponent.textContent).toContain("Beef Patty");
    expect(byComponent.textContent).toContain("0.176");
    expect(byComponent.textContent).toContain("Onion");
    cleanup();

    state.print = { legalName: "L", tradeName: null, vatNumber: null, commercialRegistrationNumber: null, branchName: "R", createdByName: "S", approvedByName: null,
      cancelledByName: null, printedAtUtc: "2026-12-28T12:00:00Z", minutes: burgerMinutes };
    render(<WriteOffPrintSheet companyId="c1" branchId="b1" minutesId="m1" currencyCode="SAR" onClose={() => {}} />);
    const sheet = screen.getByTestId("write-off-print");
    expect(sheet.textContent).toContain("وجبة برجر × 1");
    expect(screen.getByTestId("write-off-print-by-component").textContent).toContain("Burger Bun");
  });

  it("an approved minutes is read-only", () => {
    state.minutes = minutes({ status: "Approved", canEdit: false, approvedAtUtc: "2026-12-28T12:00:00Z" });
    renderForm();
    expect(screen.queryByLabelText("inventory.writeOff.remove 1")).toBeNull();
    expect(screen.queryByText("inventory.writeOff.cancel")).toBeNull();
    expect(screen.getByText("inventory.writeOff.print")).toBeTruthy();
  });

  it("the A4 sheet: header (VAT number), lines with cost, totals per location and reason, signature places", () => {
    state.print = {
      legalName: "Koder LLC", tradeName: "Koder", vatNumber: "300000000000003", commercialRegistrationNumber: "1010", branchName: "Riyadh",
      createdByName: "Sara", approvedByName: "Omar", cancelledByName: null, printedAtUtc: "2026-12-28T12:00:00Z",
      minutes: minutes({ status: "Approved", approvedAtUtc: "2026-12-28T11:00:00Z", committee: [{ position: 1, name: "Ahmad", title: "Manager" }] }),
    };
    render(<WriteOffPrintSheet companyId="c1" branchId="b1" minutesId="m1" currencyCode="SAR" onClose={() => {}} />);
    const sheet = screen.getByTestId("write-off-print");
    expect(sheet.className).toContain("invoice-a4-print-area");
    expect(sheet.textContent).toContain("300000000000003");
    expect(sheet.textContent).toContain("WO-000004");
    expect(sheet.textContent).toContain("W-12");
    expect(sheet.textContent).toContain("Expired");
    expect(sheet.textContent).toContain("inventory.writeOff.source.RefundWaste");
    expect(sheet.textContent).toContain("Ahmad");
    expect(sheet.textContent).toContain("Omar");
    expect(sheet.textContent).toContain("inventory.writeOff.signature");
  });
});
