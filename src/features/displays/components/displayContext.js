import { createContext } from "react";

// The screen's own words. A TV is Arabic first, with an optional English line under each text (the display's second language).
export const SCREEN_TEXT = {
  ar: { ordered: (count) => `اتطلب ${count} مرة النهارده`, bestSellers: "الأكثر طلبًا النهارده", times: "مرة", empty: "لا يوجد محتوى للعرض الآن" },
  en: { ordered: (count) => `Ordered ${count} times today`, bestSellers: "Today's best sellers", times: "times", empty: "Nothing to show right now" },
};

// Loads an image behind the screen's (or the user's) credential and returns a Blob. External absolute URLs never go through it.
export const ImageLoader = createContext(null);
export const ImageLoaderProvider = ImageLoader.Provider;
