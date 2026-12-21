import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ document: null, sent: 0, received: [] }));

vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key, vars) => (vars ? `${key} ${JSON.stringify(vars)}` : key), lang: "en" }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("../api/inventoryTransfersApi", async (importOriginal) => ({
  ...(await importOriginal()),
  useTransfer: () => ({ data: state.document, isLoading: false, isError: false }),
  useTransfers: () => ({ data: [], isLoading: false, isError: false }),
  useTransferOptions: () => ({
    data: {
      sourceLocations: [{ inventoryLocationId: "ruh-main", code: "MAIN", name: "Riyadh main", isDefault: true }],
      branches: [
        { branchId: "ruh", name: "Riyadh", locations: [{ inventoryLocationId: "ruh-main", code: "MAIN", name: "Riyadh main", isDefault: true }] },
        { branchId: "jed", name: "Jeddah", locations: [{ inventoryLocationId: "jed-main", code: "MAIN", name: "Jeddah main", isDefault: true }, { inventoryLocationId: "jed-bar", code: "BAR", name: "Jeddah bar", isDefault: false }] },
      ],
      items: [{ inventoryItemId: "flour", code: "FLOUR", name: "Flour", barcode: null, unitSymbol: "kg", categoryName: null, classification: "Raw" }],
    },
    isLoading: false,
    isError: false,
  }),
  useTransferMutation: (_c, _b, run) => ({ isPending: false, mutate: (args, options) => Promise.resolve(run(args)).then((result) => options?.onSuccess?.(result)) }),
  inventoryTransfersApi: {
    send: async () => {
      state.sent += 1;
      return state.document;
    },
    update: async () => state.document,
    receive: async (_c, _b, _id, body) => {
      state.received.push(body);
      return state.document;
    },
    cancel: async () => state.document,
  },
}));

import { toast } from "sonner";
import { InventoryTransferForm } from "./InventoryTransferViews";
import { toReceiveInput, toTransferInput } from "../utils/inventoryTransfers";

const line = (patch = {}) => ({
  lineNumber: 1, inventoryItemId: "flour", code: "FLOUR", name: "Flour", unitSymbol: "kg", allowsFractionalQuantity: true, quantity: 10, availableAtSource: null,
  receivedQuantity: null, shortageQuantity: null, shortageReason: null, note: null, unitCost: 2, sentValue: 20, receivedValue: null, transitLossValue: null, ...patch,
});
const doc = (status, lines, patch = {}) => ({
  id: "t1", number: 3, kind: "InterBranch", status, direction: "Outgoing", sourceBranchId: "ruh", sourceBranchName: "Riyadh", sourceLocationId: "ruh-main",
  sourceLocationName: "Riyadh main", destinationBranchId: "jed", destinationBranchName: "Jeddah", destinationLocationId: "jed-main", destinationLocationName: "Jeddah main",
  note: null, createdByUserId: "u1", createdAtUtc: "2026-12-21T08:00:00Z", sentAtUtc: null, receivedAtUtc: null, cancelledAtUtc: null, outTransactionId: null,
  inTransactionId: null, showsValues: true, sentValue: null, receivedValue: null, transitLossValue: null, isOverdue: false, transitAlertHours: 48,
  canEdit: false, canReceive: false, lines, ...patch,
});
const renderForm = () =>
  render(
    <MemoryRouter>
      <InventoryTransferForm companyId="c1" branchId="ruh" documentId="t1" currencyCode="SAR" />
    </MemoryRouter>,
  );

beforeEach(() => {
  state.sent = 0;
  state.received = [];
  vi.mocked(toast.error).mockClear();
});
afterEach(cleanup);

describe("transfer form", () => {
  it("the sender's draft shows what is available at the source and sends after confirming", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    state.document = doc("Draft", [line({ availableAtSource: 50, unitCost: null, sentValue: null })], { canEdit: true });
    renderForm();
    expect(screen.getByText(/inventory\.transfers\.available/).textContent).toContain("50");
    expect(screen.getByText("inventory.transfers.interBranchHint")).toBeTruthy();
    fireEvent.click(screen.getByText("inventory.transfers.send").closest("button"));
    await vi.waitFor(() => expect(state.sent).toBe(1));
  });

  it("the receiver records what arrived: less than sent needs a reason; the location is one of the receiving branch's", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    state.document = doc("InTransit", [line()], { direction: "Incoming", canReceive: true, sentAtUtc: "2026-12-21T09:00:00Z", sentValue: 20 });
    renderForm();
    const into = screen.getByLabelText("inventory.transfers.receiveInto");
    expect(within(into).getAllByRole("option").map((option) => option.textContent)).toEqual(["Jeddah main", "Jeddah bar"]);
    const arrived = screen.getByLabelText("inventory.transfers.arrived Flour (kg)");
    expect(arrived.value).toBe("10");
    fireEvent.change(arrived, { target: { value: "8" } });
    fireEvent.click(screen.getByText("inventory.transfers.receive").closest("button"));
    expect(toast.error).toHaveBeenCalledWith('inventory.transfers.reasonRequired {"line":1}');
    expect(state.received).toEqual([]);

    fireEvent.change(screen.getByLabelText("inventory.transfers.shortageReason Flour"), { target: { value: "Damaged" } });
    fireEvent.change(into, { target: { value: "jed-bar" } });
    fireEvent.click(screen.getByText("inventory.transfers.receive").closest("button"));
    await vi.waitFor(() => expect(state.received).toHaveLength(1));
    expect(state.received[0]).toEqual({ destinationLocationId: "jed-bar", lines: [{ inventoryItemId: "flour", receivedQuantity: 8, shortageReason: "Damaged", note: null }] });
  });

  it("a received transfer shows the shortage with its reason and the transit loss; an overdue one is flagged", () => {
    state.document = doc("Received", [line({ receivedQuantity: 8, shortageQuantity: 2, shortageReason: "Damaged", receivedValue: 16, transitLossValue: 4 })], {
      sentAtUtc: "2026-12-21T09:00:00Z", receivedAtUtc: "2026-12-21T12:00:00Z", sentValue: 20, receivedValue: 16, transitLossValue: 4,
    });
    renderForm();
    expect(screen.getByText("inventory.transfers.reasons.Damaged", { exact: false })).toBeTruthy();
    expect(screen.getByText(/4\.00 SAR/)).toBeTruthy();
    expect(screen.queryByText("inventory.transfers.receive")).toBeNull();
    cleanup();

    state.document = doc("InTransit", [line()], { isOverdue: true, sentAtUtc: "2026-12-18T09:00:00Z" });
    renderForm();
    expect(screen.getByText('inventory.transfers.overdue {"hours":48}')).toBeTruthy();
  });

  it("without Inventory.View no cost or value shows", () => {
    state.document = doc("Received", [line({ unitCost: null, sentValue: null, receivedQuantity: 10, shortageQuantity: 0 })], { showsValues: false, receivedAtUtc: "2026-12-21T12:00:00Z", sentAtUtc: "2026-12-21T09:00:00Z" });
    renderForm();
    expect(screen.queryByText("inventory.transfers.transitLoss")).toBeNull();
    expect(screen.queryByText("inventory.counts.avgCost")).toBeNull();
  });
});

describe("transfer input rules", () => {
  const draft = (patch = {}) => ({ sourceLocationId: "a", destinationBranchId: "b", destinationLocationId: "b1", note: "", lines: [{ inventoryItemId: "x", quantity: "2,5" }], ...patch });
  it("a draft needs a destination other than the source, an item per line once, a quantity above zero", () => {
    expect(toTransferInput(draft()).body.lines).toEqual([{ inventoryItemId: "x", quantity: 2.5 }]);
    expect(toTransferInput(draft({ destinationLocationId: "a" })).error).toBe("inventory.transfers.sameLocation");
    expect(toTransferInput(draft({ destinationBranchId: "" })).error).toBe("inventory.transfers.needsDestination");
    expect(toTransferInput(draft({ lines: [{ inventoryItemId: "x", quantity: "1" }, { inventoryItemId: "x", quantity: "1" }] })).error).toBe("inventory.transfers.lineDuplicate");
    expect(toTransferInput(draft({ lines: [{ inventoryItemId: "x", quantity: "0" }] })).error).toBe("inventory.transfers.lineNeedsQuantity");
  });

  it("a receipt is 0 to the sent quantity, whole units where needed, Other with a note", () => {
    const document = { lines: [{ lineNumber: 1, inventoryItemId: "egg", quantity: 30, allowsFractionalQuantity: false }] };
    expect(toReceiveInput(document, {}, null).body.lines).toEqual([{ inventoryItemId: "egg", receivedQuantity: 30, shortageReason: null, note: null }]);
    expect(toReceiveInput(document, { egg: { received: "31" } }, null).error).toBe("inventory.transfers.overReceipt");
    expect(toReceiveInput(document, { egg: { received: "29.5", reason: "Damaged" } }, null).error).toBe("inventory.transfers.receivedInvalid");
    expect(toReceiveInput(document, { egg: { received: "0", reason: "Other" } }, null).error).toBe("inventory.transfers.noteRequired");
    expect(toReceiveInput(document, { egg: { received: "0", reason: "Lost" } }, "bar").body).toEqual({
      destinationLocationId: "bar", lines: [{ inventoryItemId: "egg", receivedQuantity: 0, shortageReason: "Lost", note: null }],
    });
  });
});
