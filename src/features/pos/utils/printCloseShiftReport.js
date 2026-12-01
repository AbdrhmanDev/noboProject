import { PRINT_FONT_FACES, PRINT_FONT_STACK, printWhenFontsReady } from "../../../shared/utils/printFonts";
// Close-shift report, printed from the browser (same hidden-iframe approach as the Z report).
// Laid out for an 80mm receipt roll; on A4 it simply prints narrow. Every number comes from the
// open shift the server returned plus what the cashier typed in the close dialog.

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

function printHtml(html) {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;width:0;height:0;border:0;visibility:hidden";
  document.body.appendChild(frame);
  frame.onload = () => {
    printWhenFontsReady(frame);
  };
  frame.srcdoc = html;
}

/**
 * @param {object} report
 * @param {string} report.dir        "rtl" | "ltr"
 * @param {string} report.title
 * @param {string} [report.heading]  branch name, shown above the title
 * @param {[string, string | ((now: Date) => string)][]} report.meta  label/value pairs; a function value gets the print time
 * @param {string} report.ledgerTitle
 * @param {[string, string][]} report.ledger      drawer lines, label already carries its +/− sign
 * @param {[string, string]} report.expected
 * @param {[string, string]} report.counted
 * @param {[string, string]} report.result         e.g. ["ناقص", "6.00 SAR"]
 * @param {{title: string, head: string[], rows: string[][]}} [report.methods]
 * @param {[string, string]} [report.note]          title / text
 * @param {[string, string]} report.signatures
 */
export function printCloseShiftReport(report) {
  const now = new Date();
  const meta = report.meta.map(([label, value]) => [label, typeof value === "function" ? value(now) : value]);
  const row = ([label, value], cls = "") =>
    `<div class="r ${cls}"><span>${escapeHtml(label)}</span><bdi>${escapeHtml(value)}</bdi></div>`;
  const methods = report.methods?.rows.length
    ? `<hr><div class="sec">${escapeHtml(report.methods.title)}</div><table><tr>${report.methods.head
        .map((cell, index) => `<th${index ? ' class="n"' : ""}>${escapeHtml(cell)}</th>`)
        .join("")}</tr>${report.methods.rows
        .map((cells) => `<tr>${cells.map((cell, index) => `<td${index ? ' class="n"' : ""}>${escapeHtml(cell)}</td>`).join("")}</tr>`)
        .join("")}</table>`
    : "";
  const note = report.note?.[1]
    ? `<hr><div class="sec">${escapeHtml(report.note[0])}</div><div class="note">${escapeHtml(report.note[1])}</div>`
    : "";

  printHtml(`<!doctype html><html dir="${report.dir}"><head><meta charset="utf-8"><title>${escapeHtml(report.title)}</title>
<style>
${PRINT_FONT_FACES}
  @page{margin:4mm}
  *{box-sizing:border-box}
  body{margin:0 auto;max-width:76mm;font-family:${PRINT_FONT_STACK};font-size:12.5px;color:#000}
  .c{text-align:center} .head{font-size:15px;font-weight:700}
  .tt{font-size:14px;font-weight:700;margin:6px 0 8px;border:1.5px solid #000;padding:3px;text-align:center}
  .r{display:flex;justify-content:space-between;gap:10px;padding:2px 0}
  bdi{white-space:nowrap}
  hr{border:0;border-top:1px dashed #000;margin:8px 0}
  .sec{font-weight:700;margin-bottom:3px}
  .b{font-weight:700;border-top:1px solid #000;margin-top:3px;padding-top:4px}
  .big{font-size:14px;font-weight:700}
  table{width:100%;border-collapse:collapse;font-size:11.5px}
  th{font-weight:700;text-align:start;border-bottom:1px solid #000;padding:2px 0}
  td{padding:2px 0} .n{text-align:end;white-space:nowrap}
  .note{white-space:pre-wrap;word-break:break-word}
  .sign{display:flex;gap:14px;margin-top:26px;font-size:11px}
  .sign div{flex:1;border-top:1px solid #000;padding-top:3px;text-align:center}
</style></head><body>
${report.heading ? `<div class="c head">${escapeHtml(report.heading)}</div>` : ""}
<div class="tt">${escapeHtml(report.title)}</div>
${meta.map((pair) => row(pair)).join("")}
<hr>
<div class="sec">${escapeHtml(report.ledgerTitle)}</div>
${report.ledger.map((pair) => row(pair)).join("")}
${row(report.expected, "b")}
${row(report.counted)}
${row(report.result, "big")}
${methods}
${note}
<div class="sign">${report.signatures.map((label) => `<div>${escapeHtml(label)}</div>`).join("")}</div>
</body></html>`);
}
