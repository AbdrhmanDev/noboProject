// Mockup data: invented names, shaped like PlatformCompanyListItem / RegistrationSummary.
const COMPANIES = [
  { name:"مطعم بيت الشام", sector:"مطاعم", branches:3, users:14, active:12, apps:["POS","INVENTORY","RESTAURANT"], orders:3240, sales:412000, last:0 },
  { name:"كافيه زاوية", sector:"كافيهات", branches:1, users:5, active:4, apps:["POS"], orders:1180, sales:62300, last:0 },
  { name:"ماركت الندى", sector:"سوبرماركت", branches:2, users:9, active:3, apps:["POS","INVENTORY"], orders:870, sales:198400, last:1 },
  { name:"مخبز السنبلة", sector:"مخابز", branches:1, users:4, active:1, apps:["POS"], orders:96, sales:7150, last:9 },
  { name:"ملابس لمسة", sector:"ملابس", branches:2, users:6, active:5, apps:["POS","INVENTORY","PROCUREMENT"], orders:640, sales:151200, last:0 },
  { name:"مطعم الفحم", sector:"مطاعم", branches:1, users:7, active:6, apps:["POS","RESTAURANT"], orders:2210, sales:238900, last:0 },
  { name:"صيدلية الشفاء", sector:"صيدليات", branches:4, users:18, active:15, apps:["POS","INVENTORY","PROCUREMENT"], orders:5120, sales:690000, last:0 },
  { name:"كافيه لحظة", sector:"كافيهات", branches:1, users:3, active:2, apps:["POS","RESTAURANT"], orders:140, sales:6900, last:4 },
  { name:"ماركت البركة", sector:"سوبرماركت", branches:1, users:5, active:0, apps:["POS"], orders:0, sales:0, last:21 },
  { name:"مطعم ورق عنب", sector:"مطاعم", branches:2, users:8, active:7, apps:["POS","INVENTORY"], orders:1490, sales:176000, last:0 },
  { name:"هدايا الورد", sector:"تجزئة", branches:1, users:2, active:2, apps:["POS"], orders:210, sales:18700, last:2 },
  { name:"مطعم السفرة", sector:"مطاعم", branches:1, users:4, active:0, apps:["POS","RESTAURANT"], orders:0, sales:0, last:38, suspended:true },
  { name:"بن الصباح", sector:"كافيهات", branches:2, users:6, active:5, apps:["POS","INVENTORY","RESTAURANT","PROCUREMENT"], orders:1720, sales:99300, last:0 },
];
const STATES = {
  healthy:{ label:"سليم", icon:"✓" }, declining:{ label:"بيقلّ", icon:"↓" },
  risk:{ label:"في خطر", icon:"!" }, suspended:{ label:"موقوف", icon:"–" },
};
const STATE_ORDER = ["risk","declining","healthy","suspended"];
function health(c) {
  if (c.suspended) return "suspended";
  if (c.last >= 7) return "risk";
  if (c.last >= 3 || c.active / c.users < 0.5) return "declining";
  return "healthy";
}
const days = (d) => (d === 1 ? "يوم" : d === 2 ? "يومين" : d <= 10 ? `${d} أيام` : `${d} يوم`);
function reason(c) {
  if (c.suspended) return "الحساب موقوف";
  if (c.last >= 7) return `مفيش نشاط من ${days(c.last)}`;
  if (c.last >= 3) return `آخر نشاط من ${days(c.last)}`;
  if (c.active / c.users < 0.5) return `${c.active} نشطين بس من ${c.users} مستخدمين`;
  return "شغال بانتظام";
}
const FOOD = ["مطاعم","كافيهات"];
function upsell(c) {
  if (c.suspended || health(c) === "risk") return [];
  const out = [];
  if (FOOD.includes(c.sector) && !c.apps.includes("RESTAURANT")) out.push({ app:"RESTAURANT", why:"نشاطه مطعم أو كافيه ومش مفعّل تطبيق المطاعم" });
  if (c.apps.includes("POS") && !c.apps.includes("INVENTORY")) out.push({ app:"INVENTORY", why:"بيبيع من الـ POS من غير ما يتابع مخزونه" });
  if (c.apps.includes("INVENTORY") && !c.apps.includes("PROCUREMENT")) out.push({ app:"PROCUREMENT", why:"عنده مخزون ومش بيسجل المشتريات" });
  if (c.branches === 1 && c.sales >= 150000) out.push({ app:"فرع جديد", why:"فرع واحد ومبيعاته عالية" });
  return out;
}
const num = (n) => n.toLocaleString("en-US");
const stBadge = (s) => `<span class="st ${s}"><i>${STATES[s].icon}</i>${STATES[s].label}</span>`;
function lastText(d) { return d === 0 ? "النهارده" : d === 1 ? "إمبارح" : `من ${days(d)}`; }
const pill = (kind, icon, label) => `<span class="st ${kind}"><i>${icon}</i>${label}</span>`;

// Sample pricing per branch per month, by number of enabled apps.
function plan(c) {
  const n = c.apps.length;
  return n <= 1 ? { name:"أساسي", price:199 } : n === 2 ? { name:"متقدم", price:349 } : { name:"شامل", price:499 };
}
const monthly = (c) => c.branches * plan(c).price;
const SUBS = {
  "مطعم بيت الشام":{ cycle:"سنوي", renew:120, pay:"paid" }, "كافيه زاوية":{ cycle:"شهري", renew:6, pay:"paid" },
  "ماركت الندى":{ cycle:"سنوي", renew:18, pay:"paid" }, "مخبز السنبلة":{ cycle:"شهري", renew:3, pay:"due" },
  "ملابس لمسة":{ cycle:"سنوي", renew:210, pay:"paid" }, "مطعم الفحم":{ cycle:"شهري", renew:12, pay:"paid" },
  "صيدلية الشفاء":{ cycle:"سنوي", renew:64, pay:"paid" }, "كافيه لحظة":{ cycle:"شهري", renew:9, pay:"paid" },
  "ماركت البركة":{ cycle:"سنوي", renew:25, pay:"paid" }, "مطعم ورق عنب":{ cycle:"شهري", renew:21, pay:"paid" },
  "هدايا الورد":{ cycle:"شهري", renew:27, pay:"paid" }, "مطعم السفرة":{ cycle:"شهري", renew:-32, pay:"overdue" },
  "بن الصباح":{ cycle:"سنوي", renew:300, pay:"paid" },
};
const PAY = {
  paid:pill("healthy","✓","مدفوع"), due:pill("declining","!","مستحق"), overdue:pill("risk","!","متأخر"),
};
const renewAtRisk = (c) => SUBS[c.name].renew >= 0 && SUBS[c.name].renew <= 30 && ["risk","declining"].includes(health(c));

const TICKETS = [
  { id:"T-2214", company:"مطعم الفحم", subject:"الطابعة بتاعت المطبخ مش بتطبع الطلبات", cat:"أجهزة", pr:"urgent", state:"مفتوحة", who:"نور", age:"من ساعتين", overdue:true },
  { id:"T-2213", company:"ماركت الندى", subject:"فرق في جرد المخزون بعد آخر استلام", cat:"مخزون", pr:"high", state:"بنشتغل عليها", who:"عمر", age:"من 5 ساعات", overdue:false },
  { id:"T-2211", company:"كافيه زاوية", subject:"عايز يضيف ضريبة جديدة على الفاتورة", cat:"فواتير", pr:"normal", state:"مفتوحة", who:"", age:"من يوم", overdue:true },
  { id:"T-2209", company:"مخبز السنبلة", subject:"الموظفين مش عارفين يدخلوا على الـ POS", cat:"حسابات", pr:"high", state:"مستني العميل", who:"نور", age:"من يومين", overdue:false },
  { id:"T-2206", company:"صيدلية الشفاء", subject:"طلب تدريب لفرع جديد", cat:"تدريب", pr:"normal", state:"بنشتغل عليها", who:"عمر", age:"من 3 أيام", overdue:false },
  { id:"T-2201", company:"بن الصباح", subject:"استفسار عن تقرير المبيعات اليومي", cat:"تقارير", pr:"normal", state:"اتحلت", who:"نور", age:"من 4 أيام", overdue:false },
];
const PRIORITY = {
  urgent:pill("risk","!","عاجل"), high:pill("declining","↑","عالي"), normal:pill("suspended","–","عادي"),
};

// The customer journey, in order. Third field: the screen needs new backend storage.
const CRM_NAV = [
  ["05-leads.html","العملاء المحتملين",true], ["06-deals.html","الصفقات",true], ["02-pipeline.html","مسار التسجيل",false],
  ["07-onboarding.html","التشغيل",true], ["01-health.html","صحة العملاء",false], ["08-subscriptions.html","الاشتراكات",true],
  ["03-upsell.html","فرص إضافية",false], ["09-support.html","الدعم",true],
];
function shell(active, title) {
  const links = CRM_NAV.map(([id, label, backend], i) => `<a class="nav ${id === active ? "on" : ""}" href="${id}">${i + 1}. ${label}${backend ? '<span class="new">باك</span>' : ""}</a>`).join("");
  document.body.insertAdjacentHTML("afterbegin", `<nav class="side"><div class="logo">NOBO</div>
    <div class="group">الإدارة</div>
    <span class="nav">نظرة عامة</span><span class="nav">الشركات</span><span class="nav">الفريق</span>
    <div class="group">CRM</div>${links}</nav>`);
  const needsBackend = CRM_NAV.some(([id, , backend]) => id === active && backend);
  document.getElementById("head").innerHTML = `<h1>${title}</h1><span class="sample">بيانات تجريبية${needsBackend ? " · محتاجة باك" : ""}</span>`;
}
