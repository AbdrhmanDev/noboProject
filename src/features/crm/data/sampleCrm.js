// Sample rows for the CRM pages that have no backend yet (leads, deals, onboarding, subscriptions,
// support). Every page using this file passes `sample` to CrmPage, which shows the notice. Replace
// these exports with API hooks as each endpoint ships; the pages only read the shapes below.

// due: days until the next step (negative = overdue, null = none).
export const SAMPLE_LEADS = [
  { id: "l1", shop: "كافيه نسمة", contact: "عبدالله", phone: "050 000 0000", sector: "كافيهات", branches: 1, source: "موقع", owner: "خالد", state: "new", next: "أول مكالمة", due: -2 },
  { id: "l2", shop: "مطعم الزيتونة", contact: "منى", phone: "050 000 0000", sector: "مطاعم", branches: 4, source: "إحالة", owner: "سارة", state: "qualified", next: "تحديد موعد عرض تجريبي", due: 0 },
  { id: "l3", shop: "ماركت الوفاء", contact: "فهد", phone: "050 000 0000", sector: "سوبرماركت", branches: 2, source: "معرض", owner: "خالد", state: "contacted", next: "إرسال نبذة عن النظام", due: 0 },
  { id: "l4", shop: "مخبز الفرن", contact: "ياسر", phone: "050 000 0000", sector: "مخابز", branches: 1, source: "إعلان", owner: "", state: "new", next: "تعيين مسؤول", due: -1 },
  { id: "l5", shop: "بوتيك ليان", contact: "ليان", phone: "050 000 0000", sector: "ملابس", branches: 3, source: "اتصال", owner: "سارة", state: "qualified", next: "تحديد موعد عرض تجريبي", due: 2 },
  { id: "l6", shop: "صيدلية النور", contact: "هشام", phone: "050 000 0000", sector: "صيدليات", branches: 6, source: "إحالة", owner: "خالد", state: "contacted", next: "مكالمة متابعة", due: 3 },
  { id: "l7", shop: "كافيه المدى", contact: "رنا", phone: "050 000 0000", sector: "كافيهات", branches: 1, source: "موقع", owner: "سارة", state: "lost", next: "", due: null },
  { id: "l8", shop: "مكتبة الجيل", contact: "طارق", phone: "050 000 0000", sector: "تجزئة", branches: 1, source: "موقع", owner: "خالد", state: "new", next: "أول مكالمة", due: 1 },
];

export const SAMPLE_DEAL_STAGES = ["call", "demo", "quote", "negotiation", "won", "lost"];
export const SAMPLE_OPEN_DEAL_STAGES = ["call", "demo", "quote", "negotiation"];

// value: expected amount per month. late: days past the next step.
export const SAMPLE_DEALS = {
  call: [
    { id: "d1", shop: "مطعم الحارة", detail: "مطاعم · 4 فروع", value: 1996, owner: "سارة", next: "مكالمة الأحد", late: 0 },
    { id: "d2", shop: "صيدلية الأمل", detail: "صيدليات · 6 فروع", value: 2994, owner: "خالد", next: "مكالمة متابعة", late: 3 },
  ],
  demo: [
    { id: "d3", shop: "بوتيك سدن", detail: "ملابس · 3 فروع", value: 1047, owner: "سارة", next: "عرض تجريبي الثلاثاء", late: 0 },
    { id: "d4", shop: "ماركت الفرات", detail: "سوبرماركت · فرعان", value: 698, owner: "خالد", next: "عرض تجريبي الأربعاء", late: 0 },
  ],
  quote: [{ id: "d5", shop: "كافيه الفنار", detail: "كافيهات · فرع واحد", value: 349, owner: "خالد", next: "بانتظار الرد على العرض", late: 6 }],
  negotiation: [
    { id: "d6", shop: "مطعم التنور", detail: "مطاعم · فرعان", value: 998, owner: "خالد", next: "مراجعة السعر", late: 0 },
    { id: "d7", shop: "محمصة هيل", detail: "كافيهات · فرعان", value: 698, owner: "سارة", next: "إرسال العقد", late: 0 },
  ],
  won: [
    { id: "d8", shop: "مطعم الرواق", detail: "مطاعم · فرعان", value: 698, owner: "خالد", next: "انتقل إلى التسجيل", late: 0 },
    { id: "d9", shop: "ماركت الريف", detail: "سوبرماركت · فرعان", value: 998, owner: "سارة", next: "انتقل إلى التسجيل", late: 0 },
    { id: "d10", shop: "مكتبة المعرفة", detail: "تجزئة · فرع واحد", value: 199, owner: "خالد", next: "انتقل إلى التسجيل", late: 0 },
  ],
  lost: [
    { id: "d11", shop: "كافيه رحيق", detail: "كافيهات · فرع واحد", value: 349, owner: "سارة", next: "السبب: السعر", late: 0 },
    { id: "d12", shop: "ماركت النجمة", detail: "سوبرماركت · 3 فروع", value: 1497, owner: "خالد", next: "السبب: اختار منافسًا", late: 0 },
  ],
};

export const SAMPLE_ONBOARDING_STEPS = ["account", "devices", "products", "training", "firstSale"];
export const SAMPLE_ONBOARDING_LATE_AFTER_DAYS = 10;

// steps: one flag per SAMPLE_ONBOARDING_STEPS entry, in order.
export const SAMPLE_ONBOARDING = [
  { id: "o1", shop: "مطعم زعتر", detail: "مطاعم · فرعان", steps: [true, false, false, false, false], owner: "عمر", since: 14 },
  { id: "o2", shop: "ماركت الواحة", detail: "سوبرماركت · فرع واحد", steps: [true, true, false, false, false], owner: "نور", since: 11 },
  { id: "o3", shop: "كافيه الأرز", detail: "كافيهات · فرع واحد", steps: [true, true, true, false, false], owner: "عمر", since: 6 },
  { id: "o4", shop: "مكتبة الضياء", detail: "تجزئة · فرع واحد", steps: [true, true, true, true, false], owner: "نور", since: 4 },
  { id: "o5", shop: "مطعم الديوان", detail: "مطاعم · فرعان", steps: [true, true, true, true, true], owner: "عمر", since: 6 },
  { id: "o6", shop: "هدايا البتلة", detail: "تجزئة · فرع واحد", steps: [true, true, true, true, true], owner: "نور", since: 4 },
];

// renew: days until renewal (negative = already expired). monthly: amount per month.
export const SAMPLE_SUBSCRIPTIONS = [
  { id: "s1", name: "مطعم السفرة", sector: "مطاعم", plan: "advanced", cycle: "monthly", branches: 1, monthly: 349, renew: -32, payment: "overdue", usage: "suspended" },
  { id: "s2", name: "مخبز السنبلة", sector: "مخابز", plan: "basic", cycle: "monthly", branches: 1, monthly: 199, renew: 3, payment: "due", usage: "risk" },
  { id: "s3", name: "كافيه زاوية", sector: "كافيهات", plan: "basic", cycle: "monthly", branches: 1, monthly: 199, renew: 6, payment: "paid", usage: "healthy" },
  { id: "s4", name: "كافيه لحظة", sector: "كافيهات", plan: "advanced", cycle: "monthly", branches: 1, monthly: 349, renew: 9, payment: "paid", usage: "declining" },
  { id: "s5", name: "مطعم الفحم", sector: "مطاعم", plan: "advanced", cycle: "monthly", branches: 1, monthly: 349, renew: 12, payment: "paid", usage: "healthy" },
  { id: "s6", name: "ماركت الندى", sector: "سوبرماركت", plan: "advanced", cycle: "annual", branches: 2, monthly: 698, renew: 18, payment: "paid", usage: "declining" },
  { id: "s7", name: "ماركت البركة", sector: "سوبرماركت", plan: "basic", cycle: "annual", branches: 1, monthly: 199, renew: 25, payment: "paid", usage: "risk" },
  { id: "s8", name: "صيدلية الشفاء", sector: "صيدليات", plan: "full", cycle: "annual", branches: 4, monthly: 1996, renew: 64, payment: "paid", usage: "healthy" },
  { id: "s9", name: "مطعم بيت الشام", sector: "مطاعم", plan: "full", cycle: "annual", branches: 3, monthly: 1497, renew: 120, payment: "paid", usage: "healthy" },
  { id: "s10", name: "ملابس لمسة", sector: "ملابس", plan: "full", cycle: "annual", branches: 2, monthly: 998, renew: 210, payment: "paid", usage: "healthy" },
];

export const SAMPLE_TICKETS = [
  {
    id: "T-2214", company: "مطعم الفحم", subject: "طابعة المطبخ لا تطبع الطلبات", category: "أجهزة", priority: "urgent", state: "open", owner: "نور", age: "منذ ساعتين", overdue: true,
    messages: [
      { from: "أحمد (العميل) · واتساب · منذ ساعتين", text: "توقفت طابعة المطبخ منذ الصباح، والطلبات تُسجل لكنها لا تصل إلى المطبخ.", ours: false },
      { from: "نور (الدعم) · منذ ساعة", text: "حاولنا الوصول إلى الطابعة من عندنا. هل يمكنك التأكد من اتصالها بالشبكة نفسها وإعادة تشغيلها؟", ours: true },
    ],
  },
  { id: "T-2213", company: "ماركت الندى", subject: "فرق في جرد المخزون بعد آخر استلام", category: "مخزون", priority: "high", state: "working", owner: "عمر", age: "منذ 5 ساعات", overdue: false, messages: [{ from: "العميل · منذ 5 ساعات", text: "يوجد فرق في كميات آخر استلام بعد الجرد.", ours: false }] },
  { id: "T-2211", company: "كافيه زاوية", subject: "إضافة ضريبة جديدة على الفاتورة", category: "فواتير", priority: "normal", state: "open", owner: "", age: "منذ يوم", overdue: true, messages: [{ from: "العميل · منذ يوم", text: "نحتاج إلى إضافة ضريبة جديدة على الفاتورة.", ours: false }] },
  { id: "T-2209", company: "مخبز السنبلة", subject: "الموظفون لا يستطيعون الدخول إلى نقطة البيع", category: "حسابات", priority: "high", state: "waiting", owner: "نور", age: "منذ يومين", overdue: false, messages: [{ from: "العميل · منذ يومين", text: "لا يستطيع الموظفون تسجيل الدخول.", ours: false }] },
  { id: "T-2206", company: "صيدلية الشفاء", subject: "طلب تدريب لفرع جديد", category: "تدريب", priority: "normal", state: "working", owner: "عمر", age: "منذ 3 أيام", overdue: false, messages: [{ from: "العميل · منذ 3 أيام", text: "نحتاج إلى تدريب موظفي الفرع الجديد.", ours: false }] },
  { id: "T-2201", company: "بن الصباح", subject: "استفسار عن تقرير المبيعات اليومي", category: "تقارير", priority: "normal", state: "resolved", owner: "نور", age: "منذ 4 أيام", overdue: false, messages: [{ from: "العميل · منذ 4 أيام", text: "أين أجد تقرير المبيعات اليومي؟", ours: false }] },
];
