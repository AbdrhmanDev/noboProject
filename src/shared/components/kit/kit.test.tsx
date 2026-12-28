import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";

vi.mock("../../../i18n/I18nContext", () => ({
  useI18n: () => ({ t: (key: string, vars?: Record<string, unknown>) => (vars ? `${key} ${JSON.stringify(vars)}` : key) }),
}));

import {
  ControlPanel, FillBody, FillPage, ListView, Notebook, Pager, SearchBar, StatusBar, groupRows, nextSort, pageRange, selectionState, sortRows,
  statusTone, sumBy, toggleAll, useListState, type ListColumn, type SortState,
} from "./index";

type Row = { id: string; name: string; branch: string; amount: number | null };
const ROWS: Row[] = [
  { id: "a", name: "Banana", branch: "JED", amount: 10.1 },
  { id: "b", name: "apple", branch: "RUH", amount: 200 },
  { id: "c", name: "Cherry", branch: "JED", amount: 0.2 },
  { id: "d", name: "date", branch: "RUH", amount: null },
];
const COLUMNS: ListColumn<Row>[] = [
  { key: "name", header: "Name", value: (row) => row.name, sortable: true },
  { key: "branch", header: "Branch", value: (row) => row.branch },
  { key: "amount", header: "Amount", type: "currency", value: (row) => row.amount, sortable: true, total: true },
];
const names = () => screen.getAllByRole("row").filter((row) => row.hasAttribute("data-row-key")).map((row) => row.getAttribute("data-row-key"));

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute("dir");
});

describe("sorting", () => {
  it("sorts text without case, numbers as numbers, and keeps empty values last in both directions", () => {
    expect(sortRows(ROWS, (row) => row.name).map((row) => row.id)).toEqual(["b", "a", "c", "d"]);
    expect(sortRows(ROWS, (row) => row.amount, "asc").map((row) => row.id)).toEqual(["c", "a", "b", "d"]);
    expect(sortRows(ROWS, (row) => row.amount, "desc").map((row) => row.id)).toEqual(["b", "a", "c", "d"]);
  });

  it("a new column starts ascending and the same column flips", () => {
    expect(nextSort(null, "name")).toEqual({ key: "name", direction: "asc" });
    expect(nextSort({ key: "name", direction: "asc" }, "name")).toEqual({ key: "name", direction: "desc" });
    expect(nextSort({ key: "name", direction: "desc" }, "amount")).toEqual({ key: "amount", direction: "asc" });
  });

  it("the header asks the page to sort, and shows the current order with aria-sort", () => {
    function Page() {
      const list = useListState<Row>({ rows: ROWS, sortValues: { name: (row) => row.name, amount: (row) => row.amount } });
      return <ListView columns={COLUMNS} rows={list.rows} getRowKey={(row) => row.id} sort={list.sort} onSortChange={list.setSort} />;
    }
    render(<Page />);
    expect(names()).toEqual(["a", "b", "c", "d"]);
    expect(screen.getByRole("columnheader", { name: "Amount" }).getAttribute("aria-sort")).toBe("none");
    // a column that is not sortable has no button and no aria-sort
    expect(screen.getByRole("columnheader", { name: "Branch" }).hasAttribute("aria-sort")).toBe(false);
    expect(within(screen.getByRole("columnheader", { name: "Branch" })).queryByRole("button")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Amount" }));
    expect(names()).toEqual(["c", "a", "b", "d"]);
    expect(screen.getByRole("columnheader", { name: "Amount" }).getAttribute("aria-sort")).toBe("ascending");
    fireEvent.click(screen.getByRole("button", { name: "Amount" }));
    expect(names()).toEqual(["b", "a", "c", "d"]);
    expect(screen.getByRole("columnheader", { name: "Amount" }).getAttribute("aria-sort")).toBe("descending");
    expect(screen.getByRole("columnheader", { name: "Name" }).getAttribute("aria-sort")).toBe("none");
  });
});

describe("grouping totals", () => {
  it("sums in minor units, so 10.1 + 0.2 is exactly 10.3, and skips empty values", () => {
    expect(sumBy(ROWS, (row) => row.amount)).toBe(210.3);
    expect(sumBy([{ v: 0.1 }, { v: 0.2 }], (row) => row.v)).toBe(0.3);
  });

  it("shows each group's count and total, the footer total, and collapses a group", () => {
    const groups = groupRows(ROWS, (row) => row.branch);
    expect(groups.map((group) => [group.key, group.rows.length])).toEqual([["JED", 2], ["RUH", 2]]);
    const { container } = render(<ListView columns={COLUMNS} groups={groups} getRowKey={(row) => row.id} showTotals />);

    const jed = container.querySelector('[data-group-key="JED"]') as HTMLElement;
    const ruh = container.querySelector('[data-group-key="RUH"]') as HTMLElement;
    expect(jed.textContent).toContain("JED");
    expect(jed.textContent).toContain("(2)");
    expect(jed.querySelector('[data-group-total="amount"]')?.textContent).toBe("10.30");
    expect(ruh.querySelector('[data-group-total="amount"]')?.textContent).toBe("200.00");
    // the group label covers the columns before the first totalled one
    expect(jed.querySelector('[data-group-total="branch"]')).toBeNull();
    expect(jed.querySelector("th")?.colSpan).toBe(2);
    expect(container.querySelector('tfoot [data-total="amount"]')?.textContent).toBe("210.30");
    expect(container.querySelector('tfoot [data-total="name"]')?.textContent).toBe("");

    const toggle = within(jed).getByRole("button");
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(names()).toEqual(["b", "d"]);
    // a closed group still counts in its own total and in the footer
    expect(jed.querySelector('[data-group-total="amount"]')?.textContent).toBe("10.30");
    expect(container.querySelector('tfoot [data-total="amount"]')?.textContent).toBe("210.30");
  });

  it("sums at the column's own precision (3 decimals) and writes totals with the column's format", () => {
    const rows = [{ id: "1", v: 0.001 }, { id: "2", v: 0.002 }, { id: "3", v: 1.0004 }];
    const columns: ListColumn<(typeof rows)[number]>[] = [
      { key: "n", header: "N", value: (row) => row.id },
      { key: "v", header: "V", type: "currency", value: (row) => row.v, total: true, fractionDigits: 3, format: (value) => `${value.toFixed(3)} KWD` },
    ];
    const { container } = render(<ListView columns={columns} rows={rows} getRowKey={(row) => row.id} showTotals />);
    expect(container.querySelector('tfoot [data-total="v"]')?.textContent).toBe("1.003 KWD");
    expect(container.querySelector('[data-row-key="1"] td:last-child')?.textContent).toBe("0.001 KWD");
  });

  it("has no footer unless asked", () => {
    const { container } = render(<ListView columns={COLUMNS} rows={ROWS} getRowKey={(row) => row.id} />);
    expect(container.querySelector("tfoot")).toBeNull();
  });
});

describe("selection", () => {
  function Page({ initial = [] as string[] }) {
    const [selected, setSelected] = useState<Set<string>>(new Set(initial));
    return (
      <>
        <ListView columns={COLUMNS} rows={ROWS} getRowKey={(row) => row.id} selectedKeys={selected} onSelectionChange={setSelected} />
        <output data-testid="selected">{[...selected].sort().join(",")}</output>
      </>
    );
  }
  const selectAll = () => screen.getByRole("checkbox", { name: "kit.list.selectAll" }) as HTMLInputElement;
  const rowBoxes = () => screen.getAllByRole("checkbox", { name: "kit.list.selectRow" }) as HTMLInputElement[];

  it("select-all selects every row, then clears them", () => {
    render(<Page />);
    expect(selectAll().checked).toBe(false);
    expect(selectAll().indeterminate).toBe(false);
    fireEvent.click(selectAll());
    expect(screen.getByTestId("selected").textContent).toBe("a,b,c,d");
    expect(selectAll().checked).toBe(true);
    expect(rowBoxes().every((box) => box.checked)).toBe(true);
    fireEvent.click(selectAll());
    expect(screen.getByTestId("selected").textContent).toBe("");
  });

  it("a partial selection shows the mixed state, and select-all completes it", () => {
    render(<Page />);
    fireEvent.click(rowBoxes()[1]);
    expect(screen.getByTestId("selected").textContent).toBe("b");
    expect(selectAll().indeterminate).toBe(true);
    expect(selectAll().checked).toBe(false);
    fireEvent.click(selectAll());
    expect(screen.getByTestId("selected").textContent).toBe("a,b,c,d");
    expect(selectAll().indeterminate).toBe(false);
  });

  it("select-all leaves rows of other pages alone", () => {
    expect(selectionState(["a", "b"], new Set(["z"]))).toBe("none");
    expect([...toggleAll(["a", "b"], new Set(["z"]))].sort()).toEqual(["a", "b", "z"]);
    expect([...toggleAll(["a", "b"], new Set(["a", "b", "z"]))]).toEqual(["z"]);
  });

  it("no checkbox column without selection props; ticking a box does not open the row", () => {
    const onRowClick = vi.fn();
    const { unmount } = render(<ListView columns={COLUMNS} rows={ROWS} getRowKey={(row) => row.id} onRowClick={onRowClick} />);
    expect(screen.queryByRole("checkbox")).toBeNull();
    unmount();

    const onSelectionChange = vi.fn();
    render(<ListView columns={COLUMNS} rows={ROWS} getRowKey={(row) => row.id} onRowClick={onRowClick} selectedKeys={new Set()} onSelectionChange={onSelectionChange} />);
    fireEvent.click(rowBoxes()[0]);
    expect(onSelectionChange).toHaveBeenCalledTimes(1);
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it("keyboard on a row: Enter opens it, Space selects it, arrows move the focus", () => {
    const onRowClick = vi.fn();
    const onSelectionChange = vi.fn();
    const { container } = render(
      <ListView columns={COLUMNS} rows={ROWS} getRowKey={(row) => row.id} onRowClick={onRowClick} selectedKeys={new Set()} onSelectionChange={onSelectionChange} />,
    );
    const row = (key: string) => container.querySelector(`[data-row-key="${key}"]`) as HTMLElement;
    expect(row("a").tabIndex).toBe(0);
    row("a").focus();
    fireEvent.keyDown(row("a"), { key: "Enter" });
    expect(onRowClick).toHaveBeenCalledWith(ROWS[0]);
    fireEvent.keyDown(row("a"), { key: " " });
    expect([...onSelectionChange.mock.calls[0][0]]).toEqual(["a"]);
    fireEvent.keyDown(row("a"), { key: "ArrowDown" });
    expect(document.activeElement).toBe(row("b"));
    fireEvent.keyDown(row("b"), { key: "ArrowUp" });
    expect(document.activeElement).toBe(row("a"));
  });
});

describe("list states", () => {
  it("shows the shared loading, error and empty states instead of a table", () => {
    const { rerender } = render(<ListView columns={COLUMNS} rows={ROWS} getRowKey={(row) => row.id} status="loading" />);
    expect(screen.getByRole("status").getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByRole("table")).toBeNull();
    // Item 8: the loading table keeps the real headers and fixed-width bars (6 rows), so the layout does not jump.
    const skeleton = screen.getByTestId("kit-list-skeleton");
    expect([...skeleton.querySelectorAll("th")].map((th) => th.textContent)).toEqual(COLUMNS.map((column) => column.header));
    expect(skeleton.querySelectorAll("tbody tr")).toHaveLength(6);
    rerender(<ListView columns={COLUMNS} rows={ROWS} getRowKey={(row) => row.id} status="error" />);
    expect(screen.getByText("kit.list.errorTitle")).toBeTruthy();
    rerender(<ListView columns={COLUMNS} rows={[]} getRowKey={(row) => row.id} emptyTitle="Nothing here" />);
    expect(screen.getByText("Nothing here")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });
});

describe("pager boundaries", () => {
  it("computes the range and clamps a page past the end", () => {
    expect(pageRange(1, 80, 200)).toMatchObject({ start: 1, end: 80, hasPrevious: false, hasNext: true });
    expect(pageRange(3, 80, 200)).toMatchObject({ start: 161, end: 200, hasPrevious: true, hasNext: false });
    expect(pageRange(9, 80, 200)).toMatchObject({ page: 3, start: 161, end: 200 });
    expect(pageRange(0, 80, 200)).toMatchObject({ page: 1, start: 1 });
    expect(pageRange(1, 80, 80)).toMatchObject({ start: 1, end: 80, hasPrevious: false, hasNext: false });
    expect(pageRange(1, 80, 0)).toMatchObject({ start: 0, end: 0, hasPrevious: false, hasNext: false });
  });

  it("previous is off on the first page and next on the last", () => {
    const onPageChange = vi.fn();
    const { rerender } = render(<Pager page={1} pageSize={80} total={200} onPageChange={onPageChange} />);
    const previous = () => screen.getByRole("button", { name: "kit.pager.previous" }) as HTMLButtonElement;
    const next = () => screen.getByRole("button", { name: "kit.pager.next" }) as HTMLButtonElement;
    expect(screen.getByTestId("kit-pager-range").textContent).toBe("1-80 / 200");
    expect(previous().disabled).toBe(true);
    expect(next().disabled).toBe(false);
    fireEvent.click(previous());
    expect(onPageChange).not.toHaveBeenCalled();
    fireEvent.click(next());
    expect(onPageChange).toHaveBeenLastCalledWith(2);

    rerender(<Pager page={3} pageSize={80} total={200} onPageChange={onPageChange} />);
    expect(screen.getByTestId("kit-pager-range").textContent).toBe("161-200 / 200");
    expect(next().disabled).toBe(true);
    fireEvent.click(previous());
    expect(onPageChange).toHaveBeenLastCalledWith(2);

    rerender(<Pager page={1} pageSize={80} total={0} onPageChange={onPageChange} />);
    expect(screen.getByTestId("kit-pager-range").textContent).toBe("0");
    expect(previous().disabled).toBe(true);
    expect(next().disabled).toBe(true);
  });
});

describe("search facets", () => {
  const facets = [
    { id: "f1", kind: "filter" as const, label: "Unpaid" },
    { id: "g1", kind: "groupBy" as const, label: "Branch" },
  ];

  it("removes the chip whose X is pressed, and the last chip on Backspace in an empty box", () => {
    const onRemoveFacet = vi.fn();
    const { rerender } = render(<SearchBar value="" onChange={() => undefined} facets={facets} onRemoveFacet={onRemoveFacet} />);
    fireEvent.click(screen.getByRole("button", { name: 'kit.search.removeFacet {"label":"Unpaid"}' }));
    expect(onRemoveFacet).toHaveBeenLastCalledWith("f1");
    fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Backspace" });
    expect(onRemoveFacet).toHaveBeenLastCalledWith("g1");

    // with text in the box, Backspace edits the text only
    rerender(<SearchBar value="abc" onChange={() => undefined} facets={facets} onRemoveFacet={onRemoveFacet} />);
    fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Backspace" });
    expect(onRemoveFacet).toHaveBeenCalledTimes(2);
  });

  it("a removed chip disappears when the page drops it", () => {
    function Page() {
      const [active, setActive] = useState(facets);
      return <SearchBar value="" onChange={() => undefined} facets={active} onRemoveFacet={(id) => setActive((current) => current.filter((facet) => facet.id !== id))} />;
    }
    const { container } = render(<Page />);
    expect(container.querySelectorAll("[data-facet]").length).toBe(2);
    fireEvent.click(screen.getByRole("button", { name: 'kit.search.removeFacet {"label":"Branch"}' }));
    expect([...container.querySelectorAll("[data-facet]")].map((chip) => chip.getAttribute("data-facet"))).toEqual(["f1"]);
  });

  it("the dropdown opens with only the menus given, toggles an option, and closes on Escape", () => {
    const onToggle = vi.fn();
    render(<SearchBar value="" onChange={() => undefined} filters={{ options: [{ id: "unpaid", label: "Unpaid", active: true }, { id: "mine", label: "Mine" }], onToggle }} />);
    const toggle = screen.getByRole("button", { name: "kit.search.options" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("group", { name: "kit.search.filters" })).toBeTruthy();
    expect(screen.queryByRole("group", { name: "kit.search.groupBy" })).toBeNull();
    expect(screen.getByRole("menuitemcheckbox", { name: "Unpaid" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Mine" }));
    expect(onToggle).toHaveBeenCalledWith("mine");
    fireEvent.keyDown(screen.getByRole("menuitemcheckbox", { name: "Mine" }), { key: "Escape" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });

  it("no dropdown button without menus", () => {
    render(<SearchBar value="" onChange={() => undefined} />);
    expect(screen.queryByRole("button", { name: "kit.search.options" })).toBeNull();
  });
});

describe("control panel", () => {
  it("marks the last breadcrumb as the current page and shows only the views a page passes", () => {
    const onChange = vi.fn();
    const goSales = vi.fn();
    render(
      <ControlPanel
        breadcrumbs={[{ label: "Sales", onClick: goSales }, { label: "Orders" }]}
        views={{ views: ["list", "graph"], current: "list", onChange }}
      />,
    );
    expect(screen.getByText("Orders").getAttribute("aria-current")).toBe("page");
    fireEvent.click(screen.getByRole("button", { name: "Sales" }));
    expect(goSales).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "kit.views.list" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByRole("button", { name: "kit.views.kanban" })).toBeNull();
    expect(screen.queryByRole("button", { name: "kit.views.pivot" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "kit.views.graph" }));
    expect(onChange).toHaveBeenCalledWith("graph");
    expect(screen.queryByRole("searchbox")).toBeNull();
  });
});

describe("status bar", () => {
  const stages = [{ id: "draft", label: "Draft" }, { id: "confirmed", label: "Confirmed" }, { id: "paid", label: "Paid" }];

  it("read-only: marks the current stage with aria-current and has no buttons", () => {
    render(<StatusBar stages={stages} current="confirmed" label="Order status" />);
    const list = screen.getByRole("list", { name: "Order status" });
    const items = within(list).getAllByRole("listitem");
    expect(items.map((item) => item.getAttribute("aria-current"))).toEqual([null, "step", null]);
    expect(within(list).queryByRole("button")).toBeNull();
  });

  it("clickable: the other stages are buttons, the current one is not", () => {
    const onStageClick = vi.fn();
    render(<StatusBar stages={stages} current="confirmed" onStageClick={onStageClick} />);
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["Draft", "Paid"]);
    fireEvent.click(screen.getByRole("button", { name: "Paid" }));
    expect(onStageClick).toHaveBeenCalledWith("paid");
  });

  it("an off-path state replaces the stages", () => {
    render(<StatusBar stages={stages} current="draft" exception="Cancelled" />);
    expect(screen.getByRole("status").textContent).toBe("Cancelled");
    expect(screen.queryByRole("list")).toBeNull();
  });
});

describe("notebook keyboard", () => {
  const tabs = [
    { id: "lines", label: "Lines", content: <p>lines body</p> },
    { id: "off", label: "Off", content: <p>off body</p>, disabled: true },
    { id: "info", label: "Info", content: <p>info body</p> },
    { id: "notes", label: "Notes", content: <p>notes body</p> },
  ];
  const tab = (name: string) => screen.getByRole("tab", { name });
  const selected = () => screen.getAllByRole("tab").filter((item) => item.getAttribute("aria-selected") === "true").map((item) => item.textContent);

  it("arrows move between enabled tabs and wrap; Home and End jump; only the open tab is tabbable", () => {
    render(<Notebook tabs={tabs} />);
    expect(selected()).toEqual(["Lines"]);
    expect(screen.getByRole("tabpanel").textContent).toBe("lines body");
    expect(tab("Lines").tabIndex).toBe(0);
    expect(tab("Info").tabIndex).toBe(-1);

    fireEvent.keyDown(tab("Lines"), { key: "ArrowRight" });
    expect(selected()).toEqual(["Info"]); // the disabled tab is skipped
    expect(document.activeElement).toBe(tab("Info"));
    expect(screen.getByRole("tabpanel").textContent).toBe("info body");
    expect(screen.getByRole("tabpanel").getAttribute("aria-labelledby")).toBe(tab("Info").id);

    fireEvent.keyDown(tab("Info"), { key: "End" });
    expect(selected()).toEqual(["Notes"]);
    fireEvent.keyDown(tab("Notes"), { key: "ArrowRight" });
    expect(selected()).toEqual(["Lines"]);
    fireEvent.keyDown(tab("Lines"), { key: "ArrowLeft" });
    expect(selected()).toEqual(["Notes"]);
    fireEvent.keyDown(tab("Notes"), { key: "Home" });
    expect(selected()).toEqual(["Lines"]);
  });

  it("in RTL the arrows are mirrored", () => {
    render(<div dir="rtl"><Notebook tabs={tabs} /></div>);
    fireEvent.keyDown(tab("Lines"), { key: "ArrowLeft" });
    expect(selected()).toEqual(["Info"]);
    fireEvent.keyDown(tab("Info"), { key: "ArrowRight" });
    expect(selected()).toEqual(["Lines"]);
  });

  it("a controlled notebook asks the page and shows what the page says", () => {
    const onTabChange = vi.fn();
    render(<Notebook tabs={tabs} activeTab="info" onTabChange={onTabChange} />);
    fireEvent.click(tab("Notes"));
    expect(onTabChange).toHaveBeenCalledWith("notes");
    expect(selected()).toEqual(["Info"]);
  });
});

describe("numbers in RTL", () => {
  it("number and currency cells are aligned to the row end and written left-to-right; text cells are not", () => {
    document.documentElement.dir = "rtl";
    const { container } = render(
      <div dir="rtl">
        <ListView columns={COLUMNS} groups={groupRows(ROWS, (row) => row.branch)} getRowKey={(row) => row.id} showTotals />
      </div>,
    );
    const cells = container.querySelectorAll('[data-row-key="a"] td');
    const [name, , amount] = [...cells];
    expect(amount.className).toContain("text-end");
    expect(amount.className).not.toContain("text-start");
    const number = amount.querySelector(".kit-num") as HTMLElement;
    expect(number.getAttribute("dir")).toBe("ltr");
    expect(number.textContent).toBe("10.10");
    expect(name.className).toContain("text-start");
    expect(name.querySelector(".kit-num")).toBeNull();

    // header, group total and footer total follow the same alignment
    expect(screen.getByRole("columnheader", { name: "Amount" }).className).toContain("text-end");
    for (const selector of ['[data-group-total="amount"]', 'tfoot [data-total="amount"]']) {
      const total = container.querySelector(selector) as HTMLElement;
      expect(total.className).toContain("text-end");
      expect(total.querySelector(".kit-num")?.getAttribute("dir")).toBe("ltr");
    }
  });
});

describe("own frame", () => {
  it("kit components carry their own frame and never use the neutral bg-* utilities that borderless pages clear", () => {
    const { container } = render(
      <>
        <ControlPanel
          breadcrumbs={[{ label: "Sales" }, { label: "Orders" }]}
          search={{ value: "", onChange: () => undefined, filters: { options: [{ id: "a", label: "A" }], onToggle: () => undefined } }}
          views={{ views: ["list", "kanban"], current: "list", onChange: () => undefined }}
          pager={{ page: 1, pageSize: 80, total: 200, onPageChange: () => undefined }}
        />
        <ListView columns={COLUMNS} groups={groupRows(ROWS, (row) => row.branch)} getRowKey={(row) => row.id} showTotals />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "kit.search.options" }));
    expect(container.querySelector('[class*="bg-surface"], [class*="bg-raised"], [class*="bg-canvas"], [class*="bg-inset"]')).toBeNull();
    expect(screen.getByRole("table").closest(".kit-frame")).not.toBeNull();
    expect(screen.getByRole("searchbox").closest(".kit-frame")).not.toBeNull();
    expect(screen.getByRole("button", { name: "kit.pager.next" }).closest(".kit-frame")).not.toBeNull();
    expect(screen.getByRole("button", { name: "kit.views.list" }).closest(".kit-frame")).not.toBeNull();
  });
});

describe("fill pages (the page does not scroll, the list does)", () => {
  it("a list in fill mode scrolls in its own box and keeps its header row; without it nothing changes", () => {
    const { container, rerender } = render(
      <FillPage data-testid="page">
        <div data-testid="fixed">control panel</div>
        <FillBody data-testid="body">
          <ListView fill columns={COLUMNS} rows={ROWS} getRowKey={(row) => row.id} showTotals />
        </FillBody>
      </FillPage>,
    );
    expect(screen.getByTestId("page").className).toContain("kit-fill");
    expect(screen.getByTestId("body").className).toContain("kit-fill-body");
    // the fixed part is a sibling of the scrolling body, never inside it
    expect(screen.getByTestId("body").contains(screen.getByTestId("fixed"))).toBe(false);
    const box = screen.getByRole("table").parentElement as HTMLElement;
    expect(box.className).toContain("kit-list-fill");
    expect(box.getAttribute("data-fill")).toBe("true");
    // header and totals are real thead / tfoot cells: the sticky rules in kit.css hang on them
    expect(box.querySelectorAll("thead th").length).toBe(3);
    expect(box.querySelectorAll("tfoot td").length).toBe(3);

    rerender(<ListView columns={COLUMNS} rows={ROWS} getRowKey={(row) => row.id} />);
    expect(container.querySelector(".kit-list-fill")).toBeNull();
    expect(container.querySelector("[data-fill]")).toBeNull();
  });
});

describe("status tone", () => {
  it("maps status codes however they are written, and falls back to neutral", () => {
    expect(statusTone("Paid")).toBe("success");
    expect(statusTone("PartiallyPaid")).toBe("warning");
    expect(statusTone("partially_paid")).toBe("warning");
    expect(statusTone("Cancelled")).toBe("danger");
    expect(statusTone("SomethingNew")).toBe("neutral");
    expect(statusTone(null)).toBe("neutral");
    expect(statusTone("Paid", { Paid: "info" })).toBe("info");
  });
});

describe("useListState paging", () => {
  it("pages the sorted rows and reports the total", () => {
    let state!: { sort: SortState | null; rows?: Row[]; total: number; page: number; setPage: (page: number) => void };
    function Page() {
      state = useListState<Row>({ rows: ROWS, pageSize: 3, initialSort: { key: "name", direction: "asc" }, sortValues: { name: (row) => row.name } });
      return <button onClick={() => state.setPage(2)}>next</button>;
    }
    render(<Page />);
    expect(state.total).toBe(4);
    expect(state.rows?.map((row) => row.id)).toEqual(["b", "a", "c"]);
    fireEvent.click(screen.getByRole("button", { name: "next" }));
    expect(state.page).toBe(2);
    expect(state.rows?.map((row) => row.id)).toEqual(["d"]);
  });
});
