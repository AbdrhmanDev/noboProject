import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key: string, vars?: Record<string, unknown>) => (vars ? `${key} ${JSON.stringify(vars)}` : key) }),
}));

import { BlockState, ChartCard, CompactTable, KpiTile, percentChange } from "./index";

afterEach(cleanup);
const delta = () => document.querySelector("[data-direction]") as HTMLElement;

describe("KpiTile", () => {
  it("shows the change with an arrow and a tone that depends on whether up is good", () => {
    const { rerender } = render(<KpiTile label="Net sales" value="1,200.00 SAR" delta={{ current: 1200, previous: 1000 }} />);
    expect(delta().dataset.direction).toBe("up");
    expect(delta().dataset.good).toBe("true");
    expect(delta().textContent).toContain("+20.0%");

    rerender(<KpiTile label="Refunds" value="50.00 SAR" delta={{ current: 50, previous: 25, goodWhenUp: false }} />);
    expect(delta().dataset.direction).toBe("up");
    expect(delta().dataset.good).toBe("false"); // more refunds is bad

    rerender(<KpiTile label="Orders" value="8" delta={{ current: 8, previous: 10 }} />);
    expect(delta().dataset.direction).toBe("down");
    expect(delta().textContent).toContain("-20.0%");
  });

  it("no fair comparison (previous 0 or missing): a short text instead of the change, no tone", () => {
    const { rerender } = render(<KpiTile label="Orders" value="3" delta={{ current: 3, previous: 0, label: "vs Tue", noComparisonLabel: "No sales to compare with" }} />);
    expect(delta().dataset.direction).toBe("flat");
    expect(delta().dataset.good).toBeUndefined();
    expect(delta().textContent).toBe("No sales to compare with");
    expect(delta().textContent).not.toContain("—");
    rerender(<KpiTile label="Orders" value="3" delta={{ current: 3, previous: null }} />);
    expect(delta().textContent).toBe("kit.kpi.noComparison");
    expect(percentChange(5, null)).toBeNull();
  });

  it("the hover text carries the extra figure; a failing block shows its own error", () => {
    const { rerender } = render(<KpiTile label="Net sales" value="115.00" title="100.00 excl. VAT" />);
    expect(screen.getByText("115.00").getAttribute("title")).toBe("100.00 excl. VAT");
    rerender(<KpiTile label="Net sales" value="115.00" status="error" />);
    expect(screen.getByRole("alert").textContent).toContain("kit.block.error");
    expect(screen.queryByText("115.00")).toBeNull();
  });
});

describe("BlockState / ChartCard", () => {
  it("loading, empty, error and ready", () => {
    const { rerender } = render(<BlockState status="loading"><p>content</p></BlockState>);
    expect(screen.getByRole("status").getAttribute("aria-busy")).toBe("true");
    rerender(<BlockState status="empty" emptyMessage="No sales"><p>content</p></BlockState>);
    expect(screen.getByText("No sales")).toBeTruthy();
    rerender(<BlockState status="error" errorMessage="Could not load"><p>content</p></BlockState>);
    expect(screen.getByRole("alert").textContent).toBe("Could not load");
    rerender(<BlockState status="ready"><p>content</p></BlockState>);
    expect(screen.getByText("content")).toBeTruthy();
  });

  it("a chart card is a titled region whose body follows its status", () => {
    render(<ChartCard title="Sales by hour" status="empty" emptyMessage="No sales today"><p>chart</p></ChartCard>);
    expect(screen.getByRole("region", { name: "Sales by hour" })).toBeTruthy();
    expect(screen.getByText("No sales today")).toBeTruthy();
    expect(screen.queryByText("chart")).toBeNull();
  });

  it("a fill card has no fixed height and scrolls its body", () => {
    const { container, rerender } = render(<ChartCard title="Needs attention" height="fill"><p>rows</p></ChartCard>);
    const body = container.querySelector("[data-fill]") as HTMLElement;
    expect(body.className).toContain("overflow-y-auto");
    expect(body.style.height).toBe("");
    rerender(<ChartCard title="Needs attention" height={120}><p>rows</p></ChartCard>);
    expect(container.querySelector("[data-fill]")).toBeNull();
  });
});

describe("CompactTable", () => {
  const rows = Array.from({ length: 7 }, (_, index) => ({ id: `r${index}`, name: `Product ${index}`, amount: (index + 1) * 10 }));
  const columns = [
    { key: "name", header: "Product", render: (row: (typeof rows)[number]) => row.name },
    { key: "amount", header: "Sales", numeric: true, render: (row: (typeof rows)[number]) => row.amount.toFixed(2) },
  ];

  it("pages inside the block and aligns numbers at the end, left-to-right", () => {
    const { container } = render(<CompactTable columns={columns} rows={rows} getRowKey={(row) => row.id} pageSize={5} />);
    expect(container.querySelectorAll("tbody tr").length).toBe(5);
    const amount = container.querySelector('[data-row-key="r0"] td:last-child') as HTMLElement;
    expect(amount.className).toContain("text-end");
    expect(amount.querySelector(".kit-num")?.getAttribute("dir")).toBe("ltr");
    fireEvent.click(screen.getByRole("button", { name: "kit.pager.next" }));
    expect(container.querySelectorAll("tbody tr").length).toBe(2);
  });

  it("no rows: the empty message instead of a table; one page: no pager", () => {
    const { rerender } = render(<CompactTable columns={columns} rows={[]} getRowKey={(row) => row.id} emptyMessage="Nothing sold" />);
    expect(screen.getByText("Nothing sold")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
    rerender(<CompactTable columns={columns} rows={rows.slice(0, 3)} getRowKey={(row) => row.id} />);
    expect(screen.queryByRole("button", { name: "kit.pager.next" })).toBeNull();
  });
});
