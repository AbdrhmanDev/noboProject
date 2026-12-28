// CSV export for reports. UTF-8 with a BOM so Excel opens Arabic correctly; numbers stay plain numbers (no grouping, "." decimals).
// Text that a spreadsheet would run as a formula (starting with = + - @, a tab or a carriage return) is prefixed with an apostrophe.

const FORMULA_START = /^[=+\-@\t\r]/;
const BOM = String.fromCharCode(0xfeff);

export function csvCell(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  if (typeof value === "boolean") return value ? "true" : "false";
  let text = String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) || text !== text.trim() ? `"${text.replace(/"/g, '""')}"` : text;
}

/** columns: [{ header, value: (row) => any }] -> the CSV text, starting with the UTF-8 BOM, lines ending in CRLF. */
export function toCsv(columns, rows) {
  const lines = [columns.map((column) => csvCell(column.header)).join(",")];
  for (const row of rows) lines.push(columns.map((column) => csvCell(column.value(row))).join(","));
  return `${BOM}${lines.join("\r\n")}\r\n`;
}

export function downloadCsv(fileName, columns, rows) {
  const blob = new Blob([toCsv(columns, rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName.endsWith(".csv") ? fileName : `${fileName}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// Report review item د (owner 2026-12-29): `columns` are CSV columns ({ header, value }) or the
// table's own ListView columns -- those with a `value` are exported (pass `csvColumns(columns)` to drop the rest explicitly).
export function csvColumns(columns) {
  return columns.filter((column) => typeof column.value === "function").map((column) => ({ header: column.header, value: column.value }));
}
