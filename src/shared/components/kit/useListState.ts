import { useMemo, useState } from "react";
import { groupRows, pageRange, sortRows, type CellValue, type ListGroup, type SortState } from "./listUtils";

export type UseListStateOptions<T> = {
  rows: readonly T[];
  /** Value to sort by, per column key. A column without an entry is not sorted. */
  sortValues?: Record<string, (row: T) => CellValue>;
  /** Grouping choices, per id: the group key of a row, and optionally its label. */
  groupers?: Record<string, { key: (row: T) => string; label?: (key: string, first: T) => string }>;
  pageSize?: number;
  initialSort?: SortState | null;
  initialGroupBy?: string | null;
};

// List state for a page that already holds all its rows (client-side sort / group / page / select).
// A page that asks the server keeps the same pieces of state itself and passes them to ListView.
export function useListState<T>({ rows, sortValues = {}, groupers = {}, pageSize = 80, initialSort = null, initialGroupBy = null }: UseListStateOptions<T>) {
  const [sort, setSort] = useState<SortState | null>(initialSort);
  const [groupBy, setGroupBy] = useState<string | null>(initialGroupBy);
  const [page, setPage] = useState(1);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());

  const sorted = useMemo(() => {
    const getValue = sort ? sortValues[sort.key] : undefined;
    return sort && getValue ? sortRows(rows, getValue, sort.direction) : [...rows];
    // sortValues / groupers are plain config objects, usually written inline by the page
  }, [rows, sort]);

  const range = pageRange(page, pageSize, sorted.length);
  const pageRows = useMemo(() => sorted.slice(Math.max(range.start - 1, 0), range.end), [sorted, range.start, range.end]);

  const grouper = groupBy ? groupers[groupBy] : undefined;
  const groups: ListGroup<T>[] | undefined = useMemo(
    () => (grouper ? groupRows(pageRows, grouper.key, grouper.label) : undefined),
    [pageRows, groupBy],
  );

  return {
    sort,
    setSort,
    groupBy,
    setGroupBy,
    page: range.page,
    setPage,
    pageSize,
    total: sorted.length,
    selectedKeys,
    setSelectedKeys,
    /** Rows of the current page, sorted (undefined when grouped -- pass `groups` instead). */
    rows: groups ? undefined : pageRows,
    groups,
  };
}
