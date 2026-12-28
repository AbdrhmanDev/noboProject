import { useState } from "react";
import { Ban, ClipboardCheck, ClipboardList, FileText, Plus, ThumbsDown, ThumbsUp, Trash2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "../../../i18n/I18nContext";
import {
  BlockState, Button, ControlPanel, FieldGrid, FieldInput, FillBody, FillPage, FormHeader, FormSheet, ListView, SmartButtons, StatusBadge, StatusBar,
  TotalsSummary, formatNumber, groupRows, statusTone,
} from "../../../shared/components/kit";
import { WASTE_REASONS, WASTE_STATUSES, inventoryWasteApi, useWaste, useWasteList, useWasteMutation, useWasteOptions } from "../api/inventoryWasteApi";
import { toWasteInput } from "../utils/inventoryWaste";

const STATUS_TONES = { Draft: "neutral", Posted: "success", Cancelled: "danger" };
const STAGES = ["Draft", "Posted"];
const SELECT = "h-8 rounded-md border border-line bg-canvas px-2 text-sm text-ink disabled:opacity-50";
const num = (value, digits = 2) => (value === null || value === undefined ? "—" : formatNumber(Number(value), digits));
const qty = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), Number.isInteger(Number(value)) ? 0 : 3));
let nextKey = 0;
const uid = () => `w${++nextKey}`;
const apiError = (error, t) => {
  const code = error?.response?.data?.errors?.[0]?.code;
  const key = code ? `inventory.waste.errors.${code}` : "";
  const message = key ? t(key) : "";
  return message && message !== key ? message : error?.response?.data?.errors?.[0]?.message || t("inventory.phase1.error");
};

// Waste documents of the branch, newest first: filter by status, group by status or location. A recorder (Inventory.RecordWaste
// without Inventory.View) gets the drafts only from the server.
export function InventoryWasteList({ companyId, branchId, canRecord, onOpen, onWriteOffs }) {
  const { t } = useI18n();
  const [status, setStatus] = useState("");
  const [groupBy, setGroupBy] = useState("");
  const [search, setSearch] = useState("");
  const listQuery = useWasteList(companyId, branchId, status);
  const optionsQuery = useWasteOptions(companyId, branchId);
  const locationName = (id) => (optionsQuery.data?.locations ?? []).find((location) => location.inventoryLocationId === id)?.name || "";
  const rows = (listQuery.data ?? []).filter((row) => {
    const text = search.trim().toLowerCase();
    return !text || `wst-${row.number} ${row.note || ""} ${locationName(row.inventoryLocationId)}`.toLowerCase().includes(text);
  });
  const showsValues = rows.some((row) => row.postedTotalValue !== null);
  const columns = [
    { key: "number", header: t("inventory.phase1.col.number"), render: (row) => <span className="kit-num font-bold" dir="ltr">WST-{row.number}</span> },
    { key: "location", header: t("inventory.overview.location"), render: (row) => locationName(row.inventoryLocationId) },
    { key: "lines", header: t("inventory.phase1.col.lines"), type: "number", value: (row) => row.lineCount },
    { key: "note", header: t("inventory.phase1.col.note"), render: (row) => <span className="text-muted">{row.note || ""}</span> },
    { key: "created", header: t("inventory.phase1.col.created"), render: (row) => new Date(row.createdAtUtc).toLocaleDateString() },
    { key: "posted", header: t("inventory.phase1.col.posted"), render: (row) => (row.postedAtUtc ? new Date(row.postedAtUtc).toLocaleDateString() : "") },
    ...(showsValues ? [{ key: "value", header: t("inventory.waste.value"), type: "currency", value: (row) => row.postedTotalValue }] : []),
    { key: "status", header: t("inventory.phase1.col.status"), render: (row) => <StatusBadge tone={statusTone(row.status, STATUS_TONES)}>{t(`inventory.waste.status.${row.status}`)}</StatusBadge> },
  ];
  const groups = groupBy
    ? groupRows(rows, (row) => (groupBy === "status" ? row.status : row.inventoryLocationId), (key) =>
        groupBy === "status" ? t(`inventory.waste.status.${key}`) : locationName(key))
    : undefined;

  return (
    <FillPage className="space-y-3">
      <ControlPanel
        breadcrumbs={[{ label: t("nav.inventory") }, { label: t("inventory.tabs.waste") }]}
        actions={
          <>
            {onWriteOffs && (
              <Button size="sm" icon={<FileText size={14} />} onClick={onWriteOffs}>
                {t("inventory.writeOff.title")}
              </Button>
            )}
            {canRecord && (
              <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => onOpen("new")}>
                {t("inventory.waste.new")}
              </Button>
            )}
          </>
        }
        search={{
          value: search,
          onChange: setSearch,
          placeholder: t("inventory.waste.searchPlaceholder"),
          facets: [
            ...(status ? [{ id: "status", kind: "filter", label: t(`inventory.waste.status.${status}`) }] : []),
            ...(groupBy ? [{ id: "group", kind: "groupBy", label: t(`inventory.counts.groupBy.${groupBy}`) }] : []),
          ],
          onRemoveFacet: (id) => (id === "status" ? setStatus("") : setGroupBy("")),
          filters: { options: WASTE_STATUSES.map((id) => ({ id, label: t(`inventory.waste.status.${id}`), active: status === id })), onToggle: (id) => setStatus((current) => (current === id ? "" : id)) },
          groupBy: { options: ["status", "location"].map((id) => ({ id, label: t(`inventory.counts.groupBy.${id}`), active: groupBy === id })), onToggle: (id) => setGroupBy((current) => (current === id ? "" : id)) },
        }}
      />
      <p className="text-sm text-muted">{t("inventory.waste.intro")}</p>
      <FillBody>
        <ListView
          fill
          columns={columns}
          rows={groups ? undefined : rows}
          groups={groups}
          getRowKey={(row) => row.id}
          onRowClick={(row) => onOpen(row.id)}
          status={listQuery.isLoading ? "loading" : listQuery.isError ? "error" : "ready"}
          emptyTitle={t("inventory.waste.emptyTitle")}
          emptyMessage={t("inventory.waste.emptyMessage")}
        />
      </FillBody>
    </FillPage>
  );
}

const fromDocument = (document) => ({
  inventoryLocationId: document.inventoryLocationId,
  note: document.note || "",
  lines: document.lines.map((line) => ({
    key: uid(),
    kind: line.kind,
    inventoryItemId: line.inventoryItemId || "",
    productVariantId: line.productVariantId || "",
    quantity: String(line.quantity),
    reason: line.reason,
    note: line.note || "",
  })),
});

const emptyLine = (kind = "Item") => ({ key: uid(), kind, inventoryItemId: "", productVariantId: "", quantity: "", reason: kind === "Product" ? "KitchenError" : "Spoiled", note: "" });

// The draft editor: location, note, and one card per line (item or menu product, quantity with its unit, reason, note).
function WasteEditor({ value, onChange, options, disabled, isNew }) {
  const { t } = useI18n();
  const set = (patch) => onChange({ ...value, ...patch });
  const setLine = (key, patch) => set({ lines: value.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)) });
  const items = options?.items ?? [];
  const variants = options?.variants ?? [];
  const unitOf = (line) =>
    line.kind === "Item"
      ? items.find((item) => item.inventoryItemId === line.inventoryItemId)?.unitSymbol || ""
      : variants.find((variant) => variant.productVariantId === line.productVariantId)?.salesUnitSymbol || "";

  return (
    <div className="space-y-3">
      <FieldGrid
        mode="edit"
        fields={[
          {
            id: "waste-location",
            label: t("inventory.overview.location"),
            value: "",
            editor: (
              <select id="waste-location" className={SELECT} value={value.inventoryLocationId} disabled={disabled} onChange={(event) => set({ inventoryLocationId: event.target.value })}>
                {(options?.locations ?? []).map((location) => (
                  <option key={location.inventoryLocationId} value={location.inventoryLocationId}>
                    {location.name}
                  </option>
                ))}
              </select>
            ),
          },
          {
            id: "waste-note",
            label: t("inventory.phase1.col.note"),
            wide: true,
            value: "",
            editor: <FieldInput id="waste-note" value={value.note} maxLength={500} disabled={disabled} onChange={(event) => set({ note: event.target.value })} />,
          },
        ]}
      />
      <ul className="space-y-2" aria-label={t("inventory.waste.lines")}>
        {value.lines.map((line, index) => (
          <li key={line.key} className="kit-frame flex flex-wrap items-end gap-2 border border-line bg-surface p-2">
            <span className="kit-num w-6 self-center text-xs text-subtle" dir="ltr">{index + 1}</span>
            <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
              {t("inventory.waste.kind")}
              <select
                className={SELECT}
                value={line.kind}
                disabled={disabled}
                aria-label={`${t("inventory.waste.kind")} ${index + 1}`}
                onChange={(event) => setLine(line.key, { kind: event.target.value, inventoryItemId: "", productVariantId: "", reason: event.target.value === "Product" ? "KitchenError" : line.reason })}
              >
                <option value="Item">{t("inventory.waste.kinds.Item")}</option>
                <option value="Product">{t("inventory.waste.kinds.Product")}</option>
              </select>
            </label>
            <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs font-semibold text-muted">
              {line.kind === "Item" ? t("inventory.stock.col.item") : t("inventory.phase1.col.product")}
              {line.kind === "Item" ? (
                <select className={SELECT} value={line.inventoryItemId} disabled={disabled} aria-label={`${t("inventory.stock.col.item")} ${index + 1}`} onChange={(event) => setLine(line.key, { inventoryItemId: event.target.value })}>
                  <option value="">{t("inventory.counts.choose")}</option>
                  {items.map((item) => (
                    <option key={item.inventoryItemId} value={item.inventoryItemId}>
                      {item.code} — {item.name}
                    </option>
                  ))}
                </select>
              ) : (
                <select className={SELECT} value={line.productVariantId} disabled={disabled} aria-label={`${t("inventory.phase1.col.product")} ${index + 1}`} onChange={(event) => setLine(line.key, { productVariantId: event.target.value })}>
                  <option value="">{t("inventory.counts.choose")}</option>
                  {variants.map((variant) => (
                    <option key={variant.productVariantId} value={variant.productVariantId}>
                      {variant.productName} — {variant.variantName}
                    </option>
                  ))}
                </select>
              )}
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
              {t("inventory.waste.quantity")}
              <span className="flex items-center gap-1">
                <FieldInput
                  inputMode="decimal"
                  dir="ltr"
                  value={line.quantity}
                  disabled={disabled}
                  aria-label={`${t("inventory.waste.quantity")} ${index + 1}`}
                  onChange={(event) => setLine(line.key, { quantity: event.target.value })}
                  className="w-24 text-end"
                />
                <span className="text-xs text-subtle">{unitOf(line)}</span>
              </span>
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
              {t("inventory.waste.reason")}
              <select className={SELECT} value={line.reason} disabled={disabled} aria-label={`${t("inventory.waste.reason")} ${index + 1}`} onChange={(event) => setLine(line.key, { reason: event.target.value })}>
                {WASTE_REASONS.map((reason) => (
                  <option key={reason} value={reason}>
                    {t(`inventory.waste.reasons.${reason}`)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex min-w-40 flex-1 flex-col gap-1 text-xs font-semibold text-muted">
              {t("inventory.phase1.col.note")}
              <FieldInput
                value={line.note}
                maxLength={200}
                disabled={disabled}
                required={line.reason === "Other"}
                aria-label={`${t("inventory.phase1.col.note")} ${index + 1}`}
                placeholder={line.reason === "Other" ? t("inventory.waste.noteRequired") : ""}
                onChange={(event) => setLine(line.key, { note: event.target.value })}
              />
            </label>
            {!disabled && (
              <Button size="sm" variant="link" icon={<Trash2 size={14} />} aria-label={`${t("inventory.waste.removeLine")} ${index + 1}`} onClick={() => set({ lines: value.lines.filter((current) => current.key !== line.key) })} />
            )}
          </li>
        ))}
      </ul>
      {!disabled && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" icon={<Plus size={14} />} onClick={() => set({ lines: [...value.lines, emptyLine("Item")] })}>
            {t("inventory.waste.addItem")}
          </Button>
          <Button size="sm" icon={<Plus size={14} />} onClick={() => set({ lines: [...value.lines, emptyLine("Product")] })}>
            {t("inventory.waste.addProduct")}
          </Button>
        </div>
      )}
      {isNew && <p className="text-xs text-subtle">{t("inventory.waste.productHint")}</p>}
    </div>
  );
}

// What each line takes (or took) out of stock: the components, the value, and why a draft line cannot be posted yet.
function WasteLinesView({ document, currencyCode }) {
  const { t } = useI18n();
  const columns = [
    { key: "n", header: "#", render: (line) => <span className="kit-num text-subtle" dir="ltr">{line.lineNumber}</span> },
    {
      key: "what",
      header: t("inventory.waste.what"),
      render: (line) => (
        <span className="flex items-center gap-1.5 font-bold">
          {line.problem && <TriangleAlert size={13} className="shrink-0 text-danger" aria-label={t(`inventory.waste.problems.${line.problem}`)} />}
          {line.code && <span className="font-normal text-muted">{line.code}</span>}
          {line.name}
          <span className="text-xs font-normal text-subtle">({t(`inventory.waste.kinds.${line.kind}`)})</span>
        </span>
      ),
    },
    { key: "qty", header: t("inventory.waste.quantity"), render: (line) => <span className="kit-num" dir="ltr">{qty(line.quantity)} {line.unitSymbol}</span> },
    { key: "reason", header: t("inventory.waste.reason"), render: (line) => t(`inventory.waste.reasons.${line.reason}`) },
    { key: "note", header: t("inventory.phase1.col.note"), render: (line) => <span className="text-muted">{line.note || ""}</span> },
    {
      key: "takes",
      header: document.status === "Posted" ? t("inventory.waste.took") : t("inventory.waste.takes"),
      render: (line) =>
        line.problem ? (
          <StatusBadge tone="danger">{t(`inventory.waste.problems.${line.problem}`)}</StatusBadge>
        ) : (
          // Feature 6: each component on its own row -- quantity and (with values shown) its cost.
          <ul className="space-y-0.5 text-xs text-muted" data-testid="waste-line-components">
            {line.components.map((component) => (
              <li key={component.inventoryItemId} className="flex items-baseline justify-between gap-3">
                <span dir="auto">{component.name}</span>
                <span className="kit-num whitespace-nowrap" dir="ltr">
                  {qty(component.quantity)} {component.unitSymbol}
                  {document.showsValues && (
                    <span className="ms-2 text-ink">{component.costMissing || component.value === null || component.value === undefined ? "—" : num(component.value)}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        ),
    },
    ...(document.showsValues ? [{ key: "value", header: `${t("inventory.waste.value")}${currencyCode ? ` (${currencyCode})` : ""}`, type: "currency", value: (line) => line.value }] : []),
  ];
  // Totals per component (an item wasted as it is counts as its own component), when the values are shown.
  const byComponent = new Map();
  for (const line of document.lines)
    for (const component of line.problem ? [] : line.components) {
      const row = byComponent.get(component.inventoryItemId) ?? { key: component.inventoryItemId, name: component.name, unitSymbol: component.unitSymbol, units: 0, cents: 0 };
      row.units += Math.round(Number(component.quantity) * 10000);
      row.cents += Math.round(Number(component.value || 0) * 100);
      byComponent.set(component.inventoryItemId, row);
    }
  const components = [...byComponent.values()].sort((a, b) => b.cents - a.cents);
  return (
    <div className="space-y-3">
      <ListView
        label={t("inventory.waste.lines")}
        columns={columns}
        rows={document.lines}
        getRowKey={(line) => line.lineNumber}
        getRowClassName={(line) => (line.problem ? "bg-danger-soft" : undefined)}
        emptyTitle={t("inventory.waste.noLines")}
        emptyMessage=""
      />
      {document.showsValues && components.length > 0 && (
        <ListView
          label={t("inventory.writeOff.byComponent")}
          columns={[
            { key: "name", header: t("inventory.writeOff.byComponent"), render: (row) => row.name },
            { key: "qty", header: t("inventory.waste.quantity"), render: (row) => <span className="kit-num" dir="ltr">{qty(row.units / 10000)} {row.unitSymbol}</span> },
            { key: "value", header: `${t("inventory.waste.value")}${currencyCode ? ` (${currencyCode})` : ""}`, type: "currency", total: true, value: (row) => row.cents / 100 },
          ]}
          rows={components}
          getRowKey={(row) => row.key}
          showTotals
          emptyTitle=""
          emptyMessage=""
        />
      )}
    </div>
  );
}

// A new waste document: the editor and Create (as a draft).
export function InventoryWasteCreate({ companyId, branchId, onCreated, onBack }) {
  const { t } = useI18n();
  const optionsQuery = useWasteOptions(companyId, branchId);
  const locations = optionsQuery.data?.locations ?? [];
  const defaultLocation = locations.find((location) => location.isDefault)?.inventoryLocationId || locations[0]?.inventoryLocationId || "";
  const [value, setValue] = useState(null);
  const current = value ?? { inventoryLocationId: defaultLocation, note: "", lines: [emptyLine("Item")] };
  const create = useWasteMutation(companyId, branchId, (body) => inventoryWasteApi.create(companyId, branchId, body));
  const submit = () => {
    const input = toWasteInput({ ...current, inventoryLocationId: current.inventoryLocationId || defaultLocation });
    if (input.error) return toast.error(t(input.error, { line: input.line }));
    create.mutate(input.body, { onSuccess: (document) => onCreated(document.id), onError: (error) => toast.error(apiError(error, t)) });
  };
  return (
    <div className="space-y-3">
      <ControlPanel breadcrumbs={[{ label: t("nav.inventory") }, { label: t("inventory.tabs.waste"), onClick: onBack }, { label: t("inventory.waste.new") }]} />
      <BlockState status={optionsQuery.isLoading ? "loading" : optionsQuery.isError ? "error" : "ready"} errorMessage={t("inventory.phase1.loadError")}>
        <FormHeader
          actions={
            <>
              <Button size="sm" variant="primary" loading={create.isPending} disabled={current.lines.length === 0} onClick={submit}>
                {t("inventory.waste.create")}
              </Button>
              <Button size="sm" variant="link" onClick={onBack}>
                {t("inventory.phase1.cancel")}
              </Button>
            </>
          }
          status={<StatusBar stages={STAGES.map((id) => ({ id, label: t(`inventory.waste.status.${id}`) }))} current="Draft" label={t("inventory.phase1.col.status")} />}
        />
        <FormSheet eyebrow={t("inventory.waste.document")} title={t("inventory.waste.new")}>
          <WasteEditor value={current} onChange={setValue} options={optionsQuery.data} disabled={create.isPending} isNew />
        </FormSheet>
      </BlockState>
    </div>
  );
}

// One waste document: Draft -> Posted. A draft is edited by a recorder or a stock adjuster; posting (and the approval) as allowed.
export function InventoryWasteForm({ companyId, branchId, documentId, canRecord, canAdjust, canConfigure, currencyCode = "", onBack }) {
  const { t } = useI18n();
  const query = useWaste(companyId, branchId, documentId);
  const document = query.data;
  const optionsQuery = useWasteOptions(companyId, branchId);
  const [draft, setDraft] = useState(null);
  const onError = (error) => toast.error(apiError(error, t));
  const save = useWasteMutation(companyId, branchId, (body) => inventoryWasteApi.update(companyId, branchId, documentId, body));
  const post = useWasteMutation(companyId, branchId, async (body) => {
    if (body) await inventoryWasteApi.update(companyId, branchId, documentId, body);
    return inventoryWasteApi.post(companyId, branchId, documentId);
  });
  const cancel = useWasteMutation(companyId, branchId, () => inventoryWasteApi.cancel(companyId, branchId, documentId));
  const approve = useWasteMutation(companyId, branchId, () => inventoryWasteApi.approve(companyId, branchId, documentId));
  const reject = useWasteMutation(companyId, branchId, () => inventoryWasteApi.reject(companyId, branchId, documentId));

  if (!document)
    return (
      <div className="space-y-3">
        <ControlPanel breadcrumbs={[{ label: t("nav.inventory") }, { label: t("inventory.tabs.waste"), onClick: onBack }, { label: "…" }]} />
        <BlockState status={query.isLoading ? "loading" : "error"} errorMessage={t("inventory.phase1.loadError")} />
      </div>
    );

  const status = document.status;
  const approval = document.approval;
  const pending = status === "Draft" && approval?.status === "Pending";
  const editable = status === "Draft" && (canRecord || canAdjust);
  const value = draft ?? fromDocument(document);
  const withInput = (then) => {
    if (!draft) return then(null);
    const input = toWasteInput(draft);
    if (input.error) return toast.error(t(input.error, { line: input.line }));
    return then(input.body);
  };
  const doSave = () => withInput((body) => body && save.mutate(body, { onSuccess: () => { setDraft(null); toast.success(t("inventory.phase1.saved")); }, onError }));
  const doPost = () =>
    withInput((body) => {
      if (!window.confirm(t("inventory.waste.postConfirm"))) return;
      post.mutate(body, {
        onSuccess: (outcome) => {
          setDraft(null);
          if (outcome.outcome === "ApprovalRequired") toast.warning(t("inventory.waste.approvalRequired"));
          else toast.success(t("inventory.waste.postedToast"));
        },
        onError,
      });
    });
  const confirmThen = (message, mutation, success) => () => {
    if (message && !window.confirm(message)) return;
    mutation.mutate(undefined, { onSuccess: () => success && toast.success(success), onError });
  };
  const location = (optionsQuery.data?.locations ?? []).find((current) => current.inventoryLocationId === document.inventoryLocationId)?.name || "";
  const problems = document.lines.filter((line) => line.problem).length;

  const actions = (
    <>
      {status === "Draft" && canAdjust && (
        <Button size="sm" variant="primary" icon={<ClipboardCheck size={14} />} loading={post.isPending} disabled={pending || (!draft && (problems > 0 || document.lines.length === 0))} onClick={doPost}>
          {t("inventory.phase1.post")}
        </Button>
      )}
      {editable && (
        <Button size="sm" disabled={!draft} loading={save.isPending} onClick={doSave}>
          {t("inventory.phase1.save")}
        </Button>
      )}
      {pending && canConfigure && (
        <>
          <Button size="sm" variant="primary" icon={<ThumbsUp size={14} />} loading={approve.isPending} onClick={confirmThen(t("inventory.waste.approveConfirm"), approve, t("inventory.waste.postedToast"))}>
            {t("inventory.counts.approve")}
          </Button>
          <Button size="sm" icon={<ThumbsDown size={14} />} loading={reject.isPending} onClick={confirmThen(t("inventory.waste.rejectConfirm"), reject)}>
            {t("inventory.counts.reject")}
          </Button>
        </>
      )}
      {editable && (
        <Button size="sm" variant="link" icon={<Ban size={14} />} loading={cancel.isPending} onClick={confirmThen(t("inventory.waste.cancelConfirm"), cancel)}>
          {t("inventory.waste.cancel")}
        </Button>
      )}
    </>
  );

  return (
    <div className="space-y-3">
      <ControlPanel breadcrumbs={[{ label: t("nav.inventory") }, { label: t("inventory.tabs.waste"), onClick: onBack }, { label: `WST-${document.number}` }]} />
      <FormHeader
        actions={actions}
        status={
          status === "Cancelled" ? (
            <StatusBadge tone="danger">{t("inventory.waste.status.Cancelled")}</StatusBadge>
          ) : (
            <StatusBar stages={STAGES.map((id) => ({ id, label: t(`inventory.waste.status.${id}`) }))} current={status} label={t("inventory.phase1.col.status")} />
          )
        }
      />
      <FormSheet eyebrow={t("inventory.waste.document")} title={<span className="kit-num" dir="ltr">WST-{document.number}</span>}>
        <SmartButtons
          items={[
            { id: "lines", label: t("inventory.phase1.col.lines"), count: document.lines.length, icon: ClipboardList },
            ...(problems ? [{ id: "problems", label: t("inventory.waste.problemLines"), count: problems, icon: TriangleAlert }] : []),
          ]}
        />
        {pending && (
          <div role="status" className="rounded-lg border border-warning bg-warning-soft px-3 py-2 text-sm text-warning">
            {t("inventory.waste.awaitingApproval", { until: new Date(approval.expiresAtUtc).toLocaleString() })}
          </div>
        )}
        {status === "Draft" && approval?.status === "Rejected" && (
          <div role="status" className="rounded-lg border border-danger bg-danger-soft px-3 py-2 text-sm text-danger">{t("inventory.waste.rejected")}</div>
        )}
        {editable ? (
          <WasteEditor value={value} onChange={setDraft} options={optionsQuery.data} disabled={save.isPending || post.isPending} />
        ) : (
          <FieldGrid
            fields={[
              { id: "location", label: t("inventory.overview.location"), value: location },
              { id: "created", label: t("inventory.phase1.col.created"), value: new Date(document.createdAtUtc).toLocaleString() },
              { id: "posted", label: t("inventory.phase1.col.posted"), value: document.postedAtUtc ? new Date(document.postedAtUtc).toLocaleString() : "—" },
              { id: "note", label: t("inventory.phase1.col.note"), wide: true, value: document.note || "—" },
            ]}
          />
        )}
        {draft && <p className="text-xs text-warning">{t("inventory.waste.unsaved")}</p>}
        {document.lines.length > 0 && !draft && (
          <>
            <h3 className="text-sm font-bold text-ink">{status === "Posted" ? t("inventory.waste.tookTitle") : t("inventory.waste.takesTitle")}</h3>
            <WasteLinesView document={document} currencyCode={currencyCode} />
          </>
        )}
        {document.showsValues && document.lines.length > 0 && !draft && (
          <div className="flex justify-end">
            <TotalsSummary
              rows={[]}
              total={{ label: status === "Posted" ? t("inventory.waste.total") : t("inventory.waste.estimatedTotal"), value: <span className="kit-num" dir="ltr">{num(document.totalValue)} {currencyCode}</span> }}
            />
          </div>
        )}
        {document.costMissing && !draft && <p className="text-xs text-warning">{t("inventory.waste.costMissing")}</p>}
      </FormSheet>
    </div>
  );
}
