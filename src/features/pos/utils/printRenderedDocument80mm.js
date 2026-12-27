import { PRINT_FONT_FACES, PRINT_FONT_STACK, printWhenFontsReady } from "../../../shared/utils/printFonts";

// Z report fallback (owner decisions 2026-12-27): the server's RenderedDocument -- the same one the receipt printer gets -- printed from the
// browser on an 80 mm roll when the Edge Agent is offline or too old. Nothing is decided here: lines, alignment, direction and table
// columns come laid out from the server; this only turns the nodes into HTML. Text is escaped; nothing in the document can become markup.

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

const ALIGN = { start: "start", center: "center", end: "end" };

const lines = (items, direction) =>
  (items ?? []).map((line) => (direction === "ltr" ? `<bdi dir="ltr">${escapeHtml(line)}</bdi>` : escapeHtml(line))).join("<br>");

function cell(rendered) {
  return `<td class="${ALIGN[rendered.alignment] ?? "start"}">${lines(rendered.lines, rendered.direction)}</td>`;
}

function node(item) {
  switch (item.kind) {
    case "text":
      return `<div class="t ${ALIGN[item.alignment] ?? "start"} ${item.size} ${item.weight}">${lines(item.lines, item.direction)}</div>`;
    case "labeledValue":
      return `<div class="r"><span>${escapeHtml(item.label)}</span><span>${lines(item.valueLines, item.valueDirection)}</span></div>`;
    case "row":
      return `<div class="r ${item.size} ${item.weight}"><span>${lines(item.label.lines, item.label.direction)}</span><span class="v">${lines(item.value.lines, item.value.direction)}</span></div>`;
    case "table":
      return `<table><thead><tr>${item.columns
        .map((column) => `<th class="${ALIGN[column.alignment] ?? "start"}">${escapeHtml(column.label)}</th>`)
        .join("")}</tr></thead><tbody>${item.rows.map((row) => `<tr>${row.cells.map(cell).join("")}</tr>`).join("")}</tbody></table>`;
    case "divider":
      return `<hr class="${item.style === "dashed" ? "dashed" : "solid"}">`;
    case "spacer":
      return `<div style="height:${Math.max(1, Number(item.height) || 1) * 8}px"></div>`;
    default:
      return "";
  }
}

export function renderedDocumentHtml(document, title) {
  return `<!doctype html><html dir="${document.direction === "ltr" ? "ltr" : "rtl"}" lang="${escapeHtml(document.language)}"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>
${PRINT_FONT_FACES}
  @page{margin:4mm}
  *{box-sizing:border-box}
  body{margin:0 auto;max-width:76mm;font-family:${PRINT_FONT_STACK};font-size:12.5px;color:#000}
  .t{padding:1px 0} .start{text-align:start} .center{text-align:center} .end{text-align:end}
  .small{font-size:11px} .large{font-size:16px} .bold{font-weight:700}
  .r{display:flex;justify-content:space-between;gap:10px;padding:2px 0}
  .r .v{white-space:nowrap;text-align:end}
  bdi{white-space:nowrap}
  hr{border:0;margin:6px 0} hr.dashed{border-top:1px dashed #000} hr.solid{border-top:1.5px solid #000}
  table{width:100%;border-collapse:collapse;font-size:11.5px}
  th{font-weight:700;border-bottom:1px solid #000;padding:2px 0}
  td{padding:2px 0;vertical-align:top} td.end,th.end{white-space:nowrap}
</style></head><body>
${(document.nodes ?? []).map(node).join("\n")}
</body></html>`;
}

export function printRenderedDocument80mm(document, title) {
  const frame = window.document.createElement("iframe");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0;visibility:hidden";
  window.document.body.appendChild(frame);
  frame.onload = () => {
    printWhenFontsReady(frame);
  };
  frame.srcdoc = renderedDocumentHtml(document, title);
}
