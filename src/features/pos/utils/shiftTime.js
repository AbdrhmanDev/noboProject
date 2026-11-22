// How long a shift has been open ("3 hours") and the time it opened ("9:15 AM"), in the UI
// language via Intl. Used by the terminal picker and the close-shift dialog.
export function shiftOpenDuration(openedAtUtc, lang) {
  const minutes = Math.max(1, Math.round((Date.now() - new Date(openedAtUtc).getTime()) / 60000));
  const [value, unit] =
    minutes < 60 ? [minutes, "minute"] : minutes < 2880 ? [Math.floor(minutes / 60), "hour"] : [Math.floor(minutes / 1440), "day"];
  return new Intl.NumberFormat(lang, { style: "unit", unit, unitDisplay: "long" }).format(value);
}

export function shiftOpenedAt(openedAtUtc, lang) {
  return new Intl.DateTimeFormat(lang, { hour: "numeric", minute: "2-digit" }).format(new Date(openedAtUtc));
}
