import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Business-day start per branch (short daily order number, owner decision 2026-12-23): default 05:00, saved as minutes after
// midnight store-local. Without Branches.Manage the panel is read-only.
const state = { settings: null };
const mutateAsync = vi.fn();

vi.mock("../../../i18n/I18nContext", () => ({ useI18n: () => ({ t: (key) => key, lang: "en", dir: "ltr" }) }));
vi.mock("../hooks/useBranches", () => ({
  useBranchBusinessDaySettings: () => ({ isLoading: false, data: state.settings }),
  useSaveBranchBusinessDaySettings: () => ({ mutateAsync, isPending: false }),
}));

import { BusinessDayPanel } from "./BusinessDayPanel";

beforeEach(() => {
  state.settings = { branchId: "b1", startMinuteOfDay: 300, defaultStartMinuteOfDay: 300, updatedAtUtc: null };
  mutateAsync.mockReset();
  mutateAsync.mockResolvedValue({});
});
afterEach(cleanup);

describe("business day panel", () => {
  it("shows the saved start as a time", () => {
    state.settings = { ...state.settings, startMinuteOfDay: 270 };
    render(<BusinessDayPanel companyId="c1" branchId="b1" canManage />);
    expect(screen.getByLabelText("branches.businessDay.startsAt").value).toBe("04:30");
  });

  it("saves the time as minutes after midnight", async () => {
    render(<BusinessDayPanel companyId="c1" branchId="b1" canManage />);
    fireEvent.change(screen.getByLabelText("branches.businessDay.startsAt"), { target: { value: "06:15" } });
    fireEvent.click(screen.getByText("branches.businessDay.save"));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith(375));
    expect(await screen.findByText("branches.businessDay.saved")).not.toBeNull();
  });

  it("an empty time is refused without calling the server", async () => {
    render(<BusinessDayPanel companyId="c1" branchId="b1" canManage />);
    fireEvent.change(screen.getByLabelText("branches.businessDay.startsAt"), { target: { value: "" } });
    fireEvent.click(screen.getByText("branches.businessDay.save"));
    expect(await screen.findByText("branches.businessDay.invalid")).not.toBeNull();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it("without manage permission: read-only, no save button", () => {
    render(<BusinessDayPanel companyId="c1" branchId="b1" canManage={false} />);
    expect(screen.queryByText("branches.businessDay.save")).toBeNull();
    expect(screen.getByLabelText("branches.businessDay.startsAt").disabled).toBe(true);
  });

  it("shows the server error", async () => {
    mutateAsync.mockRejectedValue(new Error("BranchBusinessDaySettings.Invalid"));
    render(<BusinessDayPanel companyId="c1" branchId="b1" canManage />);
    fireEvent.click(screen.getByText("branches.businessDay.save"));
    expect(await screen.findByText("BranchBusinessDaySettings.Invalid")).not.toBeNull();
  });
});
