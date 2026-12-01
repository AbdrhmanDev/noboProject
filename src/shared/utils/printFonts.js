// Harmattan for printed documents built as standalone HTML (hidden-iframe printing). Those pages
// don't see the app's stylesheet, so they get their own @font-face; the bundled font URLs resolve
// against the app's origin. Same Arabic-only range as styles/fonts.css.
import harmattan400 from "@fontsource/harmattan/files/harmattan-arabic-400-normal.woff2?url";
import harmattan700 from "@fontsource/harmattan/files/harmattan-arabic-700-normal.woff2?url";

const ARABIC_RANGE =
  "U+0600-06FF, U+0750-077F, U+0870-088E, U+0890-0891, U+0897-08E1, U+08E3-08FF, U+200C-200E, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC";

const face = (url, weight) =>
  `@font-face{font-family:"Harmattan";font-weight:${weight};font-display:block;src:url("${new URL(url, window.location.href).href}") format("woff2");unicode-range:${ARABIC_RANGE}}`;

export const PRINT_FONT_FACES = `${face(harmattan400, "100 550")}${face(harmattan700, "551 1000")}`;
export const PRINT_FONT_STACK = `"Harmattan", Tahoma, Arial, sans-serif`;

// Print the (hidden) iframe once the fonts are in, so the first print isn't in the fallback
// font, then remove the iframe.
export function printWhenFontsReady(frame) {
  const doc = frame.contentDocument;
  const fonts = doc?.fonts;
  const go = () => {
    frame.contentWindow.focus();
    frame.contentWindow.print();
    window.setTimeout(() => frame.remove(), 1000);
  };
  if (!fonts) return go();
  // load() for both weights, then print; give up waiting after 1.5s.
  const loads = ["400", "700"].map((weight) => fonts.load(`${weight} 16px Harmattan`, "ا"));
  Promise.race([Promise.all(loads), new Promise((resolve) => setTimeout(resolve, 1500))]).finally(go);
  return undefined;
}
