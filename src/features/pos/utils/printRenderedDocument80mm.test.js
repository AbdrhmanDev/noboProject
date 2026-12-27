import { describe, expect, it } from "vitest";
import { renderedDocumentHtml } from "./printRenderedDocument80mm";

const document = {
  direction: "rtl",
  language: "ar",
  nodes: [
    { kind: "text", alignment: "center", size: "large", weight: "bold", lines: ["تقرير Z رقم 000007"], direction: "rtl" },
    { kind: "row", size: "normal", weight: "bold", label: { lines: ["صافي المبيعات"], direction: "rtl" }, value: { lines: ["115.00"], direction: "ltr" } },
    {
      kind: "table",
      columns: [{ label: "الطريقة", alignment: "start" }, { label: "الصافي", alignment: "end" }],
      rows: [{ cells: [{ lines: ["كاش"], alignment: "start", direction: "rtl" }, { lines: ["100.00"], alignment: "end", direction: "ltr" }] }],
    },
    { kind: "divider", style: "dashed" },
    { kind: "text", alignment: "start", size: "normal", weight: "normal", lines: ["<script>alert(1)</script>"], direction: "rtl" },
  ],
};

describe("browser 80 mm print of the server's document", () => {
  it("lays out every node at 80 mm and right-to-left", () => {
    const html = renderedDocumentHtml(document, "Z 000007");
    expect(html).toContain('<html dir="rtl" lang="ar">');
    expect(html).toContain("max-width:76mm");
    expect(html).toContain("تقرير Z رقم 000007");
    expect(html).toContain('<span class="v"><bdi dir="ltr">115.00</bdi></span>');
    expect(html).toContain('<th class="end">الصافي</th>');
    expect(html).toContain('<td class="end"><bdi dir="ltr">100.00</bdi></td>');
    expect(html).toContain('<hr class="dashed">');
  });

  it("escapes text so nothing in the document becomes markup", () => {
    const html = renderedDocumentHtml(document, "<b>t</b>");
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("<title>&lt;b&gt;t&lt;/b&gt;</title>");
  });
});
