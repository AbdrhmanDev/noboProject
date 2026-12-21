import { useState } from "react";
import { ArrowLeftRight, Ban, Clock, PackageCheck, Plus, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "../../../i18n/I18nContext";
import {
  BlockState, Button, ControlPanel, FieldGrid, FieldInput, FillBody, FillPage, FormHeader, FormSheet, ListView, SmartButtons, StatusBadge, StatusBar,
  TotalsSummary, formatNumber, groupRows, statusTone,
} from "../../../shared/components/kit";
import { SHORTAGE_REASONS, TRANSFER_STATUSES, inventoryTransfersApi, useTransfer, useTransferMutation, useTransferOptions, useTransfers } from "../api/inventoryTransfersApi";
import { toReceiveInput, toTransferInput } from "../utils/inventoryTransfers";

const STATUS_TONES = { Draft: "neutral", InTransit: "info", Received: "success", Cancelled: "danger" };
const SELECT = "h-8 rounded-md border border-line bg-canvas px-2 text-sm text-ink disabled:opacity-50";
const DIRECTIONS = ["Outgoing", "Incoming"];
const num = (value, digits = 2) => (value === null || value === undefined ? "—" : formatNumber(Number(value), digits));
const qty = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), Number.isInteger(Number(value)) ? 0 : 3));
let nextKey = 0;
const uid = () => `t${++nextKey}`;
const apiError = (error, t) => {
  const code = error?.response?.data?.errors?.[0]?.code;
  const key = code ? `inventory.transfers.errors.${code}` : "";
  const message = key ? t(key) : "";
  return message && message !== key ? message : error?.response?.data?.errors?.[0]?.message || t("inventory.phase1.error");
};
const stagesOf = (kind) => (kind === "SameBranch" ? ["Draft", "Received"] : ["Draft", "InTransit", "Received"]);

// The branch's transfers, newest first: outgoing and incoming (an incoming one shows once it is sent), filter by direction and status.
export function InventoryTransferList({ companyId, branchId, canTransfer, onOpen }) {
  const { t } = useI18n();
  const [direction, setDirection] = useState("");
  const [status, setStatus] = useState("");
  const [groupBy, setGroupBy] = useState("");
  const [search, setSearch] = useState("");
  const listQuery = useTransfers(companyId, branchId, direction, status);
  const optionsQuery = useTransferOptions(companyId, branchId);
  const names = new Map();
  (optionsQuery.data?.branches ?? []).forEach((branch) => {
    names.set(branch.branchId, branch.name);
    branch.locations.forEach((location) => names.set(location.inventoryLocationId, location.name));
  });
  const directionOf = (row) => (row.kind === "SameBranch" ? "Internal" : row.sourceBranchId === branchId ? "Outgoing" : "Incoming");
  const route = (row) =>
    row.kind === "SameBranch"
      ? `${names.get(row.sourceLocationId) || ""} → ${names.get(row.destinationLocationId) || ""}`
      : `${names.get(row.sourceBranchId) || ""} → ${names.get(row.destinationBranchId) || ""}`;
  const rows = (listQuery.data ?? []).filter((row) => {
    const text = search.trim().toLowerCase();
    return !text || `trf-${row.number} ${row.note || ""} ${route(row)}`.toLowerCase().includes(text);
  });
  const showsValues = rows.some((row) => row.sentValue !== null);
  const columns = [
    { key: "number", header: t("inventory.phase1.col.number"), render: (row) => <span className="kit-num font-bold" dir="ltr">TRF-{row.number}</span> },
    { key: "direction", header: t("inventory.transfers.direction"), render: (row) => t(`inventory.transfers.directions.${directionOf(row)}`) },
    { key: "route", header: t("inventory.transfers.route"), render: (row) => <bdi>{route(row)}</bdi> },
    { key: "lines", header: t("inventory.phase1.col.lines"), type: "number", value: (row) => row.lineCount },
    { key: "sent", header: t("inventory.transfers.sentAt"), render: (row) => (row.sentAtUtc ? new Date(row.sentAtUtc).toLocaleString() : "") },
    { key: "received", header: t("inventory.transfers.receivedAt"), render: (row) => (row.receivedAtUtc ? new Date(row.receivedAtUtc).toLocaleString() : "") },
    ...(showsValues
      ? [
          { key: "value", header: t("inventory.transfers.sentValue"), type: "currency", value: (row) => row.sentValue },
          { key: "loss", header: t("inventory.transfers.transitLoss"), type: "currency", value: (row) => row.transitLossValue },
        ]
      : []),
    { key: "status", header: t("inventory.phase1.col.status"), render: (row) => <StatusBadge tone={statusTone(row.status, STATUS_TONES)}>{t(`inventory.transfers.status.${row.status}`)}</StatusBadge> },
  ];
  const groups = groupBy
    ? groupRows(rows, (row) => (groupBy === "status" ? row.status : directionOf(row)), (key) =>
        groupBy === "status" ? t(`inventory.transfers.status.${key}`) : t(`inventory.transfers.directions.${key}`))
    : undefined;

  return (
    <FillPage className="space-y-3">
      <ControlPanel
        breadcrumbs={[{ label: t("nav.inventory") }, { label: t("inventory.tabs.transfers") }]}
        actions={
          canTransfer && (
            <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => onOpen("new")}>
              {t("inventory.transfers.new")}
            </Button>
          )
        }
        search={{
          value: search,
          onChange: setSearch,
          placeholder: t("inventory.transfers.searchPlaceholder"),
          facets: [
            ...(direction ? [{ id: "direction", kind: "filter", label: t(`inventory.transfers.directions.${direction}`) }] : []),
            ...(status ? [{ id: "status", kind: "filter", label: t(`inventory.transfers.status.${status}`) }] : []),
            ...(groupBy ? [{ id: "group", kind: "groupBy", label: t(`inventory.transfers.groupBy.${groupBy}`) }] : []),
          ],
          onRemoveFacet: (id) => (id === "direction" ? setDirection("") : id === "status" ? setStatus("") : setGroupBy("")),
          filters: {
            options: [
              ...DIRECTIONS.map((id) => ({ id: `d:${id}`, label: t(`inventory.transfers.directions.${id}`), active: direction === id })),
              ...TRANSFER_STATUSES.map((id) => ({ id: `s:${id}`, label: t(`inventory.transfers.status.${id}`), active: status === id })),
            ],
            onToggle: (id) => {
              const [kind, value] = id.split(":");
              if (kind === "d") setDirection((current) => (current === value ? "" : value));
              else setStatus((current) => (current === value ? "" : value));
            },
          },
          groupBy: { options: ["status", "direction"].map((id) => ({ id, label: t(`inventory.transfers.groupBy.${id}`), active: groupBy === id })), onToggle: (id) => setGroupBy((current) => (current === id ? "" : id)) },
        }}
      />
      <p className="text-sm text-muted">{t("inventory.transfers.intro")}</p>
      <FillBody>
        <ListView
          fill
          columns={columns}
          rows={groups ? undefined : rows}
          groups={groups}
          getRowKey={(row) => row.id}
          onRowClick={(row) => onOpen(row.id)}
          status={listQuery.isLoading ? "loading" : listQuery.isError ? "error" : "ready"}
          emptyTitle={t("inventory.transfers.emptyTitle")}
          emptyMessage={t("inventory.transfers.emptyMessage")}
        />
      </FillBody>
    </FillPage>
  );
}

const fromDocument = (document) => ({
  sourceLocationId: document.sourceLocationId,
  destinationBranchId: document.destinationBranchId,
  destinationLocationId: document.destinationLocationId,
  note: document.note || "",
  lines: document.lines.map((line) => ({ key: uid(), inventoryItemId: line.inventoryItemId, quantity: String(line.quantity) })),
});

// The draft editor: from (a location of this branch), to (any active branch of the company and one of its locations), the lines.
function TransferEditor({ value, onChange, options, branchId, available, disabled }) {
  const { t } = useI18n();
  const set = (patch) => onChange({ ...value, ...patch });
  const setLine = (key, patch) => set({ lines: value.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)) });
  const branches = options?.branches ?? [];
  const destination = branches.find((branch) => branch.branchId === value.destinationBranchId);
  const destinationLocations = (destination?.locations ?? []).filter((location) => location.inventoryLocationId !== value.sourceLocationId);
  const items = options?.items ?? [];
  const unitOf = (itemId) => items.find((item) => item.inventoryItemId === itemId)?.unitSymbol || "";
  const pickBranch = (destinationBranchId) => {
    const locations = (branches.find((branch) => branch.branchId === destinationBranchId)?.locations ?? []).filter((location) => location.inventoryLocationId !== value.sourceLocationId);
    set({ destinationBranchId, destinationLocationId: (locations.find((location) => location.isDefault) || locations[0])?.inventoryLocationId || "" });
  };

  return (
    <div className="space-y-3">
      <FieldGrid
        mode="edit"
        fields={[
          {
            id: "transfer-from",
            label: t("inventory.transfers.from"),
            value: "",
            editor: (
              <select id="transfer-from" className={SELECT} value={value.sourceLocationId} disabled={disabled} onChange={(event) => set({ sourceLocationId: event.target.value })}>
                {(options?.sourceLocations ?? []).map((location) => (
                  <option key={location.inventoryLocationId} value={location.inventoryLocationId}>
                    {location.name}
                  </option>
                ))}
              </select>
            ),
          },
          {
            id: "transfer-to-branch",
            label: t("inventory.transfers.toBranch"),
            value: "",
            editor: (
              <select id="transfer-to-branch" className={SELECT} value={value.destinationBranchId} disabled={disabled} onChange={(event) => pickBranch(event.target.value)}>
                <option value="">{t("inventory.counts.choose")}</option>
                {branches.map((branch) => (
                  <option key={branch.branchId} value={branch.branchId}>
                    {branch.branchId === branchId ? t("inventory.transfers.thisBranch", { name: branch.name }) : branch.name}
                  </option>
                ))}
              </select>
            ),
          },
          {
            id: "transfer-to-location",
            label: t("inventory.transfers.toLocation"),
            value: "",
            editor: (
              <select id="transfer-to-location" className={SELECT} value={value.destinationLocationId} disabled={disabled || !destination} onChange={(event) => set({ destinationLocationId: event.target.value })}>
                <option value="">{t("inventory.counts.choose")}</option>
                {destinationLocations.map((location) => (
                  <option key={location.inventoryLocationId} value={location.inventoryLocationId}>
                    {location.name}
                  </option>
                ))}
              </select>
            ),
          },
          {
            id: "transfer-note",
            label: t("inventory.phase1.col.note"),
            wide: true,
            value: "",
            editor: <FieldInput id="transfer-note" value={value.note} maxLength={500} disabled={disabled} onChange={(event) => set({ note: event.target.value })} />,
          },
        ]}
      />
      {value.destinationBranchId && value.destinationBranchId !== branchId && <p className="text-xs text-muted">{t("inventory.transfers.interBranchHint")}</p>}
      <ul className="space-y-2" aria-label={t("inventory.transfers.lines")}>
        {value.lines.map((line, index) => (
          <li key={line.key} className="kit-frame flex flex-wrap items-end gap-2 border border-line bg-surface p-2">
            <span className="kit-num w-6 self-center text-xs text-subtle" dir="ltr">{index + 1}</span>
            <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs font-semibold text-muted">
              {t("inventory.stock.col.item")}
              <select className={SELECT} value={line.inventoryItemId} disabled={disabled} aria-label={`${t("inventory.stock.col.item")} ${index + 1}`} onChange={(event) => setLine(line.key, { inventoryItemId: event.target.value })}>
                <option value="">{t("inventory.counts.choose")}</option>
                {items.map((item) => (
                  <option key={item.inventoryItemId} value={item.inventoryItemId}>
                    {item.code} — {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
              {t("inventory.waste.quantity")}
              <span className="flex items-center gap-1">
                <FieldInput inputMode="decimal" dir="ltr" value={line.quantity} disabled={disabled} aria-label={`${t("inventory.waste.quantity")} ${index + 1}`} onChange={(event) => setLine(line.key, { quantity: event.target.value })} className="w-24 text-end" />
                <span className="text-xs text-subtle">{unitOf(line.inventoryItemId)}</span>
              </span>
            </label>
            {available?.[line.inventoryItemId] !== undefined && (
              <span className="self-center text-xs text-muted" dir="auto">
                {t("inventory.transfers.available")}: <span className="kit-num" dir="ltr">{qty(available[line.inventoryItemId])}</span>
              </span>
            )}
            {!disabled && (
              <Button size="sm" variant="link" icon={<Trash2 size={14} />} aria-label={`${t("inventory.waste.removeLine")} ${index + 1}`} onClick={() => set({ lines: value.lines.filter((current) => current.key !== line.key) })} />
            )}
          </li>
        ))}
      </ul>
      {!disabled && (
        <Button size="sm" icon={<Plus size={14} />} onClick={() => set({ lines: [...value.lines, { key: uid(), inventoryItemId: "", quantity: "" }] })}>
          {t("inventory.waste.addItem")}
        </Button>
      )}
    </div>
  );
}

// A new transfer: the editor and Create (as a draft) from the current branch.
export function InventoryTransferCreate({ companyId, branchId, onCreated, onBack }) {
  const { t } = useI18n();
  const optionsQuery = useTransferOptions(companyId, branchId);
  const sources = optionsQuery.data?.sourceLocations ?? [];
  const defaultSource = sources.find((location) => location.isDefault)?.inventoryLocationId || sources[0]?.inventoryLocationId || "";
  const [value, setValue] = useState(null);
  const current = value ?? { sourceLocationId: defaultSource, destinationBranchId: "", destinationLocationId: "", note: "", lines: [{ key: uid(), inventoryItemId: "", quantity: "" }] };
  const create = useTransferMutation(companyId, branchId, (body) => inventoryTransfersApi.create(companyId, branchId, body));
  const submit = () => {
    const input = toTransferInput({ ...current, sourceLocationId: current.sourceLocationId || defaultSource });
    if (input.error) return toast.error(t(input.error, { line: input.line }));
    create.mutate(input.body, { onSuccess: (document) => onCreated(document.id), onError: (error) => toast.error(apiError(error, t)) });
  };
  return (
    <div className="space-y-3">
      <ControlPanel breadcrumbs={[{ label: t("nav.inventory") }, { label: t("inventory.tabs.transfers"), onClick: onBack }, { label: t("inventory.transfers.new") }]} />
      <BlockState status={optionsQuery.isLoading ? "loading" : optionsQuery.isError ? "error" : "ready"} errorMessage={t("inventory.phase1.loadError")}>
        <FormHeader
          actions={
            <>
              <Button size="sm" variant="primary" loading={create.isPending} onClick={submit}>
                {t("inventory.waste.create")}
              </Button>
              <Button size="sm" variant="link" onClick={onBack}>
                {t("inventory.phase1.cancel")}
              </Button>
            </>
          }
          status={<StatusBar stages={stagesOf(current.destinationBranchId && current.destinationBranchId !== branchId ? "InterBranch" : "SameBranch").map((id) => ({ id, label: t(`inventory.transfers.status.${id}`) }))} current="Draft" label={t("inventory.phase1.col.status")} />}
        />
        <FormSheet eyebrow={t("inventory.transfers.document")} title={t("inventory.transfers.new")}>
          <TransferEditor value={current} onChange={setValue} options={optionsQuery.data} branchId={branchId} disabled={create.isPending} />
        </FormSheet>
      </BlockState>
    </div>
  );
}

// The receiving branch: what arrived per line (defaults to what was sent), a reason when less, and the location it goes into.
function ReceivePanel({ document, options, entries, setEntries, location, setLocation, disabled }) {
  const { t } = useI18n();
  const locations = (options?.branches ?? []).find((branch) => branch.branchId === document.destinationBranchId)?.locations ?? [];
  const set = (itemId, patch) => setEntries({ ...entries, [itemId]: { ...entries[itemId], ...patch } });
  return (
    <section className="kit-frame space-y-3 border border-accent-line bg-accent-soft p-3" aria-label={t("inventory.transfers.receiveTitle")}>
      <h3 className="text-sm font-bold text-ink">{t("inventory.transfers.receiveTitle")}</h3>
      <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
        {t("inventory.transfers.receiveInto")}
        <select className={SELECT} value={location} disabled={disabled} aria-label={t("inventory.transfers.receiveInto")} onChange={(event) => setLocation(event.target.value)}>
          {locations.map((current) => (
            <option key={current.inventoryLocationId} value={current.inventoryLocationId}>
              {current.name}
            </option>
          ))}
        </select>
      </label>
      <ul className="space-y-2">
        {document.lines.map((line) => {
          const entry = entries[line.inventoryItemId] ?? {};
          const raw = entry.received ?? String(line.quantity);
          const short = Number(String(raw).replace(",", ".")) < line.quantity;
          return (
            <li key={line.inventoryItemId} className="flex flex-wrap items-end gap-2 rounded-md bg-surface p-2">
              <span className="min-w-40 flex-1 self-center text-sm font-bold text-ink">
                <span className="font-normal text-muted">{line.code}</span> {line.name}
                <span className="ms-2 text-xs font-normal text-muted" dir="auto">
                  {t("inventory.transfers.sent")}: <span className="kit-num" dir="ltr">{qty(line.quantity)} {line.unitSymbol}</span>
                </span>
              </span>
              <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
                {t("inventory.transfers.arrived")}
                <span className="flex items-center gap-1">
                  <FieldInput
                    inputMode="decimal"
                    dir="ltr"
                    value={raw}
                    disabled={disabled}
                    aria-label={`${t("inventory.transfers.arrived")} ${line.name} (${line.unitSymbol})`}
                    onChange={(event) => set(line.inventoryItemId, { received: event.target.value })}
                    className="h-10 w-28 text-end text-base"
                  />
                  <span className="text-xs text-subtle">{line.unitSymbol}</span>
                </span>
              </label>
              {short && (
                <>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-muted">
                    {t("inventory.transfers.shortageReason")}
                    <select className={SELECT} value={entry.reason || ""} disabled={disabled} aria-label={`${t("inventory.transfers.shortageReason")} ${line.name}`} onChange={(event) => set(line.inventoryItemId, { reason: event.target.value })}>
                      <option value="">{t("inventory.counts.choose")}</option>
                      {SHORTAGE_REASONS.map((reason) => (
                        <option key={reason} value={reason}>
                          {t(`inventory.transfers.reasons.${reason}`)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex min-w-40 flex-1 flex-col gap-1 text-xs font-semibold text-muted">
                    {t("inventory.phase1.col.note")}
                    <FieldInput value={entry.note || ""} maxLength={200} disabled={disabled} aria-label={`${t("inventory.phase1.col.note")} ${line.name}`} onChange={(event) => set(line.inventoryItemId, { note: event.target.value })} />
                  </label>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// One transfer, from the asking branch's side: the sender edits / sends / cancels its draft; the receiver receives once.
export function InventoryTransferForm({ companyId, branchId, documentId, currencyCode = "", onBack }) {
  const { t } = useI18n();
  const query = useTransfer(companyId, branchId, documentId);
  const document = query.data;
  const optionsQuery = useTransferOptions(companyId, branchId);
  const [draft, setDraft] = useState(null);
  const [entries, setEntries] = useState({});
  const [location, setLocation] = useState("");
  const onError = (error) => toast.error(apiError(error, t));
  const save = useTransferMutation(companyId, branchId, (body) => inventoryTransfersApi.update(companyId, branchId, documentId, body));
  const send = useTransferMutation(companyId, branchId, async (body) => {
    if (body) await inventoryTransfersApi.update(companyId, branchId, documentId, body);
    return inventoryTransfersApi.send(companyId, branchId, documentId);
  });
  const cancel = useTransferMutation(companyId, branchId, () => inventoryTransfersApi.cancel(companyId, branchId, documentId));
  const receive = useTransferMutation(companyId, branchId, (body) => inventoryTransfersApi.receive(companyId, branchId, documentId, body));

  if (!document)
    return (
      <div className="space-y-3">
        <ControlPanel breadcrumbs={[{ label: t("nav.inventory") }, { label: t("inventory.tabs.transfers"), onClick: onBack }, { label: "…" }]} />
        <BlockState status={query.isLoading ? "loading" : "error"} errorMessage={t("inventory.phase1.loadError")} />
      </div>
    );

  const status = document.status;
  const internal = document.kind === "SameBranch";
  const value = draft ?? fromDocument(document);
  const withInput = (then) => {
    if (!draft) return then(null);
    const input = toTransferInput(draft);
    if (input.error) return toast.error(t(input.error, { line: input.line }));
    return then(input.body);
  };
  const doSave = () => withInput((body) => body && save.mutate(body, { onSuccess: () => { setDraft(null); toast.success(t("inventory.phase1.saved")); }, onError }));
  const doSend = () =>
    withInput((body) => {
      if (!window.confirm(t(internal ? "inventory.transfers.postConfirm" : "inventory.transfers.sendConfirm"))) return;
      send.mutate(body, { onSuccess: () => { setDraft(null); toast.success(t(internal ? "inventory.transfers.postedToast" : "inventory.transfers.sentToast")); }, onError });
    });
  const doReceive = () => {
    const input = toReceiveInput(document, entries, location || document.destinationLocationId);
    if (input.error) return toast.error(t(input.error, { line: input.line }));
    if (!window.confirm(t("inventory.transfers.receiveConfirm"))) return;
    receive.mutate(input.body, { onSuccess: () => toast.success(t("inventory.transfers.receivedToast")), onError });
  };
  const doCancel = () => window.confirm(t("inventory.transfers.cancelConfirm")) && cancel.mutate(undefined, { onError });
  const available = Object.fromEntries(document.lines.filter((line) => line.availableAtSource !== null).map((line) => [line.inventoryItemId, line.availableAtSource]));
  const shortLines = document.lines.filter((line) => line.shortageQuantity > 0).length;

  const actions = (
    <>
      {document.canEdit && (
        <>
          <Button size="sm" variant="primary" icon={internal ? <ArrowLeftRight size={14} /> : <Send size={14} />} loading={send.isPending} disabled={!draft && document.lines.length === 0} onClick={doSend}>
            {t(internal ? "inventory.phase1.post" : "inventory.transfers.send")}
          </Button>
          <Button size="sm" disabled={!draft} loading={save.isPending} onClick={doSave}>
            {t("inventory.phase1.save")}
          </Button>
          <Button size="sm" variant="link" icon={<Ban size={14} />} loading={cancel.isPending} onClick={doCancel}>
            {t("inventory.waste.cancel")}
          </Button>
        </>
      )}
      {document.canReceive && (
        <Button size="sm" variant="primary" icon={<PackageCheck size={14} />} loading={receive.isPending} onClick={doReceive}>
          {t("inventory.transfers.receive")}
        </Button>
      )}
    </>
  );
  const routeFields = [
    { id: "from", label: t("inventory.transfers.from"), value: `${document.sourceBranchName} — ${document.sourceLocationName}` },
    { id: "to", label: t("inventory.transfers.to"), value: `${document.destinationBranchName} — ${document.destinationLocationName}` },
    { id: "sent", label: t("inventory.transfers.sentAt"), value: document.sentAtUtc ? new Date(document.sentAtUtc).toLocaleString() : "—" },
    { id: "received", label: t("inventory.transfers.receivedAt"), value: document.receivedAtUtc ? new Date(document.receivedAtUtc).toLocaleString() : "—" },
    { id: "note", label: t("inventory.phase1.col.note"), wide: true, value: document.note || "—" },
  ];
  const columns = [
    { key: "code", header: t("inventory.stock.col.code"), render: (line) => <span className="text-muted">{line.code}</span> },
    { key: "name", header: t("inventory.stock.col.item"), render: (line) => <span className="font-bold">{line.name}</span> },
    { key: "sent", header: t("inventory.transfers.sent"), render: (line) => <span className="kit-num" dir="ltr">{qty(line.quantity)} {line.unitSymbol}</span> },
    { key: "arrived", header: t("inventory.transfers.arrived"), render: (line) => <span className="kit-num" dir="ltr">{qty(line.receivedQuantity)}</span> },
    {
      key: "shortage",
      header: t("inventory.transfers.shortage"),
      render: (line) =>
        line.shortageQuantity > 0 ? (
          <span className="text-danger">
            <span className="kit-num" dir="ltr">{qty(line.shortageQuantity)}</span> · {t(`inventory.transfers.reasons.${line.shortageReason}`)}
            {line.note ? <span className="text-muted"> — {line.note}</span> : null}
          </span>
        ) : (
          ""
        ),
    },
    ...(document.showsValues
      ? [
          { key: "cost", header: t("inventory.counts.avgCost"), type: "currency", fractionDigits: 4, value: (line) => line.unitCost },
          { key: "value", header: t("inventory.transfers.sentValue"), type: "currency", value: (line) => line.sentValue },
          { key: "loss", header: t("inventory.transfers.transitLoss"), type: "currency", value: (line) => line.transitLossValue },
        ]
      : []),
  ];

  return (
    <div className="space-y-3">
      <ControlPanel breadcrumbs={[{ label: t("nav.inventory") }, { label: t("inventory.tabs.transfers"), onClick: onBack }, { label: `TRF-${document.number}` }]} />
      <FormHeader
        actions={actions}
        status={
          status === "Cancelled" ? (
            <StatusBadge tone="danger">{t("inventory.transfers.status.Cancelled")}</StatusBadge>
          ) : (
            <StatusBar stages={stagesOf(document.kind).map((id) => ({ id, label: t(`inventory.transfers.status.${id}`) }))} current={status} label={t("inventory.phase1.col.status")} />
          )
        }
      />
      <FormSheet eyebrow={`${t("inventory.transfers.document")} · ${t(`inventory.transfers.directions.${document.direction}`)}`} title={<span className="kit-num" dir="ltr">TRF-{document.number}</span>}>
        <SmartButtons
          items={[
            { id: "lines", label: t("inventory.phase1.col.lines"), count: document.lines.length, icon: ArrowLeftRight },
            ...(shortLines ? [{ id: "short", label: t("inventory.transfers.shortLines"), count: shortLines, icon: Ban }] : []),
          ]}
        />
        {document.isOverdue && (
          <div role="status" className="flex items-center gap-2 rounded-lg border border-warning bg-warning-soft px-3 py-2 text-sm text-warning">
            <Clock size={14} aria-hidden="true" />
            {t("inventory.transfers.overdue", { hours: document.transitAlertHours })}
          </div>
        )}
        {document.canEdit ? (
          <TransferEditor value={value} onChange={setDraft} options={optionsQuery.data} branchId={branchId} available={available} disabled={save.isPending || send.isPending} />
        ) : (
          <FieldGrid fields={routeFields} />
        )}
        {document.canReceive && (
          <ReceivePanel
            document={document}
            options={optionsQuery.data}
            entries={entries}
            setEntries={setEntries}
            location={location || document.destinationLocationId}
            setLocation={setLocation}
            disabled={receive.isPending}
          />
        )}
        {!document.canEdit && document.lines.length > 0 && (
          <ListView label={t("inventory.transfers.lines")} columns={columns} rows={document.lines} getRowKey={(line) => line.inventoryItemId} getRowClassName={(line) => (line.shortageQuantity > 0 ? "bg-danger-soft" : undefined)} emptyTitle="" emptyMessage="" />
        )}
        {document.showsValues && document.sentValue !== null && (
          <div className="flex justify-end">
            <TotalsSummary
              rows={[
                { id: "sent", label: t("inventory.transfers.sentValue"), value: <span className="kit-num" dir="ltr">{num(document.sentValue)} {currencyCode}</span> },
                ...(document.receivedValue !== null ? [{ id: "received", label: t("inventory.transfers.receivedValue"), value: <span className="kit-num" dir="ltr">{num(document.receivedValue)} {currencyCode}</span> }] : []),
              ]}
              total={{ label: t("inventory.transfers.transitLoss"), value: <span className="kit-num" dir="ltr">{num(document.transitLossValue ?? 0)} {currencyCode}</span> }}
            />
          </div>
        )}
      </FormSheet>
    </div>
  );
}
