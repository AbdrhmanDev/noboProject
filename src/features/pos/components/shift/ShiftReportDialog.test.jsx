import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ report: null, reportArgs: null, printArgs: null, printImpl: null, browserPrints: [] }));

vi.mock("../../../../i18n/I18nContext", () => ({
  useI18n: () => ({ lang: "ar", t: (key, params) => (params ? `${key}|${Object.values(params).join(",")}` : key) }),
}));
vi.mock("../../hooks/usePosTerminals", () => ({
  usePosZReport: (...args) => {
    state.reportArgs = args;
    return { data: state.report, isLoading: false, isError: false };
  },
  usePrintPosZReport: (...args) => {
    state.printArgs = args;
    return { isPending: false, mutateAsync: (body) => state.printImpl(body) };
  },
}));
vi.mock("../../utils/printRenderedDocument80mm", () => ({
  printRenderedDocument80mm: (document, title) => state.browserPrints.push({ document, title }),
}));
vi.mock("../../../invoice-templates/components/RenderedDocumentPreview", () => ({
  RenderedDocumentPreview: ({ document }) => <div>{document.marker}</div>,
}));
vi.mock("../PosModal", () => ({ PosModal: ({ title, children }) => <div><h2>{title}</h2>{children}</div> }));

import { ShiftReportDialog } from "./ShiftReportDialog";

afterEach(() => {
  cleanup();
  state.report = null;
  state.printImpl = null;
  state.browserPrints = [];
});

const closed = { posShiftId: "s1", status: "Closed", zReportNumber: 7, document: { marker: "Z-DOC" } };
const open = { posShiftId: "s1", status: "Open", zReportNumber: null, document: { marker: "X-DOC" } };

describe("Z / X report dialog", () => {
  it("shows the server's document, titled with the padded Z number of a closed shift", () => {
    state.report = closed;
    render(<ShiftReportDialog posShiftId="s1" companyId="c1" branchId="b1" onClose={() => {}} />);

    expect(state.reportArgs).toEqual(["c1", "b1", "s1", "ar"]);
    expect(screen.getByRole("heading").textContent).toBe("pos.zReport.titleZ|000007");
    expect(screen.getByTestId("z-report-paper").textContent).toBe("Z-DOC");
  });

  it("titles an open shift as an interim X report", () => {
    state.report = open;
    render(<ShiftReportDialog posShiftId="s1" companyId="c1" branchId="b1" onClose={() => {}} />);
    expect(screen.getByRole("heading").textContent).toBe("pos.zReport.titleX");
  });

  it("sends it to the receipt printer through the agent", async () => {
    state.report = closed;
    state.printImpl = vi.fn().mockResolvedValue({ printJobId: "j1" });
    render(<ShiftReportDialog posShiftId="s1" companyId="c1" branchId="b1" onClose={() => {}} />);

    fireEvent.click(screen.getByText("pos.zReport.print"));
    await waitFor(() => expect(screen.getByTestId("z-print-status").textContent).toBe("pos.zReport.sent"));
    expect(state.printImpl).toHaveBeenCalledWith({ language: "ar" });
    expect(state.browserPrints).toHaveLength(0);
  });

  it.each([
    ["PrintJob.EdgeAgentUpdateRequired", "pos.zReport.fallback.updateAgent"],
    ["PrintJob.EdgeAgentOffline", "pos.zReport.fallback.offline"],
    ["PrintJob.NoPrinterAvailable", "pos.zReport.fallback.noPrinter"],
    ["Something.Else", "pos.zReport.fallback.generic"],
  ])("falls back to the browser 80 mm print on %s", async (code, message) => {
    state.report = closed;
    state.printImpl = () => Promise.reject(Object.assign(new Error("x"), { code }));
    render(<ShiftReportDialog posShiftId="s1" companyId="c1" branchId="b1" onClose={() => {}} />);

    fireEvent.click(screen.getByText("pos.zReport.print"));
    await waitFor(() => expect(screen.getByTestId("z-print-status").textContent).toBe(message));
    expect(state.browserPrints).toEqual([{ document: closed.document, title: "pos.zReport.titleZ|000007" }]);
  });

  it("prints once by itself when opened right after the close", async () => {
    state.report = closed;
    state.printImpl = vi.fn().mockResolvedValue({ printJobId: "j1" });
    const { rerender } = render(<ShiftReportDialog posShiftId="s1" companyId="c1" branchId="b1" autoPrint onClose={() => {}} />);
    await waitFor(() => expect(state.printImpl).toHaveBeenCalledTimes(1));
    rerender(<ShiftReportDialog posShiftId="s1" companyId="c1" branchId="b1" autoPrint onClose={() => {}} />);
    await waitFor(() => expect(screen.getByTestId("z-print-status")).toBeTruthy());
    expect(state.printImpl).toHaveBeenCalledTimes(1);
  });

  it("prints from the browser on request without calling the agent", () => {
    state.report = open;
    state.printImpl = vi.fn();
    render(<ShiftReportDialog posShiftId="s1" companyId="c1" branchId="b1" onClose={() => {}} />);
    fireEvent.click(screen.getByText("pos.zReport.printBrowser"));
    expect(state.browserPrints).toHaveLength(1);
    expect(state.printImpl).not.toHaveBeenCalled();
  });
});
