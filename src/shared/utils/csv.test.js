import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "./csv";

describe("CSV export", () => {
  it("text a spreadsheet would run as a formula is prefixed with an apostrophe", () => {
    expect(csvCell("=HYPERLINK(\"http://x\")")).toBe("\"'=HYPERLINK(\"\"http://x\"\")\"");
    expect(csvCell("+1+2")).toBe("'+1+2");
    expect(csvCell("-2+3")).toBe("'-2+3");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvCell("\tcmd")).toBe("'\tcmd");
    expect(csvCell("\rcmd")).toBe("\"'\rcmd\"");
    expect(csvCell("Flour")).toBe("Flour");
    expect(csvCell("a=b")).toBe("a=b");
  });

  it("numbers stay plain numbers (negatives too, never prefixed); empty for null", () => {
    expect(csvCell(-10.3)).toBe("-10.3");
    expect(csvCell(1234567.891)).toBe("1234567.891");
    expect(csvCell(0)).toBe("0");
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
    expect(csvCell(Number.NaN)).toBe("");
  });

  it("quotes commas, quotes and line breaks", () => {
    expect(csvCell("Cheese, white")).toBe("\"Cheese, white\"");
    expect(csvCell("12\" pizza")).toBe("\"12\"\" pizza\"");
    expect(csvCell("two\nlines")).toBe("\"two\nlines\"");
  });

  it("starts with the UTF-8 BOM so Arabic opens correctly in Excel; CRLF lines", () => {
    const text = toCsv([{ header: "الصنف", value: (row) => row.name }, { header: "القيمة", value: (row) => row.value }], [{ name: "دقيق", value: -10.3 }]);
    expect(text.charCodeAt(0)).toBe(0xfeff);
    expect(text.slice(1)).toBe("الصنف,القيمة\r\nدقيق,-10.3\r\n");
    const bytes = new TextEncoder().encode(text);
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  });
});
