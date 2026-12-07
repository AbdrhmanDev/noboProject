// The sidebar's time / date line. Always Latin digits, in the app's language; the Hijri date follows the
// Umm al-Qura calendar (the official Saudi one) through Intl, so no calendar table lives in this code.

const withDigits = (lang) => `${lang}-u-nu-latn`;
// "ar-SA" makes the month names the ones used in Saudi Arabia; the other languages only need the calendar.
const hijriLocale = (lang) => (lang === "ar" ? "ar-SA-u-ca-islamic-umalqura-nu-latn" : `${lang}-u-ca-islamic-umalqura-nu-latn`);

const format = (locale, options, date) => new Intl.DateTimeFormat(locale, options).format(date);

/** "3:45 م" / "3:45 PM" */
export function formatClock(date, lang) {
  return format(withDigits(lang), { hour: "numeric", minute: "2-digit", hour12: true }, date);
}

/** short: "7 ديسمبر" / "Dec 7"; full: "الاثنين، 7 ديسمبر 2026" / "Monday, December 7, 2026" */
export function formatGregorian(date, lang, full = false) {
  return format(withDigits(lang), full ? { weekday: "long", day: "numeric", month: "long", year: "numeric" } : { day: "numeric", month: "short" }, date);
}

/** short: "27 جمادى الآخرة" / "Jum. II 27"; full: "27 جمادى الآخرة 1448 هـ" / "Jumada II 27, 1448 AH" */
export function formatHijri(date, lang, full = false) {
  return format(hijriLocale(lang), full ? { day: "numeric", month: "long", year: "numeric" } : { day: "numeric", month: "short" }, date);
}

/** The one compact line, and the full forms for its tooltip and the collapsed-mode panel. */
export function formatDateLine(date, lang) {
  const clock = formatClock(date, lang);
  return {
    clock,
    short: [clock, formatGregorian(date, lang), formatHijri(date, lang)].join(" · "),
    gregorianFull: formatGregorian(date, lang, true),
    hijriFull: formatHijri(date, lang, true),
  };
}

/** Milliseconds until the next minute starts (the line shows no seconds, so it ticks once a minute). */
export function msToNextMinute(date) {
  return 60000 - (date.getSeconds() * 1000 + date.getMilliseconds());
}
