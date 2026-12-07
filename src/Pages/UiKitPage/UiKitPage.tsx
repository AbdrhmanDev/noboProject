import { useEffect, useState, type ReactNode } from "react";
import { FileText, Plus, Printer, Truck, Undo2 } from "lucide-react";
import {
  ActivityLog, Button, ControlPanel, FieldGrid, FieldInput, FormHeader, FormSheet, ListView, Notebook, SmartButtons,
  StatusBadge, StatusBar, TotalsSummary, formatNumber, statusTone, useListState,
  type Facet, type ListColumn, type ViewId,
} from "../../shared/components/kit";

// Internal preview of the back-office kit (shared/components/kit): every component in every state, with
// sample data only -- nothing here calls the backend. Platform owner only (see App.jsx), not in the sidebar.

type Order = { id: string; number: string; customer: string; customerAr: string; date: string; status: string; branch: string; total: number; vat: number };

const STATUSES = ["Draft", "Confirmed", "Paid", "PartiallyPaid", "Cancelled"];
const CUSTOMERS: [string, string][] = [["Al Noor Trading", "النور للتجارة"], ["Jeddah Foods", "أغذية جدة"], ["Riyadh Cafe", "مقهى الرياض"], ["Walk-in customer", "عميل نقدي"]];
const BRANCHES = ["JED01", "RUH02"];
const ORDERS: Order[] = Array.from({ length: 23 }, (_, index) => {
  const total = 120 + ((index * 137) % 900) + (index % 4) * 0.25;
  return {
    id: `o${index + 1}`,
    number: `ORD-${100200 + index}`,
    customer: CUSTOMERS[index % CUSTOMERS.length][0],
    customerAr: CUSTOMERS[index % CUSTOMERS.length][1],
    date: `2026-12-${String((index % 9) + 1).padStart(2, "0")}`,
    status: STATUSES[index % STATUSES.length],
    branch: BRANCHES[index % BRANCHES.length],
    total,
    vat: Math.round(total * 15) / 100,
  };
});

const TEXT = {
  ar: {
    title: "مكوّنات لوحة الإدارة", note: "صفحة داخلية — بيانات تجريبية فقط.", light: "فاتح", dark: "داكن",
    buttons: "الأزرار", list: "شريط التحكم + القائمة", states: "حالات القائمة", form: "نموذج السجل", badges: "الشارات", activity: "سجل النشاط",
    primary: "أساسي", secondary: "ثانوي", link: "رابط", danger: "حذف", loading: "جارٍ الحفظ", disabled: "معطّل", small: "صغير",
    sales: "المبيعات", orders: "الطلبات", newOrder: "جديد", number: "الرقم", customer: "العميل", date: "التاريخ", status: "الحالة",
    branch: "الفرع", vat: "الضريبة", total: "الإجمالي", mine: "طلباتي", unpaid: "غير مدفوعة", thisMonth: "هذا الشهر",
    confirm: "تأكيد", print: "طباعة", cancel: "إلغاء", edit: "تعديل", save: "حفظ", order: "طلب بيع", invoices: "فواتير", deliveries: "تسليمات", refunds: "مرتجعات",
    lines: "البنود", info: "معلومات أخرى", notes: "ملاحظات", product: "الصنف", qty: "الكمية", price: "السعر", subtotal: "قبل الضريبة",
    phone: "الهاتف", payment: "طريقة الدفع", cash: "نقدًا", cashier: "الكاشير", reference: "المرجع", loadingState: "تحميل", errorState: "خطأ", emptyState: "فارغ", cancelled: "ملغي",
    clickable: "مراحل قابلة للضغط", exception: "حالة خارج المسار", emptyLog: "سجل فارغ",
  },
  en: {
    title: "Back-office kit", note: "Internal page — sample data only.", light: "Light", dark: "Dark",
    buttons: "Buttons", list: "Control panel + list", states: "List states", form: "Form view", badges: "Badges", activity: "Activity log",
    primary: "Primary", secondary: "Secondary", link: "Link", danger: "Delete", loading: "Saving", disabled: "Disabled", small: "Small",
    sales: "Sales", orders: "Orders", newOrder: "New", number: "Number", customer: "Customer", date: "Date", status: "Status",
    branch: "Branch", vat: "VAT", total: "Total", mine: "My orders", unpaid: "Unpaid", thisMonth: "This month",
    confirm: "Confirm", print: "Print", cancel: "Cancel", edit: "Edit", save: "Save", order: "Sales order", invoices: "Invoices", deliveries: "Deliveries", refunds: "Refunds",
    lines: "Order lines", info: "Other info", notes: "Notes", product: "Product", qty: "Qty", price: "Price", subtotal: "Untaxed amount",
    phone: "Phone", payment: "Payment method", cash: "Cash", cashier: "Cashier", reference: "Reference", loadingState: "Loading", errorState: "Error", emptyState: "Empty", cancelled: "Cancelled",
    clickable: "Clickable stages", exception: "Off-path state", emptyLog: "Empty log",
  },
};

const money = (value: number) => `${formatNumber(value, 2)} SAR`;

export default function UiKitPage() {
  // Deliberately outside AppLayout: its <main> carries `odoo-root`, which swaps the colour tokens for the
  // old palette. The kit must be judged on NOBO's own tokens, so the preview is a bare page.
  return (
    <div className="min-h-screen bg-canvas">
      <UiKitShowcase />
    </div>
  );
}

// The preview itself, without the app shell.
export function UiKitShowcase({ initialDir = "rtl" }: { initialDir?: "rtl" | "ltr" }) {
  const [dir, setDir] = useState<"rtl" | "ltr">(initialDir);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const text = TEXT[dir === "rtl" ? "ar" : "en"];

  // The theme lives on <html> (tokens.css). Changed only while this page is open, then put back.
  useEffect(() => {
    const root = document.documentElement;
    const before = root.getAttribute("data-theme");
    if (theme === "light") root.setAttribute("data-theme", "light");
    else root.removeAttribute("data-theme");
    return () => {
      if (before === null) root.removeAttribute("data-theme");
      else root.setAttribute("data-theme", before);
    };
  }, [theme]);

  return (
      <main dir={dir} className="space-y-6 bg-canvas p-4 text-ink">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-ink">{text.title}</h1>
            <p className="text-xs text-subtle">{text.note}</p>
          </div>
          <div className="flex gap-2">
            <Toggle options={[["rtl", "RTL"], ["ltr", "LTR"]]} value={dir} onChange={(value) => setDir(value as "rtl" | "ltr")} />
            <Toggle options={[["light", text.light], ["dark", text.dark]]} value={theme} onChange={(value) => setTheme(value as "light" | "dark")} />
          </div>
        </header>

        <Section title={text.buttons}>
          <div className="flex flex-wrap items-center gap-2 bg-surface p-4">
            <Button variant="primary" icon={<Plus size={15} />}>{text.primary}</Button>
            <Button>{text.secondary}</Button>
            <Button variant="link">{text.link}</Button>
            <Button variant="danger">{text.danger}</Button>
            <Button variant="primary" loading>{text.loading}</Button>
            <Button variant="primary" disabled>{text.disabled}</Button>
            <Button disabled>{text.disabled}</Button>
            <Button variant="primary" size="sm">{text.small}</Button>
            <Button size="sm">{text.small}</Button>
            <Button variant="link" size="sm">{text.small}</Button>
            <Button variant="danger" size="sm" loading>{text.small}</Button>
          </div>
        </Section>

        <Section title={text.list}>
          <OrdersList text={text} arabic={dir === "rtl"} />
        </Section>

        <Section title={text.states}>
          <div className="grid gap-3 lg:grid-cols-3">
            <Labelled label={text.loadingState}><ListView<Order> columns={[]} rows={[]} getRowKey={(row) => row.id} status="loading" /></Labelled>
            <Labelled label={text.errorState}><ListView<Order> columns={[]} rows={[]} getRowKey={(row) => row.id} status="error" /></Labelled>
            <Labelled label={text.emptyState}><ListView<Order> columns={[]} rows={[]} getRowKey={(row) => row.id} /></Labelled>
          </div>
        </Section>

        <Section title={text.form}>
          <OrderForm text={text} arabic={dir === "rtl"} />
        </Section>

        <Section title={text.badges}>
          <div className="flex flex-wrap items-center gap-2 bg-surface p-4">
            {[...STATUSES, "Pending", "Refunded", "Ready"].map((status) => (
              <StatusBadge key={status} tone={statusTone(status)}>{status}</StatusBadge>
            ))}
          </div>
        </Section>

        <Section title={text.activity}>
          <div className="grid gap-3 lg:grid-cols-2">
            <ActivityLog events={activity(dir === "rtl")} />
            <ActivityLog title={text.emptyLog} events={[]} />
          </div>
        </Section>
      </main>
  );
}

type Text = (typeof TEXT)["en"];

function OrdersList({ text, arabic }: { text: Text; arabic: boolean }) {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<string[]>(["unpaid"]);
  const [view, setView] = useState<ViewId>("list");
  const customerOf = (order: Order) => (arabic ? order.customerAr : order.customer);

  const filtered = ORDERS.filter(
    (order) =>
      (!filters.includes("unpaid") || order.status !== "Paid") &&
      (!filters.includes("mine") || order.branch === "JED01") &&
      (search === "" || `${order.number} ${customerOf(order)}`.toLowerCase().includes(search.toLowerCase())),
  );

  const list = useListState<Order>({
    rows: filtered,
    pageSize: 8,
    sortValues: { number: (o) => o.number, customer: customerOf, date: (o) => o.date, total: (o) => o.total, vat: (o) => o.vat },
    groupers: { status: { key: (o) => o.status }, branch: { key: (o) => o.branch } },
  });

  const filterLabels: Record<string, string> = { unpaid: text.unpaid, mine: text.mine };
  const groupLabels: Record<string, string> = { status: text.status, branch: text.branch };
  const facets: Facet[] = [
    ...filters.map((id) => ({ id: `filter:${id}`, kind: "filter" as const, label: filterLabels[id] })),
    ...(list.groupBy ? [{ id: `group:${list.groupBy}`, kind: "groupBy" as const, label: groupLabels[list.groupBy] }] : []),
  ];
  const toggleFilter = (id: string) => {
    setFilters((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
    list.setPage(1);
  };

  const columns: ListColumn<Order>[] = [
    { key: "number", header: text.number, value: (o) => o.number, sortable: true, render: (o) => <span className="kit-num font-bold" dir="ltr">{o.number}</span> },
    { key: "customer", header: text.customer, value: customerOf, sortable: true },
    { key: "date", header: text.date, value: (o) => o.date, sortable: true, render: (o) => <span className="kit-num" dir="ltr">{o.date}</span> },
    { key: "branch", header: text.branch, value: (o) => o.branch },
    { key: "status", header: text.status, render: (o) => <StatusBadge tone={statusTone(o.status)}>{o.status}</StatusBadge> },
    { key: "vat", header: text.vat, type: "currency", value: (o) => o.vat, sortable: true, total: true },
    { key: "total", header: text.total, type: "currency", value: (o) => o.total, sortable: true, total: true },
  ];

  return (
    <div>
      <ControlPanel
        breadcrumbs={[{ label: text.sales, onClick: () => undefined }, { label: text.orders }]}
        actions={<Button variant="primary">{text.newOrder}</Button>}
        search={{
          value: search,
          onChange: (value) => { setSearch(value); list.setPage(1); },
          facets,
          onRemoveFacet: (id) => (id.startsWith("group:") ? list.setGroupBy(null) : toggleFilter(id.slice("filter:".length))),
          filters: { options: [{ id: "unpaid", label: text.unpaid, active: filters.includes("unpaid") }, { id: "mine", label: text.mine, active: filters.includes("mine") }], onToggle: toggleFilter },
          groupBy: {
            options: [{ id: "status", label: text.status, active: list.groupBy === "status" }, { id: "branch", label: text.branch, active: list.groupBy === "branch" }],
            onToggle: (id) => list.setGroupBy(list.groupBy === id ? null : id),
          },
          favorites: { options: [{ id: "month", label: text.thisMonth }], onToggle: () => undefined },
        }}
        views={{ views: ["list", "kanban", "graph", "pivot"], current: view, onChange: setView }}
        pager={{ page: list.page, pageSize: list.pageSize, total: list.total, onPageChange: list.setPage }}
      />
      <ListView<Order>
        label={text.orders}
        columns={columns}
        rows={list.rows}
        groups={list.groups}
        getRowKey={(order) => order.id}
        sort={list.sort}
        onSortChange={list.setSort}
        selectedKeys={list.selectedKeys}
        onSelectionChange={list.setSelectedKeys}
        onRowClick={() => undefined}
        showTotals
      />
    </div>
  );
}

function OrderForm({ text, arabic }: { text: Text; arabic: boolean }) {
  const [stage, setStage] = useState("confirmed");
  const [mode, setMode] = useState<"read" | "edit">("read");
  const [reference, setReference] = useState("PO-7781");
  const stages = [{ id: "draft", label: "Draft" }, { id: "confirmed", label: "Confirmed" }, { id: "paid", label: "Paid" }, { id: "closed", label: "Closed" }];
  const lines = [
    { id: "1", product: arabic ? "برجر لحم" : "Beef burger", qty: 2, price: 28 },
    { id: "2", product: arabic ? "بطاطس مقلية" : "French fries", qty: 2, price: 9.5 },
    { id: "3", product: arabic ? "عصير برتقال" : "Orange juice", qty: 3, price: 12 },
  ];
  const subtotal = lines.reduce((sum, line) => sum + line.qty * line.price, 0);
  const vat = Math.round(subtotal * 15) / 100;

  return (
    <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="bg-canvas">
        <FormHeader
          actions={
            <>
              <Button variant="primary">{text.confirm}</Button>
              <Button icon={<Printer size={15} />}>{text.print}</Button>
              <Button onClick={() => setMode(mode === "read" ? "edit" : "read")}>{mode === "read" ? text.edit : text.save}</Button>
              <Button variant="link">{text.cancel}</Button>
            </>
          }
          status={<StatusBar stages={stages} current={stage} onStageClick={setStage} />}
        />
        <div className="p-3">
          <FormSheet
            eyebrow={text.order}
            title={<span className="kit-num" dir="ltr">ORD-100245</span>}
            smartButtons={
              <SmartButtons
                items={[
                  { id: "invoices", label: text.invoices, count: 3, icon: FileText, onClick: () => undefined },
                  { id: "deliveries", label: text.deliveries, count: 1, icon: Truck, onClick: () => undefined },
                  { id: "refunds", label: text.refunds, count: 0, icon: Undo2 },
                ]}
              />
            }
          >
            <FieldGrid
              mode={mode}
              fields={[
                { id: "kit-customer", label: text.customer, value: arabic ? "النور للتجارة" : "Al Noor Trading" },
                { id: "kit-date", label: text.date, value: "2026-12-07 21:40", numeric: true },
                { id: "kit-phone", label: text.phone, value: "+966 50 123 4567", numeric: true },
                { id: "kit-payment", label: text.payment, value: text.cash },
                { id: "kit-reference", label: text.reference, value: reference, numeric: true, editor: <FieldInput id="kit-reference" dir="ltr" value={reference} onChange={(event) => setReference(event.target.value)} /> },
                { id: "kit-cashier", label: text.cashier, value: "" },
              ]}
            />
            <Notebook
              label={text.order}
              tabs={[
                {
                  id: "lines",
                  label: text.lines,
                  content: (
                    <div className="space-y-3">
                      <ListView
                        label={text.lines}
                        columns={[
                          { key: "product", header: text.product, value: (line) => line.product },
                          { key: "qty", header: text.qty, type: "number", value: (line) => line.qty },
                          { key: "price", header: text.price, type: "currency", value: (line) => line.price },
                          { key: "total", header: text.total, type: "currency", value: (line) => line.qty * line.price },
                        ]}
                        rows={lines}
                        getRowKey={(line) => line.id}
                      />
                      <TotalsSummary
                        rows={[{ id: "subtotal", label: text.subtotal, value: money(subtotal) }, { id: "vat", label: `${text.vat} 15%`, value: money(vat) }]}
                        total={{ label: text.total, value: money(subtotal + vat) }}
                      />
                    </div>
                  ),
                },
                { id: "info", label: text.info, content: <FieldGrid fields={[{ id: "kit-branch", label: text.branch, value: "JED01", numeric: true }]} /> },
                { id: "notes", label: text.notes, content: <p className="text-sm text-muted">—</p> },
                { id: "off", label: text.disabled, content: null, disabled: true },
              ]}
            />
          </FormSheet>
        </div>
        <div className="flex flex-wrap items-center gap-4 px-3 pb-3">
          <Labelled label={text.clickable}><StatusBar stages={stages} current={stage} onStageClick={setStage} /></Labelled>
          <Labelled label="read-only"><StatusBar stages={stages} current="paid" /></Labelled>
          <Labelled label={text.exception}><StatusBar stages={stages} current="draft" exception={text.cancelled} /></Labelled>
        </div>
      </div>
      <ActivityLog events={activity(arabic)} />
    </div>
  );
}

function activity(arabic: boolean) {
  return arabic
    ? [
        { id: "3", who: "سارة", at: "2026-12-07 21:52", text: "تم تأكيد الطلب." },
        { id: "2", who: "أحمد", at: "2026-12-07 21:44", text: "تعديل الكمية: برجر لحم 1 ← 2" },
        { id: "1", who: "النظام", at: "2026-12-07 21:40", text: "تم إنشاء الطلب من نقطة البيع." },
      ]
    : [
        { id: "3", who: "Sara", at: "2026-12-07 21:52", text: "Order confirmed." },
        { id: "2", who: "Ahmed", at: "2026-12-07 21:44", text: "Quantity changed: Beef burger 1 → 2" },
        { id: "1", who: "System", at: "2026-12-07 21:40", text: "Order created from the POS." },
      ];
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-base font-bold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <div className="text-xs font-bold text-subtle">{label}</div>
      {children}
    </div>
  );
}

function Toggle({ options, value, onChange }: { options: [string, string][]; value: string; onChange: (value: string) => void }) {
  return (
    <div className="flex overflow-hidden rounded-md border border-line-strong bg-surface" role="group">
      {options.map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={`kit-focus px-3 py-1 text-xs font-bold ${value === id ? "bg-accent-soft text-accent" : "text-muted hover:bg-hover"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
