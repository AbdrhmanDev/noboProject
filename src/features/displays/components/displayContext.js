import { createContext } from "react";

// The screen's own words. A TV is Arabic first, with an optional English line under each text (the display's second language).
export const SCREEN_TEXT = {
  ar: {
    ordered: (count) => `اتطلب ${count} مرة النهارده`,
    orderedLabel: "اتطلب النهارده",
    bestSellers: "الأكثر طلبًا اليوم",
    times: "مرة",
    offer: "عرض",
    combo: "كومبو",
    insteadOf: "بدلًا من",
    save: "وفّر",
    empty: "لا يوجد محتوى للعرض الآن",
  },
  en: {
    ordered: (count) => `Ordered ${count} times today`,
    orderedLabel: "Ordered today",
    bestSellers: "Today's best sellers",
    times: "times",
    offer: "Offer",
    combo: "Combo",
    insteadOf: "Instead of",
    save: "Save",
    empty: "Nothing to show right now",
  },
};

// Loads an image behind the screen's (or the user's) credential and returns a Blob. External absolute URLs never go through it.
export const ImageLoader = createContext(null);
export const ImageLoaderProvider = ImageLoader.Provider;

/** True when the viewer asked for less motion (and in environments without matchMedia, e.g. tests). */
export function prefersReducedMotion() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** One of NOBO's accent colours for a product without a photo, always the same for the same name. */
export function fallbackTone(name) {
  const tones = ["blue", "pink", "green", "yellow"];
  let hash = 0;
  for (const character of name ?? "") hash = (hash * 31 + character.codePointAt(0)) >>> 0;
  return tones[hash % tones.length];
}
