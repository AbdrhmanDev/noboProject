import { describe, expect, it } from "vitest";
import { formatClock, formatDateLine, formatGregorian, formatHijri, msToNextMinute } from "./dateLine";

// Local noon, so the calendar day is the same in every time zone the tests may run in.
const day = (year, month, date, hour = 12, minute = 0) => new Date(year, month - 1, date, hour, minute);
const NO_ARABIC_DIGITS = /^[^٠-٩۰-۹]*$/;

describe("sidebar date line", () => {
  it("Hijri follows Umm al-Qura: 7 Dec 2026 is 27 Jumada II 1448 (reference confirmed by the owner)", () => {
    expect(formatHijri(day(2026, 12, 7), "ar")).toBe("27 جمادى الآخرة");
    expect(formatHijri(day(2026, 12, 7), "ar", true)).toBe("27 جمادى الآخرة 1448 هـ");
    expect(formatHijri(day(2026, 12, 7), "en", true)).toBe("Jumada II 27, 1448 AH");
    expect(formatHijri(day(2026, 12, 7), "es", true)).toBe("27 de jumada II de 1448 AH");
    expect(formatHijri(day(2026, 12, 7), "de", true)).toBe("27. Dschumada II 1448 AH");
  });

  it("month boundaries: a 29-day month, a 30-day month, and the change of year", () => {
    // Jumada II 1448 has 29 days
    expect(formatHijri(day(2026, 12, 9), "ar", true)).toBe("29 جمادى الآخرة 1448 هـ");
    expect(formatHijri(day(2026, 12, 10), "ar", true)).toBe("1 رجب 1448 هـ");
    // Jumada I 1448 has 30 days
    expect(formatHijri(day(2026, 11, 10), "ar", true)).toBe("30 جمادى الأولى 1448 هـ");
    expect(formatHijri(day(2026, 11, 11), "ar", true)).toBe("1 جمادى الآخرة 1448 هـ");
    // 1447 -> 1448
    expect(formatHijri(day(2026, 6, 15), "ar", true)).toBe("29 ذو الحجة 1447 هـ");
    expect(formatHijri(day(2026, 6, 16), "ar", true)).toBe("1 محرم 1448 هـ");
    expect(formatHijri(day(2026, 6, 16), "en", true)).toBe("Muharram 1, 1448 AH");
  });

  it("the day changes at local midnight, not before", () => {
    expect(formatHijri(day(2026, 12, 9, 23, 59), "ar")).toBe("29 جمادى الآخرة");
    expect(formatHijri(day(2026, 12, 10, 0, 0), "ar")).toBe("1 رجب");
  });

  it("Gregorian and the clock are written in the app language with Latin digits", () => {
    const date = day(2026, 12, 7, 15, 45);
    expect(formatClock(date, "ar")).toBe("3:45 م");
    expect(formatClock(date, "en")).toBe("3:45 PM");
    expect(formatClock(day(2026, 12, 7, 0, 5), "en")).toBe("12:05 AM");
    expect(formatGregorian(date, "ar")).toBe("7 ديسمبر");
    expect(formatGregorian(date, "en")).toBe("Dec 7");
    expect(formatGregorian(date, "ar", true)).toBe("الاثنين، 7 ديسمبر 2026");
    expect(formatGregorian(date, "en", true)).toBe("Monday, December 7, 2026");
    for (const lang of ["ar", "en", "es", "de"]) {
      const line = formatDateLine(date, lang);
      for (const text of [line.short, line.gregorianFull, line.hijriFull]) expect(text).toMatch(NO_ARABIC_DIGITS);
      expect(line.short).toContain("3:45");
      expect(line.hijriFull).toContain("1448");
      expect(line.short).not.toContain("1448"); // the short line carries no year
      expect(line.short).not.toContain("2026");
    }
  });

  it("the compact line is time, short Gregorian, short Hijri", () => {
    expect(formatDateLine(day(2026, 12, 7, 15, 45), "ar").short).toBe("3:45 م · 7 ديسمبر · 27 جمادى الآخرة");
  });

  it("ticks at the start of the next minute", () => {
    expect(msToNextMinute(new Date(2026, 11, 7, 15, 45, 0, 0))).toBe(60000);
    expect(msToNextMinute(new Date(2026, 11, 7, 15, 45, 59, 900))).toBe(100);
  });
});
