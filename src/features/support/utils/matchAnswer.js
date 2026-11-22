import { ASSISTANT_ANSWERS } from "../data/assistantAnswers";

// Arabic is written many ways ("إزاي" / "ازاى", "طابعة" / "طابعه"), so both the question and the
// keywords are reduced to one spelling before comparing.
export function normalizeArabic(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[ً-ْـ]/g, "") // diacritics, tatweel
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Best answer for a free-text question, or null when nothing fits well enough. Scores how many of
// an answer's keywords appear; a keyword counts when a word of the question starts with it, so
// "الطابعه" and "بتطبع" both find the printer answer.
export function matchAnswer(question) {
  const words = normalizeArabic(question).split(" ").filter(Boolean);
  if (!words.length) return null;
  const strip = (word) => word.replace(/^(ال|وال|بال|لل|و|ب)(?=..)/, "");
  const forms = new Set(words.flatMap((word) => [word, strip(word)]));

  let best = null;
  for (const answer of ASSISTANT_ANSWERS) {
    let score = 0;
    for (const keyword of answer.keywords) {
      const key = normalizeArabic(keyword);
      if (key.includes(" ") ? normalizeArabic(question).includes(key) : [...forms].some((form) => form.startsWith(key))) score++;
    }
    if (score > (best?.score ?? 0)) best = { answer, score };
  }
  return best && best.score >= 1 ? best.answer : null;
}
