import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../i18n/I18nContext", () => ({ useI18n: () => ({ t: (key) => key, lang: "en", dir: "ltr" }) }));

const mutateAsync = vi.fn();
const reasons = [
  { id: "r1", name: "Customer changed mind", isActive: true, sortOrder: 1, returnsToInventory: true, noteRequired: false },
  { id: "r2", name: "Burnt", isActive: false, sortOrder: 2, returnsToInventory: false, noteRequired: true },
];
vi.mock("../../sales-orders/hooks/useOpenCheck", () => ({
  useVoidReasonSettings: () => ({ data: reasons, isLoading: false, isError: false }),
  useSaveVoidReason: () => ({ mutateAsync, isPending: false }),
}));

import VoidReasonsSettings from "./VoidReasonsSettings";

afterEach(() => {
  cleanup();
  mutateAsync.mockReset();
});

describe("void reasons settings", () => {
  it("lists every reason with its stock effect and status", () => {
    render(<VoidReasonsSettings companyId="c1" canManage />);
    expect(screen.getByText("Customer changed mind")).toBeTruthy();
    expect(screen.getByText("voidReasons.stock.returns")).toBeTruthy();
    expect(screen.getByText("voidReasons.stock.waste")).toBeTruthy();
    expect(screen.getByText("voidReasons.noteRequired")).toBeTruthy();
    expect(screen.getByText("voidReasons.status.inactive")).toBeTruthy();
  });

  it("creates a new reason, then edits an existing one by id", async () => {
    mutateAsync.mockResolvedValue({ ...reasons[0], id: "r3", name: "Wrong order" });
    render(<VoidReasonsSettings companyId="c1" canManage />);
    fireEvent.change(screen.getByLabelText("voidReasons.field.name"), { target: { value: "  Wrong order " } });
    fireEvent.click(screen.getByLabelText("voidReasons.stock.wasteHint"));
    fireEvent.click(screen.getByText("voidReasons.action.save"));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(mutateAsync.mock.calls[0][0]).toEqual({
      voidReasonId: null,
      payload: { name: "Wrong order", sortOrder: 0, returnsToInventory: false, noteRequired: false, isActive: true },
    });

    mutateAsync.mockResolvedValue({ ...reasons[1], isActive: true });
    fireEvent.click(screen.getByText("Burnt"));
    fireEvent.click(screen.getByLabelText("voidReasons.field.isActive"));
    fireEvent.click(screen.getByText("voidReasons.action.save"));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(2));
    expect(mutateAsync.mock.calls[1][0]).toEqual({
      voidReasonId: "r2",
      payload: { name: "Burnt", sortOrder: 2, returnsToInventory: false, noteRequired: true, isActive: true },
    });
  });

  it("refuses an empty name without calling the API, and maps a known error code", async () => {
    render(<VoidReasonsSettings companyId="c1" canManage />);
    fireEvent.click(screen.getByText("voidReasons.action.save"));
    expect(screen.getByText("voidReasons.errors.nameRequired")).toBeTruthy();
    expect(mutateAsync).not.toHaveBeenCalled();

    mutateAsync.mockRejectedValue({ code: "SalesOrderVoidReason.NameTaken", message: "raw" });
    fireEvent.change(screen.getByLabelText("voidReasons.field.name"), { target: { value: "Burnt" } });
    fireEvent.click(screen.getByText("voidReasons.action.save"));
    expect(await screen.findByText("voidReasons.errors.nameTaken")).toBeTruthy();
  });

  it("shows a permission message without Restaurant.Manage", () => {
    render(<VoidReasonsSettings companyId="c1" canManage={false} />);
    expect(screen.getByText("voidReasons.permission.title")).toBeTruthy();
  });
});
