import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Ban, CheckCheck, ClipboardCheck, ClipboardList, Play, Plus, RotateCcw, Smartphone, ThumbsDown, ThumbsUp, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "../../../i18n/I18nContext";
import {
  BlockState, Button, ControlPanel, FieldGrid, FieldInput, FillBody, FillPage, FormHeader, FormSheet, ListView, SmartButtons, StatusBadge, StatusBar,
  TotalsSummary, formatNumber, groupRows, statusTone,
} from "../../../shared/components/kit";
import { CLASSIFICATIONS } from "../api/inventoryPhase0Api";
import { COUNT_STATUSES, inventoryCountsApi, useCategories, useCount, useCountLine, useCountMutation, useCountOptions, useCounts } from "../api/inventoryCountsApi";
import { InventoryModal } from "./InventoryModal";
import { countSheetPath } from "../utils/inventoryCounts";

const STATUS_TONES = { Draft: "neutral", InProgress: "info", Review: "warning", Posted: "success", Cancelled: "danger" };
const STAGES = ["Draft", "InProgress", "Review", "Posted"];
const SELECT = "h-8 rounded-md border border-line bg-canvas px-2 text-sm text-ink disabled:opacity-50";
const num = (value, digits = 2) => (value === null || value === undefined ? "—" : formatNumber(Number(value), digits));
const qty = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), Number.isInteger(Number(value)) ? 0 : 3));
const apiError = (error, t) => {
  const code = error?.response?.data?.errors?.[0]?.code;
  const key = code ? `inventory.counts.errors.${code}` : "";
  const message = key ? t(key) : "";
  return message && message !== key ? message : error?.response?.data?.errors?.[0]?.message || t("inventory.phase1.error");
};

// Stock counts of the branch, newest first: filter by status, group by status or location.
export function InventoryCountList({ companyId, branchId, canCount, onOpen }) {
  const { t } = useI18n();
  const [status, setStatus] = useState("");
  const [groupBy, setGroupBy] = useState("");
  const [search, setSearch] = useState("");
  const countsQuery = useCounts(companyId, branchId, status);
  const optionsQuery = useCountOptions(companyId, branchId);
  const locations = optionsQuery.data?.locations ?? [];
  const locationName = (id) => locations.find((location) => location.inventoryLocationId === id)?.name || "";
  const rows = (countsQuery.data ?? []).filter((row) => {
    const text = search.trim().toLowerCase();
    return !text || `cnt-${row.number} ${row.note || ""} ${locationName(row.inventoryLocationId)}`.toLowerCase().includes(text);
  });

  const columns = [
    { key: "number", header: t("inventory.phase1.col.number"), render: (row) => <span className="kit-num font-bold" dir="ltr">CNT-{row.number}</span> },
    { key: "location", header: t("inventory.overview.location"), render: (row) => locationName(row.inventoryLocationId) },
    { key: "scope", header: t("inventory.counts.scope"), render: (row) => t(`inventory.counts.scopes.${row.scope}`) },
    { key: "blind", header: t("inventory.counts.blind"), render: (row) => (row.isBlind ? t("inventory.common.yes") : "") },
    { key: "progress", header: t("inventory.counts.progress"), type: "number", value: (row) => row.countedCount, render: (row) => <span className="kit-num" dir="ltr">{row.countedCount} / {row.lineCount}</span> },
    { key: "note", header: t("inventory.phase1.col.note"), render: (row) => <span className="text-muted">{row.note || ""}</span> },
    { key: "created", header: t("inventory.phase1.col.created"), render: (row) => new Date(row.createdAtUtc).toLocaleDateString() },
    { key: "posted", header: t("inventory.phase1.col.posted"), render: (row) => (row.postedAtUtc ? new Date(row.postedAtUtc).toLocaleDateString() : "") },
    { key: "status", header: t("inventory.phase1.col.status"), render: (row) => <StatusBadge tone={statusTone(row.status, STATUS_TONES)}>{t(`inventory.counts.status.${row.status}`)}</StatusBadge> },
  ];
  const groups = groupBy
    ? groupRows(rows, (row) => (groupBy === "status" ? row.status : row.inventoryLocationId), (key) =>
        groupBy === "status" ? t(`inventory.counts.status.${key}`) : locationName(key))
    : undefined;

  return (
    <FillPage className="space-y-3">
      <ControlPanel
        breadcrumbs={[{ label: t("nav.inventory") }, { label: t("inventory.tabs.counts") }]}
        actions={
          canCount && (
            <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => onOpen("new")}>
              {t("inventory.counts.new")}
            </Button>
          )
        }
        search={{
          value: search,
          onChange: setSearch,
          placeholder: t("inventory.counts.searchPlaceholder"),
          facets: [
            ...(status ? [{ id: "status", kind: "filter", label: t(`inventory.counts.status.${status}`) }] : []),
            ...(groupBy ? [{ id: "group", kind: "groupBy", label: t(`inventory.counts.groupBy.${groupBy}`) }] : []),
          ],
          onRemoveFacet: (id) => (id === "status" ? setStatus("") : setGroupBy("")),
          filters: { options: COUNT_STATUSES.map((id) => ({ id, label: t(`inventory.counts.status.${id}`), active: status === id })), onToggle: (id) => setStatus((current) => (current === id ? "" : id)) },
          groupBy: { options: ["status", "location"].map((id) => ({ id, label: t(`inventory.counts.groupBy.${id}`), active: groupBy === id })), onToggle: (id) => setGroupBy((current) => (current === id ? "" : id)) },
        }}
      />
      <p className="text-sm text-muted">{t("inventory.counts.intro")}</p>
      <FillBody>
        <ListView
          fill
          columns={columns}
          rows={groups ? undefined : rows}
          groups={groups}
          getRowKey={(row) => row.id}
          onRowClick={(row) => onOpen(row.id)}
          status={countsQuery.isLoading ? "loading" : countsQuery.isError ? "error" : "ready"}
          emptyTitle={t("inventory.counts.emptyTitle")}
          emptyMessage={t("inventory.counts.emptyMessage")}
        />
      </FillBody>
    </FillPage>
  );
}

// The scope editor of a draft (and of a new count): location, scope with its classification / category / picked items, blind.
function CountScopeEditor({ value, onChange, options, categories, disabled, isNew }) {
  const { t } = useI18n();
  const [itemSearch, setItemSearch] = useState("");
  const set = (patch) => onChange({ ...value, ...patch });
  const picked = new Set(value.inventoryItemIds || []);
  const items = (options?.items ?? []).filter((item) => {
    const text = itemSearch.trim().toLowerCase();
    return !text || `${item.code} ${item.name} ${item.barcode || ""}`.toLowerCase().includes(text);
  });
  return (
    <div className="space-y-3">
      <FieldGrid
        mode="edit"
        fields={[
          {
            id: "count-location",
            label: t("inventory.overview.location"),
            value: "",
            editor: (
              <select id="count-location" className={SELECT} value={value.inventoryLocationId} disabled={disabled || !isNew} onChange={(event) => set({ inventoryLocationId: event.target.value })}>
                {(options?.locations ?? []).map((location) => (
                  <option key={location.inventoryLocationId} value={location.inventoryLocationId}>
                    {location.name}
                  </option>
                ))}
              </select>
            ),
          },
          {
            id: "count-scope",
            label: t("inventory.counts.scope"),
            value: "",
            editor: (
              <select id="count-scope" className={SELECT} value={value.scope} disabled={disabled} onChange={(event) => set({ scope: event.target.value })}>
                {["Full", "Classification", "Category", "Items"].map((scope) => (
                  <option key={scope} value={scope}>
                    {t(`inventory.counts.scopes.${scope}`)}
                  </option>
                ))}
              </select>
            ),
          },
          ...(value.scope === "Classification"
            ? [{
                id: "count-classification",
                label: t("inventory.counts.classification"),
                value: "",
                editor: (
                  <select id="count-classification" className={SELECT} value={value.classification || ""} disabled={disabled} onChange={(event) => set({ classification: event.target.value })}>
                    <option value="">{t("inventory.counts.choose")}</option>
                    {CLASSIFICATIONS.map((classification) => (
                      <option key={classification} value={classification}>
                        {t(`inventory.classification.${classification}`)}
                      </option>
                    ))}
                  </select>
                ),
              }]
            : []),
          ...(value.scope === "Category"
            ? [{
                id: "count-category",
                label: t("inventory.counts.category"),
                value: "",
                editor: (
                  <select id="count-category" className={SELECT} value={value.categoryId || ""} disabled={disabled} onChange={(event) => set({ categoryId: event.target.value })}>
                    <option value="">{t("inventory.counts.choose")}</option>
                    {(categories ?? []).filter((category) => category.status === "Active").map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                ),
              }]
            : []),
          {
            id: "count-blind",
            label: t("inventory.counts.blind"),
            value: "",
            editor: (
              <label className="flex items-center gap-2 text-sm text-ink">
                <input id="count-blind" type="checkbox" checked={value.isBlind} disabled={disabled} onChange={(event) => set({ isBlind: event.target.checked })} />
                {t("inventory.counts.blindHint")}
              </label>
            ),
          },
          {
            id: "count-note",
            label: t("inventory.phase1.col.note"),
            wide: true,
            value: "",
            editor: <FieldInput id="count-note" value={value.note || ""} maxLength={500} disabled={disabled} onChange={(event) => set({ note: event.target.value })} />,
          },
        ]}
      />
      {value.scope === "Items" && (
        <div className="kit-frame space-y-2 border border-line p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold text-ink">{t("inventory.counts.pickedItems", { count: picked.size })}</span>
            <FieldInput value={itemSearch} onChange={(event) => setItemSearch(event.target.value)} placeholder={t("inventory.counts.searchItems")} aria-label={t("inventory.counts.searchItems")} className="w-56" />
          </div>
          <div className="grid max-h-64 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
            {items.map((item) => (
              <label key={item.inventoryItemId} className="flex items-center gap-2 rounded px-1 py-0.5 text-sm text-ink hover:bg-hover">
                <input
                  type="checkbox"
                  checked={picked.has(item.inventoryItemId)}
                  disabled={disabled}
                  onChange={(event) => {
                    const next = new Set(picked);
                    if (event.target.checked) next.add(item.inventoryItemId);
                    else next.delete(item.inventoryItemId);
                    set({ inventoryItemIds: [...next] });
                  }}
                />
                <span className="text-muted">{item.code}</span>
                <span className="truncate">{item.name}</span>
                <span className="text-xs text-subtle">({item.unitSymbol})</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const fromDocument = (document) => ({
  inventoryLocationId: document.inventoryLocationId,
  scope: document.scope,
  classification: document.scopeClassification,
  categoryId: document.scopeCategoryId,
  inventoryItemIds: document.scope === "Items" ? document.lines.map((line) => line.inventoryItemId) : [],
  isBlind: document.isBlind,
  note: document.note || "",
});

// A new count: the scope editor and Create (as a draft).
export function InventoryCountCreate({ companyId, branchId, onCreated, onBack }) {
  const { t } = useI18n();
  const optionsQuery = useCountOptions(companyId, branchId);
  const categoriesQuery = useCategories(companyId);
  const locations = optionsQuery.data?.locations ?? [];
  const defaultLocation = locations.find((location) => location.isDefault)?.inventoryLocationId || locations[0]?.inventoryLocationId || "";
  const [value, setValue] = useState(null);
  const current = value ?? { inventoryLocationId: defaultLocation, scope: "Full", classification: null, categoryId: null, inventoryItemIds: [], isBlind: false, note: "" };
  const create = useCountMutation(companyId, branchId, (body) => inventoryCountsApi.create(companyId, branchId, body));
  const submit = () =>
    create.mutate(
      { ...current, inventoryLocationId: current.inventoryLocationId || defaultLocation },
      { onSuccess: (document) => onCreated(document.id), onError: (error) => toast.error(apiError(error, t)) },
    );
  return (
    <div className="space-y-3">
      <ControlPanel breadcrumbs={[{ label: t("nav.inventory") }, { label: t("inventory.tabs.counts"), onClick: onBack }, { label: t("inventory.counts.new") }]} />
      <BlockState status={optionsQuery.isLoading ? "loading" : optionsQuery.isError ? "error" : "ready"} errorMessage={t("inventory.phase1.loadError")}>
        <FormHeader
          actions={
            <>
              <Button size="sm" variant="primary" loading={create.isPending} disabled={!current.inventoryLocationId && !defaultLocation} onClick={submit}>
                {t("inventory.counts.create")}
              </Button>
              <Button size="sm" variant="link" onClick={onBack}>
                {t("inventory.phase1.cancel")}
              </Button>
            </>
          }
          status={<StatusBar stages={STAGES.map((id) => ({ id, label: t(`inventory.counts.status.${id}`) }))} current="Draft" label={t("inventory.phase1.col.status")} />}
        />
        <FormSheet eyebrow={t("inventory.counts.document")} title={t("inventory.counts.new")}>
          <CountScopeEditor value={current} onChange={setValue} options={optionsQuery.data} categories={categoriesQuery.data} disabled={create.isPending} isNew />
        </FormSheet>
      </BlockState>
    </div>
  );
}

// One count: status bar Draft -> In progress -> Review -> Posted, the actions each status allows the user, the lines with the
// variance (when the user may see it), totals, the uncounted-lines confirmation and the approval.
export function InventoryCountForm({ companyId, branchId, documentId, canCount, canAdjust, canConfigure, currencyCode = "", onBack }) {
  const { t } = useI18n();
  const query = useCount(companyId, branchId, documentId);
  const document = query.data;
  const optionsQuery = useCountOptions(companyId, branchId);
  const categoriesQuery = useCategories(companyId);
  const [draft, setDraft] = useState(null);
  const [confirmUncounted, setConfirmUncounted] = useState(false);
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const scope = draft ?? (document ? fromDocument(document) : null);

  const onError = (error) => toast.error(apiError(error, t));
  const save = useCountMutation(companyId, branchId, (body) => inventoryCountsApi.update(companyId, branchId, documentId, body));
  const start = useCountMutation(companyId, branchId, async () => {
    if (draft) await inventoryCountsApi.update(companyId, branchId, documentId, draft);
    return inventoryCountsApi.start(companyId, branchId, documentId);
  });
  const restZero = useCountMutation(companyId, branchId, () => inventoryCountsApi.countRestAsZero(companyId, branchId, documentId));
  const ready = useCountMutation(companyId, branchId, () => inventoryCountsApi.ready(companyId, branchId, documentId));
  const reopen = useCountMutation(companyId, branchId, () => inventoryCountsApi.reopen(companyId, branchId, documentId));
  const cancel = useCountMutation(companyId, branchId, () => inventoryCountsApi.cancel(companyId, branchId, documentId));
  const post = useCountMutation(companyId, branchId, (acceptUncounted) => inventoryCountsApi.post(companyId, branchId, documentId, acceptUncounted));
  const approve = useCountMutation(companyId, branchId, () => inventoryCountsApi.approve(companyId, branchId, documentId));
  const reject = useCountMutation(companyId, branchId, () => inventoryCountsApi.reject(companyId, branchId, documentId));
  const countLine = useCountLine(companyId, branchId, documentId);

  const locationName = (optionsQuery.data?.locations ?? []).find((location) => location.inventoryLocationId === document?.inventoryLocationId)?.name || "";
  const categoryName = (categoriesQuery.data ?? []).find((category) => category.id === document?.scopeCategoryId)?.name || "";
  const uncounted = useMemo(() => (document?.lines ?? []).filter((line) => line.countedQuantity === null), [document]);
  const lines = useMemo(() => (document?.lines ?? []).filter((line) => !onlyFlagged || line.isOverThreshold), [document, onlyFlagged]);

  const doPost = (acceptUncounted) =>
    post.mutate(acceptUncounted, {
      onSuccess: (outcome) => {
        setConfirmUncounted(false);
        if (outcome.outcome === "ApprovalRequired") toast.warning(t("inventory.counts.approvalRequired"));
        else toast.success(t("inventory.counts.postedToast"));
      },
      onError,
    });
  const askPost = () => (uncounted.length > 0 ? setConfirmUncounted(true) : window.confirm(t("inventory.counts.postConfirm")) && doPost(false));
  const confirmThen = (message, mutation, success) => () => {
    if (message && !window.confirm(message)) return;
    mutation.mutate(undefined, { onSuccess: (result) => success && toast.success(success(result)), onError });
  };

  if (!document)
    return (
      <div className="space-y-3">
        <ControlPanel breadcrumbs={[{ label: t("nav.inventory") }, { label: t("inventory.tabs.counts"), onClick: onBack }, { label: "…" }]} />
        <BlockState status={query.isLoading ? "loading" : "error"} errorMessage={t("inventory.phase1.loadError")} />
      </div>
    );

  const status = document.status;
  const approval = document.approval;
  const pending = approval?.status === "Pending";
  const editingLines = status === "InProgress" && canCount;
  const columns = [
    { key: "code", header: t("inventory.stock.col.code"), render: (line) => <span className="text-muted">{line.code}</span> },
    {
      key: "name",
      header: t("inventory.stock.col.item"),
      render: (line) => (
        <span className="flex items-center gap-1.5 font-bold">
          {line.isOverThreshold && <TriangleAlert size={13} className="shrink-0 text-warning" aria-label={t("inventory.counts.overThreshold")} />}
          {line.name}
        </span>
      ),
    },
    { key: "unit", header: t("inventory.counts.unit"), render: (line) => <span className="text-muted">{line.unitSymbol}</span> },
    ...(document.showsSystemQuantities
      ? [
          { key: "snapshot", header: t("inventory.counts.snapshot"), type: "number", fractionDigits: 3, value: (line) => line.snapshotQuantity },
          { key: "expected", header: t("inventory.counts.expected"), type: "number", fractionDigits: 3, value: (line) => line.expectedQuantity },
        ]
      : []),
    {
      key: "counted",
      header: t("inventory.counts.counted"),
      render: (line) =>
        editingLines ? (
          <FieldInput
            type="number"
            min="0"
            step={line.allowsFractionalQuantity ? "0.001" : "1"}
            inputMode="decimal"
            dir="ltr"
            defaultValue={line.countedQuantity ?? ""}
            aria-label={`${t("inventory.counts.counted")} ${line.name}`}
            onClick={(event) => event.stopPropagation()}
            onBlur={(event) => {
              const raw = event.target.value.trim();
              if (raw === "" || Number(raw) === line.countedQuantity) return;
              countLine.mutate({ inventoryItemId: line.inventoryItemId, countedQuantity: Number(raw) }, { onError });
            }}
            className="w-24 text-end"
          />
        ) : line.countedQuantity === null ? (
          <StatusBadge tone="warning">{t("inventory.counts.notCounted")}</StatusBadge>
        ) : (
          <span className="kit-num" dir="ltr">{qty(line.countedQuantity)}</span>
        ),
    },
    ...(document.showsSystemQuantities
      ? [
          {
            key: "variance",
            header: t("inventory.counts.variance"),
            render: (line) => (
              <span className={`kit-num ${line.varianceQuantity < 0 ? "text-danger" : line.varianceQuantity > 0 ? "text-success" : ""}`} dir="ltr">
                {line.varianceQuantity === null ? "—" : `${line.varianceQuantity > 0 ? "+" : ""}${qty(line.varianceQuantity)}`}
              </span>
            ),
          },
          { key: "percent", header: "%", type: "number", fractionDigits: 2, value: (line) => line.variancePercent },
        ]
      : []),
    ...(document.showsValues
      ? [
          { key: "cost", header: t("inventory.counts.avgCost"), type: "currency", fractionDigits: 4, value: (line) => line.unitCost },
          { key: "value", header: t("inventory.counts.varianceValue"), type: "currency", value: (line) => line.varianceValue },
        ]
      : []),
    { key: "countedAt", header: t("inventory.counts.countedAt"), render: (line) => (line.countedAtUtc ? new Date(line.countedAtUtc).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "") },
  ];

  const actions = (
    <>
      {status === "Draft" && canCount && (
        <>
          <Button size="sm" variant="primary" icon={<Play size={14} />} loading={start.isPending} onClick={() => start.mutate(undefined, { onSuccess: () => setDraft(null), onError })}>
            {t("inventory.counts.start")}
          </Button>
          <Button size="sm" disabled={!draft} loading={save.isPending} onClick={() => save.mutate(draft, { onSuccess: () => { setDraft(null); toast.success(t("inventory.phase1.saved")); }, onError })}>
            {t("inventory.phase1.save")}
          </Button>
        </>
      )}
      {status === "InProgress" && canCount && (
        <>
          <Link to={countSheetPath(documentId)} className="kit-focus inline-flex h-7 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-bold text-white">
            <Smartphone size={14} />
            {t("inventory.counts.openSheet")}
          </Link>
          <Button size="sm" icon={<CheckCheck size={14} />} loading={ready.isPending} disabled={document.countedCount === 0} onClick={confirmThen(null, ready, () => t("inventory.counts.readyToast"))}>
            {t("inventory.counts.ready")}
          </Button>
          <Button size="sm" variant="link" disabled={uncounted.length === 0} loading={restZero.isPending} onClick={confirmThen(t("inventory.counts.restZeroConfirm", { count: uncounted.length }), restZero)}>
            {t("inventory.counts.restZero")}
          </Button>
        </>
      )}
      {status === "Review" && canAdjust && (
        <>
          <Button size="sm" variant="primary" icon={<ClipboardCheck size={14} />} loading={post.isPending} disabled={pending} onClick={askPost}>
            {t("inventory.phase1.post")}
          </Button>
          <Button size="sm" icon={<RotateCcw size={14} />} loading={reopen.isPending} onClick={confirmThen(t("inventory.counts.reopenConfirm"), reopen)}>
            {t("inventory.counts.reopen")}
          </Button>
        </>
      )}
      {status === "Review" && pending && canConfigure && (
        <>
          <Button size="sm" variant="primary" icon={<ThumbsUp size={14} />} loading={approve.isPending} onClick={confirmThen(t("inventory.counts.approveConfirm"), approve, () => t("inventory.counts.postedToast"))}>
            {t("inventory.counts.approve")}
          </Button>
          <Button size="sm" icon={<ThumbsDown size={14} />} loading={reject.isPending} onClick={confirmThen(t("inventory.counts.rejectConfirm"), reject)}>
            {t("inventory.counts.reject")}
          </Button>
        </>
      )}
      {((status === "Draft" && canCount) || (["InProgress", "Review"].includes(status) && canAdjust)) && (
        <Button size="sm" variant="link" icon={<Ban size={14} />} loading={cancel.isPending} onClick={confirmThen(t("inventory.counts.cancelConfirm"), cancel)}>
          {t("inventory.counts.cancel")}
        </Button>
      )}
    </>
  );

  return (
    <div className="space-y-3">
      <ControlPanel breadcrumbs={[{ label: t("nav.inventory") }, { label: t("inventory.tabs.counts"), onClick: onBack }, { label: `CNT-${document.number}` }]} />
      <FormHeader
        actions={actions}
        status={
          status === "Cancelled" ? (
            <StatusBadge tone="danger">{t("inventory.counts.status.Cancelled")}</StatusBadge>
          ) : (
            <StatusBar stages={STAGES.map((id) => ({ id, label: t(`inventory.counts.status.${id}`) }))} current={status} label={t("inventory.phase1.col.status")} />
          )
        }
      />
      <FormSheet eyebrow={t("inventory.counts.document")} title={<span className="kit-num" dir="ltr">CNT-{document.number}</span>}>
        <SmartButtons
          items={[
            { id: "lines", label: t("inventory.phase1.col.lines"), count: document.lineCount, icon: ClipboardList },
            { id: "counted", label: t("inventory.counts.countedLines"), count: `${document.countedCount} / ${document.lineCount}`, icon: CheckCheck },
            ...(document.showsSystemQuantities
              ? [{ id: "flagged", label: t("inventory.counts.overThresholdLines"), count: document.overThresholdCount, icon: TriangleAlert, onClick: () => setOnlyFlagged((value) => !value) }]
              : []),
          ]}
        />
        {pending && (
          <div role="status" className="rounded-lg border border-warning bg-warning-soft px-3 py-2 text-sm text-warning">
            {t("inventory.counts.awaitingApproval", { until: new Date(approval.expiresAtUtc).toLocaleString() })}
          </div>
        )}
        {approval?.status === "Rejected" && status === "Review" && (
          <div role="status" className="rounded-lg border border-danger bg-danger-soft px-3 py-2 text-sm text-danger">{t("inventory.counts.rejected")}</div>
        )}
        {document.isBlind && !document.showsSystemQuantities && (
          <div className="rounded-lg border border-line bg-raised px-3 py-2 text-sm text-muted">{t("inventory.counts.blindNotice")}</div>
        )}
        {status === "Draft" && canCount ? (
          <CountScopeEditor value={scope} onChange={setDraft} options={optionsQuery.data} categories={categoriesQuery.data} disabled={save.isPending || start.isPending} />
        ) : (
          <FieldGrid
            fields={[
              { id: "location", label: t("inventory.overview.location"), value: locationName },
              {
                id: "scope",
                label: t("inventory.counts.scope"),
                value: `${t(`inventory.counts.scopes.${document.scope}`)}${document.scopeClassification ? ` — ${t(`inventory.classification.${document.scopeClassification}`)}` : ""}${categoryName ? ` — ${categoryName}` : ""}`,
              },
              { id: "blind", label: t("inventory.counts.blind"), value: document.isBlind ? t("inventory.common.yes") : t("inventory.common.no") },
              { id: "started", label: t("inventory.counts.started"), value: document.startedAtUtc ? new Date(document.startedAtUtc).toLocaleString() : "—" },
              { id: "posted", label: t("inventory.phase1.col.posted"), value: document.postedAtUtc ? new Date(document.postedAtUtc).toLocaleString() : "—" },
              ...(document.postedUncountedLineCount ? [{ id: "skipped", label: t("inventory.counts.skipped"), value: document.postedUncountedLineCount }] : []),
              { id: "note", label: t("inventory.phase1.col.note"), wide: true, value: document.note || "—" },
            ]}
          />
        )}
        {document.lineCount > 0 && (
          <>
            {onlyFlagged && (
              <button type="button" className="text-sm font-bold text-accent" onClick={() => setOnlyFlagged(false)}>
                {t("inventory.counts.showAll")}
              </button>
            )}
            <ListView
              columns={columns}
              rows={lines}
              getRowKey={(line) => line.inventoryItemId}
              getRowClassName={(line) => (line.isOverThreshold ? "bg-warning-soft" : undefined)}
              emptyTitle={t("inventory.counts.noLines")}
              emptyMessage=""
            />
          </>
        )}
        {document.showsValues && document.countedCount > 0 && (
          <div className="flex justify-end">
            <TotalsSummary
              rows={[
                { id: "gain", label: t("inventory.counts.gain"), value: <span className="kit-num text-success" dir="ltr">{num(document.totalGainValue)} {currencyCode}</span> },
                { id: "loss", label: t("inventory.counts.loss"), value: <span className="kit-num text-danger" dir="ltr">{num(document.totalLossValue)} {currencyCode}</span> },
              ]}
              total={{ label: t("inventory.counts.netVariance"), value: <span className="kit-num" dir="ltr">{num(document.totalVarianceValue)} {currencyCode}</span> }}
            />
          </div>
        )}
        {document.showsSystemQuantities && status === "Review" && (
          <p className="text-xs text-subtle">{t("inventory.counts.thresholdNote", { percent: document.variancePercentThreshold, value: document.varianceValueThreshold })}</p>
        )}
      </FormSheet>

      {confirmUncounted && (
        <InventoryModal title={t("inventory.counts.uncountedTitle", { count: uncounted.length })} onClose={() => setConfirmUncounted(false)} size="lg">
          <p className="mb-3 text-sm text-muted">{t("inventory.counts.uncountedMessage")}</p>
          <ul className="kit-frame mb-4 max-h-72 divide-y divide-line overflow-y-auto border border-line text-sm" aria-label={t("inventory.counts.uncountedTitle", { count: uncounted.length })}>
            {uncounted.map((line) => (
              <li key={line.inventoryItemId} className="flex items-center justify-between gap-3 px-3 py-1.5">
                <span>
                  <span className="text-muted">{line.code}</span> <span className="font-bold text-ink">{line.name}</span>
                </span>
                <span className="kit-num text-muted" dir="ltr">
                  {t("inventory.counts.systemQty")}: {qty(line.snapshotQuantity)} {line.unitSymbol}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap justify-end gap-2">
            <Button size="sm" variant="link" onClick={() => setConfirmUncounted(false)}>
              {t("inventory.phase1.cancel")}
            </Button>
            <Button size="sm" variant="primary" loading={post.isPending} onClick={() => doPost(true)}>
              {t("inventory.counts.postSkipping", { count: uncounted.length })}
            </Button>
          </div>
        </InventoryModal>
      )}
    </div>
  );
}
