// Pure helpers behind ListView / Pager. No React here, so pages and tests can use them directly.

export type SortDirection = "asc" | "desc";
export type SortState = { key: string; direction: SortDirection };
export type CellValue = string | number | null | undefined;

export type ListGroup<T> = { key: string; label: string; rows: T[] };

/** Header click: a new column starts ascending, the same column flips. */
export function nextSort(current: SortState | null | undefined, key: string): SortState {
  if (!current || current.key !== key) return { key, direction: "asc" };
  return { key, direction: current.direction === "asc" ? "desc" : "asc" };
}

/** Stable sort by one value. Numbers compare as numbers, text with the locale; empty values go last. */
export function sortRows<T>(rows: readonly T[], getValue: (row: T) => CellValue, direction: SortDirection = "asc"): T[] {
  const sign = direction === "asc" ? 1 : -1;
  return rows
    .map((row, index) => ({ row, index, value: getValue(row) }))
    .sort((a, b) => {
      const aEmpty = a.value === null || a.value === undefined || a.value === "";
      const bEmpty = b.value === null || b.value === undefined || b.value === "";
      if (aEmpty || bEmpty) return aEmpty === bEmpty ? a.index - b.index : aEmpty ? 1 : -1;
      const compared =
        typeof a.value === "number" && typeof b.value === "number"
          ? a.value - b.value
          : String(a.value).localeCompare(String(b.value), undefined, { numeric: true, sensitivity: "base" });
      return compared === 0 ? a.index - b.index : compared * sign;
    })
    .map((entry) => entry.row);
}

/** Groups keep the order in which each key first appears. */
export function groupRows<T>(rows: readonly T[], getKey: (row: T) => string, getLabel: (key: string, first: T) => string = (key) => key): ListGroup<T>[] {
  const groups = new Map<string, ListGroup<T>>();
  for (const row of rows) {
    const key = getKey(row);
    const group = groups.get(key);
    if (group) group.rows.push(row);
    else groups.set(key, { key, label: getLabel(key, row), rows: [row] });
  }
  return [...groups.values()];
}

/** Sum of a numeric column. Works in integer minor units (default 2 digits) so 0.1 + 0.2 is 0.3. */
export function sumBy<T>(rows: readonly T[], getValue: (row: T) => CellValue, digits = 2): number {
  const scale = 10 ** digits;
  let total = 0;
  for (const row of rows) {
    const value = getValue(row);
    if (typeof value === "number" && Number.isFinite(value)) total += Math.round(value * scale);
  }
  return total / scale;
}

export type PageRange = { start: number; end: number; page: number; pageCount: number; hasPrevious: boolean; hasNext: boolean };

/** "start-end / total" for a 1-based page. A page past the end is clamped to the last page. */
export function pageRange(page: number, pageSize: number, total: number): PageRange {
  const size = Math.max(1, Math.floor(pageSize) || 1);
  const count = Math.max(0, Math.floor(total) || 0);
  const pageCount = Math.max(1, Math.ceil(count / size));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pageCount);
  if (count === 0) return { start: 0, end: 0, page: 1, pageCount: 1, hasPrevious: false, hasNext: false };
  return {
    start: (current - 1) * size + 1,
    end: Math.min(current * size, count),
    page: current,
    pageCount,
    hasPrevious: current > 1,
    hasNext: current < pageCount,
  };
}

export type SelectionState = "none" | "some" | "all";

export function selectionState(visibleKeys: readonly string[], selected: ReadonlySet<string>): SelectionState {
  if (visibleKeys.length === 0) return "none";
  let count = 0;
  for (const key of visibleKeys) if (selected.has(key)) count += 1;
  return count === 0 ? "none" : count === visibleKeys.length ? "all" : "some";
}

/** Select-all: everything visible becomes selected, unless it already is -- then it is cleared. Keys that
    are not visible (other pages) are left as they were. */
export function toggleAll(visibleKeys: readonly string[], selected: ReadonlySet<string>): Set<string> {
  const next = new Set(selected);
  if (selectionState(visibleKeys, selected) === "all") visibleKeys.forEach((key) => next.delete(key));
  else visibleKeys.forEach((key) => next.add(key));
  return next;
}

export function toggleOne(key: string, selected: ReadonlySet<string>): Set<string> {
  const next = new Set(selected);
  if (!next.delete(key)) next.add(key);
  return next;
}

export function formatNumber(value: number, digits = 0): string {
  return value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** True when the element sits in a right-to-left context (nearest [dir], else the document). */
export function isRtl(element: Element | null): boolean {
  const own = element?.closest("[dir]")?.getAttribute("dir");
  return (own || document.documentElement.dir) === "rtl";
}
