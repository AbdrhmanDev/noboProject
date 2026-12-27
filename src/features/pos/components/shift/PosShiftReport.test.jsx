import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ enabled: false, codes: [] }));

vi.mock("../../../feature-flags/hooks/useFeatures", () => ({
  useFeature: (code) => {
    state.codes.push(code);
    return { enabled: state.enabled, isLoading: false };
  },
}));
vi.mock("./ShiftReportDialog", () => ({
  ShiftReportDialog: (props) => <div data-testid="new-report">{JSON.stringify(props.posShiftId)}</div>,
}));
vi.mock("./LegacyShiftReportDialog", () => ({
  LegacyShiftReportDialog: (props) => <div data-testid="legacy-report">{props.cashierName}</div>,
}));

import { PosShiftReport } from "./PosShiftReport";

afterEach(() => {
  cleanup();
  state.codes = [];
});

const shift = { posShiftId: "s1" };

describe("POS shift report behind pos.zReport", () => {
  it("flag off: the shift report as before", () => {
    state.enabled = false;
    render(<PosShiftReport shift={shift} companyId="c1" branchId="b1" cashierName="Ali" onClose={() => {}} />);
    expect(state.codes).toContain("pos.zReport");
    expect(screen.getByTestId("legacy-report").textContent).toBe("Ali");
    expect(screen.queryByTestId("new-report")).toBeNull();
  });

  it("flag on: the new X report for the open shift", () => {
    state.enabled = true;
    render(<PosShiftReport shift={shift} companyId="c1" branchId="b1" cashierName="Ali" onClose={() => {}} />);
    expect(screen.getByTestId("new-report").textContent).toBe('"s1"');
    expect(screen.queryByTestId("legacy-report")).toBeNull();
  });
});
