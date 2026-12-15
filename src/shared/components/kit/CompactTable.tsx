import "./kit.css";
import { useState, type ReactNode } from "react";
import { Pager } from "./Pager";
import { BlockState, type BlockStatus } from "./BlockState";

export type CompactColumn<T> = {
  key: string;
  header: string;
  /** number / currency columns sit at the end of the row and read left-to-right. */
  numeric?: boolean;
  render: (row: T) => ReactNode;
};

export type CompactTableProps<T> = {
  columns: CompactColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  /** Rows per page; the pager appears only when there is more than one page. */
  pageSize?: number;
  status?: BlockStatus;
  emptyMessage?: string;
  errorMessage?: string;
  label?: string;
};

// A small dense table for dashboard blocks: no selection, no sorting, pages inside the block.
export function CompactTable<T>({ columns, rows, getRowKey, pageSize = 5, status = "ready", emptyMessage, errorMessage, label }: CompactTableProps<T>) {
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pageCount);
  const visible = rows.slice((current - 1) * pageSize, current * pageSize);
  const effectiveStatus = status === "ready" && rows.length === 0 ? "empty" : status;

  return (
    <BlockState status={effectiveStatus} emptyMessage={emptyMessage} errorMessage={errorMessage} rows={pageSize}>
      <table className="w-full table-fixed border-collapse text-sm" aria-label={label}>
        <thead>
          <tr className="border-b border-line">
            {columns.map((column) => (
              <th key={column.key} scope="col" className={`truncate py-1 text-xs font-bold text-muted ${column.numeric ? "text-end" : "text-start"}`}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visible.map((row) => (
            <tr key={getRowKey(row)} data-row-key={getRowKey(row)} className="border-b border-line last:border-b-0">
              {columns.map((column) => (
                <td key={column.key} className={`truncate py-1 text-ink ${column.numeric ? "text-end" : "text-start"}`}>
                  {column.numeric ? <span className="kit-num" dir="ltr">{column.render(row)}</span> : column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {pageCount > 1 && (
        <div className="mt-1 flex justify-end">
          <Pager page={current} pageSize={pageSize} total={rows.length} onPageChange={setPage} />
        </div>
      )}
    </BlockState>
  );
}
