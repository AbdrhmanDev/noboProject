import "./kit.css";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronDown } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import "../ui/skeleton.css";
import { EmptyState, ErrorState } from "../ui";
import { formatNumber, nextSort, selectionState, sumBy, toggleAll, toggleOne, type CellValue, type ListGroup, type SortState } from "./listUtils";

export type ListColumnType = "text" | "number" | "currency";

export type ListColumn<T> = {
  key: string;
  header: string;
  /** number / currency: aligned to the end of the row, shown left-to-right, and can be totalled. */
  type?: ListColumnType;
  /** The raw value: what is shown by default, sorted by the page, and summed for totals. */
  value?: (row: T) => CellValue;
  /** Custom cell (badge, link ...). Without it the value is shown. */
  render?: (row: T) => ReactNode;
  /** Shows a sort button in the header; the page does the sorting (onSortChange). */
  sortable?: boolean;
  /** Sum this column in group rows and in the footer. */
  total?: boolean;
  /** Decimal places of this column: totals are summed exactly at this precision (default 2; e.g. 3 for KWD). */
  fractionDigits?: number;
  /** How a number of this column is written (cells without `render`, and totals). */
  format?: (value: number) => string;
  className?: string;
};

export type ListViewProps<T> = {
  columns: ListColumn<T>[];
  /** Flat rows, already filtered / sorted / paged by the page. */
  rows?: T[];
  /** Grouped rows instead of `rows` (see groupRows). */
  groups?: ListGroup<T>[];
  getRowKey: (row: T) => string;
  sort?: SortState | null;
  onSortChange?: (sort: SortState) => void;
  /** Passing both turns the checkbox column on. */
  selectedKeys?: ReadonlySet<string>;
  onSelectionChange?: (keys: Set<string>) => void;
  onRowClick?: (row: T) => void;
  /** Extra classes for one row, e.g. a warning tint on a row that still needs input. */
  getRowClassName?: (row: T) => string | undefined;
  status?: "ready" | "loading" | "error";
  /** Footer row with the sum of every `total` column. */
  showTotals?: boolean;
  /** Inside a FillBody: the list scrolls in its own box and the column headers (and totals) stay in view. */
  fill?: boolean;
  /** Accessible name of the table. */
  label?: string;
  emptyTitle?: string;
  emptyMessage?: string;
  errorTitle?: string;
  errorMessage?: string;
};

const isNumeric = (column: { type?: ListColumnType }) => column.type === "number" || column.type === "currency";
// Item 8 (owner 2026-12-28): while loading, the table itself with its headers and grey bars of fixed widths, so the page keeps its
// size and the columns do not jump when the rows arrive.
const SKELETON_ROWS = 6;
const SKELETON_TEXT_WIDTHS = ["w-3/4", "w-1/2", "w-2/3", "w-3/5", "w-4/5"];
const alignClass = (column: { type?: ListColumnType }) => (isNumeric(column) ? "text-end" : "text-start");

function formatFor<T>(column: ListColumn<T>) {
  const digits = column.fractionDigits ?? (column.type === "currency" ? 2 : 0);
  return column.format ?? ((value: number) => formatNumber(value, digits));
}

// Dense data table: sortable headers, checkbox selection, collapsible groups with counts and totals, a
// footer total. It draws what it is given -- sorting, grouping, selection and paging are owned by the
// page (useListState does it for pages that hold all their rows). Only "is this group open" lives here.
export function ListView<T>({
  columns,
  rows,
  groups,
  getRowKey,
  sort,
  onSortChange,
  selectedKeys,
  onSelectionChange,
  onRowClick,
  getRowClassName,
  status = "ready",
  showTotals = false,
  fill = false,
  label,
  emptyTitle,
  emptyMessage,
  errorTitle,
  errorMessage,
}: ListViewProps<T>) {
  const { t } = useI18n();
  const [closedGroups, setClosedGroups] = useState<ReadonlySet<string>>(new Set());
  const selectAllRef = useRef<HTMLInputElement>(null);

  const selectable = Boolean(selectedKeys && onSelectionChange);
  const selected = selectedKeys ?? EMPTY;
  const allRows = groups ? groups.flatMap((group) => group.rows) : rows ?? [];
  const visibleKeys = allRows.map(getRowKey);
  const headerState = selectionState(visibleKeys, selected);

  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = headerState === "some";
  }, [headerState]);

  if (status === "loading")
    return (
      <div
        className={`kit-frame overflow-x-auto border border-line kit-surface ${fill ? "kit-list-fill" : ""}`}
        role="status"
        aria-busy="true"
        data-testid="kit-list-skeleton"
      >
        <span className="sr-only">{t("kit.list.loading")}</span>
        <table className="w-full min-w-[640px] border-collapse text-sm" aria-hidden="true">
          <thead>
            <tr className="border-b border-line-strong">
              {columns.map((column) => (
                <th key={column.key} scope="col" className={`whitespace-nowrap px-3 py-2 text-sm font-bold text-ink ${alignClass(column)} ${column.className ?? ""}`}>
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: SKELETON_ROWS }, (_, row) => (
              <tr key={row} className="border-b border-line last:border-b-0">
                {columns.map((column, index) => (
                  <td key={column.key} className={`px-3 py-1.5 ${alignClass(column)}`}>
                    <span
                      className={`nobo-skeleton inline-block h-3 rounded align-middle ${isNumeric(column) ? "w-14" : SKELETON_TEXT_WIDTHS[(row + index) % SKELETON_TEXT_WIDTHS.length]}`}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  if (status === "error") return <div className="kit-frame"><ErrorState title={errorTitle ?? t("kit.list.errorTitle")} message={errorMessage ?? t("kit.list.errorMessage")} /></div>;
  if (allRows.length === 0) return <div className="kit-frame"><EmptyState title={emptyTitle ?? t("kit.list.emptyTitle")} message={emptyMessage ?? t("kit.list.emptyMessage")} /></div>;

  const hasTotals = columns.some((column) => column.total);

  const renderCell = (column: ListColumn<T>, row: T): ReactNode => {
    const content = column.render ? column.render(row) : defaultCell(column, row);
    return isNumeric(column) ? <span className="kit-num" dir="ltr">{content}</span> : content;
  };

  const renderTotal = (column: ListColumn<T>, source: T[]): ReactNode =>
    column.total && column.value ? (
      <span className="kit-num" dir="ltr">{formatFor(column)(sumBy(source, column.value, column.fractionDigits ?? 2))}</span>
    ) : null;

  const renderRow = (row: T) => {
    const key = getRowKey(row);
    const isSelected = selected.has(key);
    const interactive = Boolean(onRowClick) || selectable;
    const onKeyDown = (event: KeyboardEvent<HTMLTableRowElement>) => {
      if (event.target !== event.currentTarget) return; // keys typed in a control inside the row are its own
      if (event.key === "Enter" && onRowClick) {
        event.preventDefault();
        onRowClick(row);
      } else if (event.key === " " && selectable) {
        event.preventDefault();
        onSelectionChange?.(toggleOne(key, selected));
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        moveRowFocus(event.currentTarget, event.key === "ArrowDown" ? 1 : -1);
      }
    };
    return (
      <tr
        key={key}
        data-row-key={key}
        tabIndex={interactive ? 0 : undefined}
        aria-selected={selectable ? isSelected : undefined}
        onClick={onRowClick ? () => onRowClick(row) : undefined}
        onKeyDown={interactive ? onKeyDown : undefined}
        className={`kit-row border-b border-line last:border-b-0 ${isSelected ? "bg-accent-soft" : ""} ${
          onRowClick ? "cursor-pointer transition-colors hover:bg-hover" : ""
        } ${getRowClassName?.(row) ?? ""}`}
      >
        {selectable && (
          <td className="w-9 px-3 py-1.5" onClick={(event) => event.stopPropagation()}>
            <input
              type="checkbox"
              checked={isSelected}
              onChange={() => onSelectionChange?.(toggleOne(key, selected))}
              aria-label={t("kit.list.selectRow")}
              className="kit-focus h-3.5 w-3.5 cursor-pointer align-middle accent-[var(--brand-blue-strong)]"
            />
          </td>
        )}
        {columns.map((column) => (
          <td key={column.key} className={`px-3 py-1.5 text-ink ${alignClass(column)} ${column.className ?? ""}`}>
            {renderCell(column, row)}
          </td>
        ))}
      </tr>
    );
  };

  const renderGroup = (group: ListGroup<T>) => {
    const open = !closedGroups.has(group.key);
    const toggle = () =>
      setClosedGroups((current) => {
        const next = new Set(current);
        if (!next.delete(group.key)) next.add(group.key);
        return next;
      });
    // The group label spans the checkbox column and every column before the first totalled one.
    const firstTotal = columns.findIndex((column) => column.total);
    const labelSpan = (firstTotal === -1 ? columns.length : Math.max(firstTotal, 1)) + (selectable ? 1 : 0);
    const rest = columns.slice(firstTotal === -1 ? columns.length : Math.max(firstTotal, 1));
    return [
      <tr key={`group-${group.key}`} data-group-key={group.key} className="border-b border-line kit-raised">
        <th scope="rowgroup" colSpan={labelSpan} className="px-3 py-1.5 text-start text-sm font-bold">
          <button type="button" onClick={toggle} aria-expanded={open} className="kit-focus flex items-center gap-1.5 rounded text-ink">
            <ChevronDown size={14} className={`shrink-0 transition-transform ${open ? "" : "kit-collapsed"}`} aria-hidden="true" />
            <span className="truncate">{group.label}</span>
            <span className="kit-num font-normal text-subtle" dir="ltr">({group.rows.length})</span>
          </button>
        </th>
        {rest.map((column) => (
          <td key={column.key} data-group-total={column.key} className={`px-3 py-1.5 text-sm font-bold text-ink ${alignClass(column)}`}>
            {renderTotal(column, group.rows)}
          </td>
        ))}
      </tr>,
      ...(open ? group.rows.map(renderRow) : []),
    ];
  };

  return (
    <div className={`kit-frame overflow-x-auto border border-line kit-surface ${fill ? "kit-list-fill" : ""}`} data-fill={fill || undefined}>
      <table className="w-full min-w-[640px] border-collapse text-sm" aria-label={label}>
        <thead>
          <tr className="border-b border-line-strong">
            {selectable && (
              <th scope="col" className="w-9 px-3 py-2 text-start">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  checked={headerState === "all"}
                  onChange={() => onSelectionChange?.(toggleAll(visibleKeys, selected))}
                  aria-label={t("kit.list.selectAll")}
                  className="kit-focus h-3.5 w-3.5 cursor-pointer align-middle accent-[var(--brand-blue-strong)]"
                />
              </th>
            )}
            {columns.map((column) => {
              const active = sort?.key === column.key ? sort.direction : null;
              const sortable = Boolean(column.sortable && onSortChange);
              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={sortable ? (active === "asc" ? "ascending" : active === "desc" ? "descending" : "none") : undefined}
                  className={`whitespace-nowrap px-3 py-2 text-sm font-bold text-ink ${alignClass(column)} ${column.className ?? ""}`}
                >
                  {sortable ? (
                    <button
                      type="button"
                      onClick={() => onSortChange?.(nextSort(sort, column.key))}
                      className={`kit-focus inline-flex items-center gap-1 rounded hover:text-accent ${isNumeric(column) ? "flex-row-reverse" : ""}`}
                    >
                      {column.header}
                      {active === "desc" ? (
                        <ArrowDown size={13} aria-hidden="true" />
                      ) : (
                        <ArrowUp size={13} className={active ? "" : "opacity-0"} aria-hidden="true" />
                      )}
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>{groups ? groups.flatMap(renderGroup) : allRows.map(renderRow)}</tbody>
        {showTotals && hasTotals && (
          <tfoot>
            <tr className="border-t border-line-strong kit-raised">
              {selectable && <td />}
              {columns.map((column) => (
                <td key={column.key} data-total={column.key} className={`px-3 py-2 text-sm font-bold text-ink ${alignClass(column)}`}>
                  {renderTotal(column, allRows)}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
      <span className="sr-only" aria-live="polite">
        {selectable && selected.size > 0 ? t("kit.list.selectedCount", { count: selected.size }) : ""}
      </span>
    </div>
  );
}

const EMPTY: ReadonlySet<string> = new Set();

function defaultCell<T>(column: ListColumn<T>, row: T): ReactNode {
  const value = column.value?.(row);
  if (value === null || value === undefined) return "";
  return typeof value === "number" && isNumeric(column) ? formatFor(column)(value) : value;
}

function moveRowFocus(row: HTMLTableRowElement, step: 1 | -1) {
  let next = step === 1 ? row.nextElementSibling : row.previousElementSibling;
  while (next && !(next instanceof HTMLTableRowElement && next.tabIndex === 0)) {
    next = step === 1 ? next.nextElementSibling : next.previousElementSibling;
  }
  if (next instanceof HTMLElement) next.focus();
}
