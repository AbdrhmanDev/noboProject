// Turns an account's display name into the first name to greet people by. Accounts are often named
// like an email or a login ("abdulrahman.anwar.glal"), so only the first part is used. On Arabic
// screens a Latin name is shown in Arabic: common Arabic names from the list below (exact spelling),
// anything else written out by sound, which is close but not always how the person spells it.

const ARABIC_NAMES = {
  ahmed: "أحمد", ahmad: "أحمد",
  mohamed: "محمد", mohammed: "محمد", muhammad: "محمد", mohammad: "محمد", mohamad: "محمد", mohmed: "محمد",
  mahmoud: "محمود", mahmod: "محمود", mahmud: "محمود",
  mostafa: "مصطفى", mustafa: "مصطفى", moustafa: "مصطفى",
  abdulrahman: "عبدالرحمن", abdelrahman: "عبدالرحمن", abdalrahman: "عبدالرحمن", abdurrahman: "عبدالرحمن", abdelrahmen: "عبدالرحمن",
  abdullah: "عبدالله", abdallah: "عبدالله", abdulla: "عبدالله",
  abdelaziz: "عبدالعزيز", abdulaziz: "عبدالعزيز",
  abdelrahim: "عبدالرحيم", abdulrahim: "عبدالرحيم",
  omar: "عمر", umar: "عمر", amr: "عمرو", amro: "عمرو", amru: "عمرو",
  ali: "علي", hassan: "حسن", hasan: "حسن", hussein: "حسين", hussain: "حسين", hosein: "حسين", husein: "حسين",
  khaled: "خالد", khalid: "خالد", youssef: "يوسف", yousef: "يوسف", yusuf: "يوسف", yousif: "يوسف",
  ibrahim: "إبراهيم", ebrahim: "إبراهيم", ismail: "إسماعيل", esmail: "إسماعيل",
  karim: "كريم", kareem: "كريم", tarek: "طارق", tariq: "طارق", tarik: "طارق",
  hesham: "هشام", hisham: "هشام", sherif: "شريف", sharif: "شريف", walid: "وليد", waleed: "وليد",
  yasser: "ياسر", yasir: "ياسر", sami: "سامي", samy: "سامي", osama: "أسامة", usama: "أسامة",
  ayman: "أيمن", adel: "عادل", adil: "عادل", anwar: "أنور", galal: "جلال", glal: "جلال", jalal: "جلال",
  saeed: "سعيد", said: "سعيد", saad: "سعد", fahad: "فهد", fahd: "فهد", faisal: "فيصل", faysal: "فيصل",
  sultan: "سلطان", nasser: "ناصر", naser: "ناصر", majed: "ماجد", majid: "ماجد", salem: "سالم", salim: "سالم",
  saleh: "صالح", salih: "صالح", hamza: "حمزة", hamzah: "حمزة", ziad: "زياد", zyad: "زياد", mazen: "مازن",
  rami: "رامي", ramy: "رامي", wael: "وائل", emad: "عماد", imad: "عماد", ehab: "إيهاب", ihab: "إيهاب",
  islam: "إسلام", belal: "بلال", bilal: "بلال", mohanad: "مهند", muhannad: "مهند", mahmood: "محمود",
  hazem: "حازم", hatem: "حاتم", hany: "هاني", hani: "هاني", magdy: "مجدي", magdi: "مجدي", medhat: "مدحت",
  ashraf: "أشرف", ayoub: "أيوب", eslam: "إسلام", gamal: "جمال", jamal: "جمال", kamal: "كمال", nabil: "نبيل",
  reda: "رضا", ridha: "رضا", sayed: "سيد", sayyed: "سيد", taha: "طه", yahia: "يحيى", yahya: "يحيى", zakaria: "زكريا",
  nour: "نور", noor: "نور", sara: "سارة", sarah: "سارة", mariam: "مريم", maryam: "مريم", mariem: "مريم",
  fatma: "فاطمة", fatima: "فاطمة", fatimah: "فاطمة", aisha: "عائشة", aya: "آية", mona: "منى", muna: "منى",
  nada: "ندى", heba: "هبة", hiba: "هبة", reem: "ريم", rim: "ريم", layla: "ليلى", laila: "ليلى", leila: "ليلى",
  salma: "سلمى", yasmin: "ياسمين", yasmine: "ياسمين", noura: "نورة", nora: "نورا", huda: "هدى", hoda: "هدى",
  amira: "أميرة", dina: "دينا", rana: "رنا", lina: "لينا", esraa: "إسراء", israa: "إسراء", asmaa: "أسماء",
  asma: "أسماء", eman: "إيمان", iman: "إيمان", shaimaa: "شيماء", shaima: "شيماء", doaa: "دعاء", duaa: "دعاء",
  mai: "مي", may: "مي", rania: "رانيا", nesma: "نسمة", nermin: "نرمين", habiba: "حبيبة", malak: "ملك",
  rawan: "روان", jana: "جنى", farah: "فرح", ghada: "غادة", samar: "سمر", hala: "هالة", basma: "بسمة",
  ziyad: "زياد", omnia: "أمنية", omneya: "أمنية", menna: "منة", mennah: "منة", alaa: "علاء", abdo: "عبده",
  john: "جون", george: "جورج", peter: "بيتر", mark: "مارك", michael: "مايكل", mina: "مينا", bishoy: "بيشوي",
  marina: "مارينا", mary: "ماري", david: "ديفيد", adam: "آدم", hamada: "حمادة", hamed: "حامد", hamid: "حامد",
  shady: "شادي", shadi: "شادي", tamer: "تامر", ossama: "أسامة", haitham: "هيثم", haytham: "هيثم",
  hossam: "حسام", husam: "حسام", essam: "عصام", issam: "عصام", ramadan: "رمضان", ragab: "رجب", sabry: "صبري",
  fathy: "فتحي", fathi: "فتحي", samir: "سمير", sameh: "سامح", tamim: "تميم", nader: "نادر", nadia: "نادية",
  abdelhamid: "عبدالحميد", abdelkader: "عبدالقادر", abdelmoneim: "عبدالمنعم", abdelfattah: "عبدالفتاح",
  mostafaa: "مصطفى", moaz: "معاذ", muaz: "معاذ", anas: "أنس", yassin: "ياسين", yassine: "ياسين", seif: "سيف",
  saif: "سيف", marwan: "مروان", hady: "هادي", hadi: "هادي", fady: "فادي", fadi: "فادي", raafat: "رأفت",
  nermeen: "نرمين", shereen: "شيرين", sherine: "شيرين", ingy: "إنجي", engy: "إنجي", aliaa: "علياء", walaa: "ولاء",
  walter: "والتر", kevin: "كيفن", tony: "توني", andrew: "أندرو", sandy: "ساندي",
};

// Sound-based fallback: letter pairs first, then single letters. Short vowels inside a word are
// dropped, as in written Arabic; a leading vowel becomes alef, and an "h" that only lengthens a
// vowel ("john") is silent.
const PAIRS = { sh: "ش", kh: "خ", th: "ث", gh: "غ", dh: "ذ", ch: "تش", ph: "ف", ou: "و", oo: "و", ee: "ي", aa: "ا", ei: "ي", ai: "اي", iy: "ي", ia: "يا" };
const VOWELS = "aeiou";
const LEADING = { a: "أ", e: "إ", i: "إ", o: "أ", u: "أ" };
const LETTERS = {
  b: "ب", c: "ك", d: "د", f: "ف", g: "ج", h: "ه", j: "ج", k: "ك", l: "ل", m: "م", n: "ن", p: "ب", q: "ق",
  r: "ر", s: "س", t: "ت", v: "ف", w: "و", x: "كس", z: "ز", i: "ي", o: "و", u: "و", y: "ي",
};

function soundOut(word) {
  let out = "";
  for (let i = 0; i < word.length; ) {
    const ch = word[i];
    if (i === 0 && LEADING[ch]) { out += LEADING[ch]; i++; continue; }
    const pair = word.slice(i, i + 2);
    if (PAIRS[pair]) { out += PAIRS[pair]; i += 2; continue; }
    if (ch === word[i - 1]) { i++; continue; } // doubled letter -> one
    const silentH = ch === "h" && VOWELS.includes(word[i - 1] ?? "") && !VOWELS.includes(word[i + 1] ?? "a");
    if (silentH) { i++; continue; }
    if (ch === "a" || ch === "e") {
      if (i === word.length - 1) out += "ا";
    } else {
      out += LETTERS[ch] ?? "";
    }
    i++;
  }
  return out;
}

const capitalize = (word) => word.charAt(0).toUpperCase() + word.slice(1);

function convertWord(part, lang) {
  if (/[؀-ۿ]/.test(part)) return part; // already Arabic
  const word = part.toLowerCase().replace(/[^a-z]/g, "");
  if (!word) return part;
  if (lang !== "ar") return capitalize(word);
  return ARABIC_NAMES[word] ?? (soundOut(word) || capitalize(word));
}

const nameParts = (displayName) => String(displayName || "").split("@")[0].trim().split(/[\s._-]+/).filter(Boolean);

export function greetingFirstName(displayName, lang) {
  const [first] = nameParts(displayName);
  return first ? convertWord(first, lang) : "";
}

// Every part of the name, e.g. "abdulrahman.anwar.glal" -> "عبدالرحمن أنور جلال" (Arabic screens)
// or "Abdulrahman Anwar Glal" (others).
export function displayFullName(displayName, lang) {
  return nameParts(displayName).map((part) => convertWord(part, lang)).join(" ");
}
