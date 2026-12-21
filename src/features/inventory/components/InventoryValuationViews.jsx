import { useMemo, useState } from "react";
import { Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "../../../i18n/I18nContext";
import {
  BlockState, Button, ControlPanel, FieldGrid, FieldInput, FillBody, FillPage, FormHeader, FormSheet, ListView, StatusBadge, StatusBar,
  TotalsSummary, formatNumber, statusTone,
} from "../../../shared/components/kit";
import { useInventoryLocations } from "../hooks/useInventory";
import { inventoryPhase1Api, useValuation, useValuationMutation, useValuations } from "../api/inventoryPhase1Api";

const STATUS_TONES = { Posted: "success", Draft: "neutral" };
const num = (value, digits = 2) => (value === null || value === undefined ? "—" : formatNumber(Number(value), digits));
const apiError = (error, t) => {
  const code = error?.response?.data?.errors?.[0]?.code;
  const key = code ? `inventory.phase1.errors.${code}` : "";
  const message = key ? t(key) : "";
  return message && message !== key ? message : t("inventory.phase1.error");
};

// Opening valuation (and later revaluations): the list of documents of the branch, newest first.
export function InventoryValuationList({ companyId, branchId, canAdjust, onOpen }) {
  const { t } = useI18n();
  const valuationsQuery = useValuations(companyId, branchId);
  const locationsQuery = useInventoryLocations(companyId, branchId, {}, true);
  const [locationId, setLocationId] = useState("");
  const locations = locationsQuery.data || [];
  const defaultLocationId = locations.find((location) => location.isDefault)?.inventoryLocationId || locations[0]?.inventoryLocationId || "";
  const locationName = (id) => locations.find((location) => location.inventoryLocationId === id)?.name || "";

  const create = useValuationMutation(companyId, branchId, (inventoryLocationId) =>
    inventoryPhase1Api.createValuation(companyId, branchId, { inventoryLocationId, fillWithUncostedItems: true }),
  );
  const startNew = () =>
    create.mutate(locationId || defaultLocationId, {
      onSuccess: (document) => onOpen(document.id),
      onError: (error) => toast.error(apiError(error, t)),
    });

  const columns = [
    { key: "number", header: t("inventory.phase1.col.number"), render: (row) => <span className="kit-num font-bold" dir="ltr">VAL-{row.number}</span> },
    { key: "location", header: t("inventory.overview.location"), render: (row) => locationName(row.inventoryLocationId) },
    { key: "note", header: t("inventory.phase1.col.note"), render: (row) => <span className="text-muted">{row.note || ""}</span> },
    { key: "lines", header: t("inventory.phase1.col.lines"), type: "number", value: (row) => row.lineCount },
    { key: "created", header: t("inventory.phase1.col.created"), render: (row) => new Date(row.createdAtUtc).toLocaleDateString() },
    { key: "posted", header: t("inventory.phase1.col.posted"), render: (row) => (row.postedAtUtc ? new Date(row.postedAtUtc).toLocaleDateString() : "") },
    {
      key: "status",
      header: t("inventory.phase1.col.status"),
      render: (row) => <StatusBadge tone={statusTone(row.status, STATUS_TONES)}>{t(`inventory.phase1.status.${row.status}`)}</StatusBadge>,
    },
  ];

  return (
    <FillPage className="space-y-3">
      <ControlPanel
        breadcrumbs={[{ label: t("nav.inventory") }, { label: t("inventory.tabs.valuation") }]}
        actions={
          canAdjust && (
            <span className="flex items-center gap-2">
              {locations.length > 1 && (
                <select
                  value={locationId || defaultLocationId}
                  onChange={(event) => setLocationId(event.target.value)}
                  aria-label={t("inventory.overview.location")}
                  className="h-7 rounded-md border border-line bg-canvas px-2 text-xs text-ink"
                >
                  {locations.map((location) => (
                    <option key={location.inventoryLocationId} value={location.inventoryLocationId}>
                      {location.name}
                    </option>
                  ))}
                </select>
              )}
              <Button variant="primary" size="sm" icon={<Plus size={14} />} loading={create.isPending} disabled={!defaultLocationId} onClick={startNew}>
                {t("inventory.phase1.newValuation")}
              </Button>
            </span>
          )
        }
      />
      <p className="text-sm text-muted">{t("inventory.phase1.valuationIntro")}</p>
      <FillBody>
        <ListView
          fill
          columns={columns}
          rows={valuationsQuery.data ?? []}
          getRowKey={(row) => row.id}
          onRowClick={(row) => onOpen(row.id)}
          status={valuationsQuery.isLoading ? "loading" : valuationsQuery.isError ? "error" : "ready"}
          emptyTitle={t("inventory.phase1.noValuationsTitle")}
          emptyMessage={t("inventory.phase1.noValuationsMessage")}
        />
      </FillBody>
    </FillPage>
  );
}

// One valuation document: status bar Draft -> Posted, editable unit costs with where each suggestion came from, totals.
export function InventoryValuationForm({ companyId, branchId, documentId, canAdjust, currencyCode = "", onBack }) {
  const { t } = useI18n();
  const query = useValuation(companyId, branchId, documentId);
  const document = query.data;
  const isDraft = document?.status === "Draft";
  const editable = isDraft && canAdjust;
  // Only what the user typed lives here (cleared after each save); everything else shows the server's document.
  const [edits, setEdits] = useState({});
  const [noteEdit, setNoteEdit] = useState(null);
  const costs = useMemo(
    () => Object.fromEntries((document?.lines ?? []).map((line) => [line.inventoryItemId, edits[line.inventoryItemId] ?? line.unitCost ?? ""])),
    [document, edits],
  );
  const note = noteEdit ?? (document?.note || "");
  const setCosts = (update) => setEdits((current) => ({ ...current, ...update(costs) }));
  const setNote = setNoteEdit;
  const resetEdits = () => {
    setEdits({});
    setNoteEdit(null);
  };

  const dirtyLines = useMemo(
    () =>
      (document?.lines ?? [])
        .filter((line) => String(costs[line.inventoryItemId] ?? "") !== String(line.unitCost ?? ""))
        .map((line) => {
          const raw = String(costs[line.inventoryItemId] ?? "").trim();
          return { inventoryItemId: line.inventoryItemId, unitCost: raw === "" ? null : Number(raw), source: "Manual" };
        }),
    [document, costs],
  );
  const noteChanged = document && note !== (document.note || "");
  const invalid = dirtyLines.some((line) => line.unitCost !== null && (!Number.isFinite(line.unitCost) || line.unitCost < 0));

  const onError = (error) => toast.error(apiError(error, t));
  const done = (message) => () => {
    resetEdits();
    if (message) toast.success(message);
  };
  const save = useValuationMutation(companyId, branchId, (body) => inventoryPhase1Api.saveValuation(companyId, branchId, documentId, body));
  const suggest = useValuationMutation(companyId, branchId, () => inventoryPhase1Api.suggestValuation(companyId, branchId, documentId));
  const post = useValuationMutation(companyId, branchId, async () => {
    if (dirtyLines.length || noteChanged) await inventoryPhase1Api.saveValuation(companyId, branchId, documentId, { lines: dirtyLines, note });
    return inventoryPhase1Api.postValuation(companyId, branchId, documentId);
  });

  // "Suggest costs" always answers: how many empty lines got a cost, and how many still need one typed (those rows are
  // highlighted until filled). The server fills only lines without a cost, from the last purchase receipt, else the standard cost.
  const [suggestion, setSuggestion] = useState(null);
  const suggestCosts = () => {
    const emptyBefore = new Set((document?.lines ?? []).filter((line) => line.unitCost === null || line.unitCost === undefined).map((line) => line.inventoryItemId));
    suggest.mutate(undefined, {
      onError,
      onSuccess: (updated) => {
        const after = updated?.lines ?? [];
        const suggested = after.filter((line) => emptyBefore.has(line.inventoryItemId) && line.unitCost !== null && line.unitCost !== undefined).length;
        const remaining = after.filter((line) => line.unitCost === null || line.unitCost === undefined).length;
        const message =
          emptyBefore.size === 0
            ? t("inventory.phase1.suggestNothingMissing")
            : suggested === 0
              ? t("inventory.phase1.suggestNone", { missing: remaining })
              : remaining === 0
                ? t("inventory.phase1.suggestDone", { count: suggested })
                : t("inventory.phase1.suggestPartial", { count: suggested, missing: remaining });
        setSuggestion({ message, warn: remaining > 0 });
        if (remaining > 0) toast.warning(message);
        else toast.success(message);
      },
    });
  };
  const isEmptyCost = (line) => String(costs[line.inventoryItemId] ?? "").trim() === "";

  const saveChanges = () =>
    save.mutate({ lines: dirtyLines, note: noteChanged ? note : undefined }, { onSuccess: done(t("inventory.phase1.saved")), onError });
  const removeLine = (itemId) => save.mutate({ removeInventoryItemIds: [itemId] }, { onError });
  const postDocument = () => {
    if (!window.confirm(t("inventory.phase1.postConfirm"))) return;
    post.mutate(undefined, { onSuccess: done(t("inventory.phase1.postedToast")), onError });
  };

  const missing = (document?.lines ?? []).filter((line) => {
    const raw = String(costs[line.inventoryItemId] ?? "").trim();
    return raw === "";
  }).length;
  const liveTotal = (document?.lines ?? []).reduce((sum, line) => {
    const raw = String(costs[line.inventoryItemId] ?? "").trim();
    return raw === "" ? sum : sum + Number(line.quantity) * Number(raw);
  }, 0);

  const columns = [
    { key: "code", header: t("inventory.stock.col.code"), render: (line) => <span className="text-muted">{line.code}</span> },
    { key: "name", header: t("inventory.stock.col.item"), render: (line) => <span className="font-bold">{line.name}</span> },
    { key: "qty", header: `${t("inventory.stock.col.onHand")}`, type: "number", fractionDigits: 3, value: (line) => line.quantity },
    {
      key: "unitCost",
      header: `${t("inventory.phase1.col.unitCost")}${currencyCode ? ` (${currencyCode})` : ""}`,
      render: (line) =>
        editable ? (
          <FieldInput
            type="number"
            min="0"
            step="0.0001"
            dir="ltr"
            value={costs[line.inventoryItemId] ?? ""}
            onChange={(event) => setCosts(() => ({ [line.inventoryItemId]: event.target.value }))}
            onClick={(event) => event.stopPropagation()}
            aria-label={`${t("inventory.phase1.col.unitCost")} ${line.name}`}
            className="w-28"
          />
        ) : (
          <span className="kit-num" dir="ltr">{num(line.unitCost, 4)}</span>
        ),
    },
    {
      key: "source",
      header: t("inventory.phase1.col.source"),
      render: (line) => {
        const typed = String(costs[line.inventoryItemId] ?? "") !== String(line.unitCost ?? "");
        const source = typed ? "Manual" : line.source;
        return <StatusBadge tone={source === "None" ? "warning" : "neutral"}>{t(`inventory.phase1.source.${source}`)}</StatusBadge>;
      },
    },
    { key: "lastPurchase", header: t("inventory.phase1.lastPurchase"), type: "currency", fractionDigits: 4, value: (line) => line.lastPurchaseUnitCost },
    { key: "standard", header: t("inventory.phase1.standardCost"), type: "currency", fractionDigits: 4, value: (line) => line.standardCost },
    {
      key: "newValue",
      header: t("inventory.phase1.col.newValue"),
      type: "currency",
      value: (line) => {
        const raw = String(costs[line.inventoryItemId] ?? "").trim();
        return raw === "" ? null : Number(line.quantity) * Number(raw);
      },
    },
    ...(editable
      ? [
          {
            key: "remove",
            header: "",
            render: (line) => (
              <Button
                size="sm"
                variant="link"
                aria-label={t("inventory.phase1.removeLine")}
                title={t("inventory.phase1.removeLine")}
                icon={<Trash2 size={14} />}
                onClick={(event) => {
                  event.stopPropagation();
                  removeLine(line.inventoryItemId);
                }}
              />
            ),
          },
        ]
      : []),
  ];

  const stages = [
    { id: "Draft", label: t("inventory.phase1.status.Draft") },
    { id: "Posted", label: t("inventory.phase1.status.Posted") },
  ];

  return (
    <div className="space-y-3">
      <ControlPanel
        breadcrumbs={[
          { label: t("nav.inventory") },
          { label: t("inventory.tabs.valuation"), onClick: onBack },
          { label: document ? `VAL-${document.number}` : "…" },
        ]}
      />
      <BlockState status={query.isLoading ? "loading" : query.isError ? "error" : "ready"} errorMessage={t("inventory.phase1.loadError")}>
        {document && (
          <div>
            <FormHeader
              actions={
                editable && (
                  <>
                    <Button size="sm" variant="primary" loading={post.isPending} disabled={invalid || missing > 0 || document.lines.length === 0} onClick={postDocument}>
                      {t("inventory.phase1.post")}
                    </Button>
                    <Button size="sm" loading={save.isPending} disabled={invalid || (!dirtyLines.length && !noteChanged)} onClick={saveChanges}>
                      {t("inventory.phase1.save")}
                    </Button>
                    <Button
                      size="sm"
                      icon={<Sparkles size={14} />}
                      loading={suggest.isPending}
                      disabled={dirtyLines.length > 0}
                      title={dirtyLines.length > 0 ? t("inventory.phase1.saveFirst") : undefined}
                      onClick={suggestCosts}
                    >
                      {t("inventory.phase1.suggest")}
                    </Button>
                  </>
                )
              }
              status={<StatusBar stages={stages} current={document.status} label={t("inventory.phase1.col.status")} />}
            />
            <FormSheet eyebrow={t("inventory.phase1.valuationDocument")} title={<span className="kit-num" dir="ltr">VAL-{document.number}</span>}>
              <FieldGrid
                mode={editable ? "edit" : "read"}
                fields={[
                  { id: "created", label: t("inventory.phase1.col.created"), value: new Date(document.createdAtUtc).toLocaleString() },
                  { id: "posted", label: t("inventory.phase1.col.posted"), value: document.postedAtUtc ? new Date(document.postedAtUtc).toLocaleString() : "—" },
                  {
                    id: "note",
                    label: t("inventory.phase1.col.note"),
                    wide: true,
                    value: document.note || "—",
                    editor: <FieldInput value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} aria-label={t("inventory.phase1.col.note")} />,
                  },
                ]}
              />
              {invalid && <div className="text-sm text-danger">{t("inventory.phase1.unitCostInvalid")}</div>}
              {isDraft && suggestion && (
                <div
                  role="status"
                  className={`rounded-lg border px-3 py-2 text-sm ${suggestion.warn ? "border-warning bg-warning-soft text-warning" : "border-accent-line bg-accent-soft text-accent"}`}
                >
                  {suggestion.message}
                </div>
              )}
              {isDraft && missing > 0 && <div className="text-sm text-warning">{t("inventory.phase1.missingCosts", { count: missing })}</div>}
              <ListView
                columns={columns}
                rows={document.lines}
                getRowKey={(line) => line.inventoryItemId}
                getRowClassName={(line) => (isDraft && suggestion && isEmptyCost(line) ? "bg-warning-soft" : undefined)}
                emptyTitle={t("inventory.phase1.noLinesTitle")}
                emptyMessage={t("inventory.phase1.noLinesMessage")}
              />
              <div className="flex justify-end">
                <TotalsSummary
                  rows={[{ id: "lines", label: t("inventory.phase1.col.lines"), value: <span className="kit-num" dir="ltr">{document.lines.length}</span> }]}
                  total={{ label: t("inventory.phase1.totalValue"), value: <span className="kit-num" dir="ltr">{num(liveTotal)} {currencyCode}</span> }}
                />
              </div>
            </FormSheet>
          </div>
        )}
      </BlockState>
    </div>
  );
}
