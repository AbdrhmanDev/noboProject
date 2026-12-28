import { useState } from "react";
import { Ban, ClipboardCheck, FileText, Minus, Printer, Trash2, Users, X } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "../../../i18n/I18nContext";
import {
  BlockState, Button, ControlPanel, FieldGrid, FieldInput, FillBody, FillPage, FormHeader, FormSheet, ListView, StatusBadge, StatusBar, TotalsSummary,
  formatNumber, statusTone,
} from "../../../shared/components/kit";
import {
  WRITE_OFF_STATUSES, inventoryWriteOffApi, usePendingWriteOffSetting, useSetPendingWriteOff, useWriteOff, useWriteOffList, useWriteOffMutation,
  useWriteOffPending, useWriteOffPrint, writeOffNumber,
} from "../api/inventoryWriteOffApi";
import { componentTotals, writeOffRows } from "../utils/writeOffGroups";

const STATUS_TONES = { Draft: "neutral", Approved: "success", Cancelled: "danger" };
const STAGES = ["Draft", "Approved"];
const MAX_COMMITTEE = 5;
const num = (value, digits = 2) => (value === null || value === undefined ? "—" : formatNumber(Number(value), digits));
const qty = (value) => (value === null || value === undefined ? "—" : formatNumber(Number(value), Number.isInteger(Number(value)) ? 0 : 3));
const day = (value) => (value ? new Date(`${value}T00:00:00`).toLocaleDateString() : "");
// The lines the totals count (like the API): active ones, and on a cancelled minutes the released ones.
const counted = (minutes) => (line) => line.status === "Active" || (minutes.status === "Cancelled" && line.status === "Released");
const menuItemTitle = (row) => (row.quantity === null || row.quantity === undefined ? row.name : `${row.name} × ${qty(row.quantity)}`);
const apiError = (error, t) => {
  const code = error?.response?.data?.errors?.[0]?.code;
  const key = code ? `inventory.writeOff.errors.${code}` : "";
  const message = key ? t(key) : "";
  return message && message !== key ? message : error?.response?.data?.errors?.[0]?.message || t("inventory.phase1.error");
};
// The waste reasons are translated like the waste screens; a void reason is shown as typed on the POS.
const reasonLabel = (t, line) => {
  if (line.sourceKind === "RefundWaste") return t("inventory.writeOff.source.RefundWaste");
  if (line.sourceKind === "VoidWaste") return line.reason;
  const key = `inventory.waste.reasons.${line.reason}`;
  const text = t(key);
  return text && text !== key ? text : line.reason;
};

// Turning "pending write-off" on or off for the company (Inventory.Configure). On: posted waste waits in each branch's "تالف" location
// until a write-off minutes is approved. Off is refused while waste still waits or a minutes is a draft (owner decision 10): the setting then
// lists what keeps it on, per branch, with links in the current branch (bug 3, dev 2026-12-28).
export function PendingWriteOffSetting({ companyId, branchId, canConfigure, onOpenMinutes, onOpenWaste }) {
  const { t } = useI18n();
  const query = usePendingWriteOffSetting(companyId);
  const change = useSetPendingWriteOff(companyId);
  if (!query.data) return null;
  const enabled = query.data.enabled;
  const openWork = enabled ? query.data.openWork ?? [] : [];
  const blocked = openWork.length > 0;
  const toggle = () => {
    if (!window.confirm(enabled ? t("inventory.writeOff.setting.offConfirm") : t("inventory.writeOff.setting.onConfirm"))) return;
    change.mutate(!enabled, {
      onSuccess: () => toast.success(t("inventory.phase1.saved")),
      onError: (error) => {
        toast.error(apiError(error, t));
        query.refetch();
      },
    });
  };
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2" data-testid="pending-write-off-setting">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0">
        <div className="text-sm font-bold text-ink">
          {t("inventory.writeOff.setting.title")}:{" "}
          <StatusBadge tone={enabled ? "success" : "neutral"}>{enabled ? t("inventory.writeOff.setting.on") : t("inventory.writeOff.setting.off")}</StatusBadge>
        </div>
        <p className="text-xs text-muted">{t("inventory.writeOff.setting.help")}</p>
      </div>
      {canConfigure && (
        <Button size="sm" variant={enabled ? "link" : "primary"} loading={change.isPending} disabled={blocked} title={blocked ? t("inventory.writeOff.setting.blocked") : undefined} onClick={toggle}>
          {enabled ? t("inventory.writeOff.setting.turnOff") : t("inventory.writeOff.setting.turnOn")}
        </Button>
      )}
    </div>
      {blocked && (
        <div className="mt-2 border-t border-line pt-2 text-xs" data-testid="pending-write-off-blockers">
          <p className="font-bold text-warning">{t("inventory.writeOff.setting.blocked")}</p>
          <ul className="mt-1 space-y-1">
            {openWork.map((work) => {
              const here = work.branchId === branchId;
              return (
                <li key={work.branchId} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
                  <span className="font-bold text-ink">{work.branchName}</span>
                  {work.draftMinutes.length > 0 && <span>{t("inventory.writeOff.setting.drafts", { count: work.draftMinutes.length })}</span>}
                  {work.draftMinutes.map((minutes) =>
                    here && onOpenMinutes ? (
                      <Button key={minutes.id} size="sm" variant="link" onClick={() => onOpenMinutes(minutes.id)}>
                        <span className="kit-num" dir="ltr">{writeOffNumber(minutes.number)}</span>
                      </Button>
                    ) : (
                      <span key={minutes.id} className="kit-num" dir="ltr">{writeOffNumber(minutes.number)}</span>
                    ),
                  )}
                  {work.pendingWasteDocumentCount > 0 && <span>{t("inventory.writeOff.setting.waiting", { count: work.pendingWasteDocumentCount })}</span>}
                  {work.pendingWasteDocuments.map((document) =>
                    here && onOpenWaste ? (
                      <Button key={document.id} size="sm" variant="link" onClick={() => onOpenWaste(document.id)}>
                        <span className="kit-num" dir="ltr">WST-{document.number}</span>
                      </Button>
                    ) : (
                      <span key={document.id} className="kit-num" dir="ltr">WST-{document.number}</span>
                    ),
                  )}
                  {!here && <span>{t("inventory.writeOff.setting.otherBranch")}</span>}
                </li>
              );
            })}
          </ul>
          <p className="mt-1 text-muted">{t("inventory.writeOff.setting.blockedHelp")}</p>
        </div>
      )}
    </div>
  );
}

// The branch's write-off minutes, newest first, with what is pending now and a new minutes for a period.
export function InventoryWriteOffList({ companyId, branchId, canRecord, canConfigure, currencyCode = "", onOpen, onOpenWaste, onBack }) {
  const { t } = useI18n();
  const [status, setStatus] = useState("");
  const [fromDay, setFromDay] = useState("");
  const [toDay, setToDay] = useState("");
  const [note, setNote] = useState("");
  const listQuery = useWriteOffList(companyId, branchId, status);
  const pendingQuery = useWriteOffPending(companyId, branchId, fromDay, toDay);
  const create = useWriteOffMutation(companyId, branchId, (body) => inventoryWriteOffApi.create(companyId, branchId, body));
  const pending = pendingQuery.data;
  const nothing = pending && pending.wasteLineCount + pending.signatureLineCount === 0;
  const submit = () =>
    create.mutate(
      { ...(fromDay ? { fromDay } : {}), ...(toDay ? { toDay } : {}), note: note.trim() || null },
      { onSuccess: (minutes) => onOpen(minutes.id), onError: (error) => toast.error(apiError(error, t)) },
    );
  const columns = [
    { key: "number", header: t("inventory.phase1.col.number"), render: (row) => <span className="kit-num font-bold" dir="ltr">{writeOffNumber(row.number)}</span> },
    { key: "period", header: t("inventory.writeOff.period"), render: (row) => `${day(row.fromDay)} – ${day(row.toDay)}` },
    { key: "lines", header: t("inventory.phase1.col.lines"), type: "number", value: (row) => row.lineCount },
    { key: "value", header: t("inventory.writeOff.value"), type: "currency", value: (row) => row.totalValue },
    { key: "approved", header: t("inventory.writeOff.approvedAt"), render: (row) => (row.approvedAtUtc ? new Date(row.approvedAtUtc).toLocaleDateString() : "") },
    { key: "status", header: t("inventory.phase1.col.status"), render: (row) => <StatusBadge tone={statusTone(row.status, STATUS_TONES)}>{t(`inventory.writeOff.status.${row.status}`)}</StatusBadge> },
  ];

  return (
    <FillPage className="space-y-3">
      <ControlPanel
        breadcrumbs={[{ label: t("nav.inventory") }, { label: t("inventory.tabs.waste"), onClick: onBack }, { label: t("inventory.writeOff.title") }]}
        search={{
          value: "",
          onChange: () => {},
          placeholder: "",
          facets: status ? [{ id: "status", kind: "filter", label: t(`inventory.writeOff.status.${status}`) }] : [],
          onRemoveFacet: () => setStatus(""),
          filters: { options: WRITE_OFF_STATUSES.map((id) => ({ id, label: t(`inventory.writeOff.status.${id}`), active: status === id })), onToggle: (id) => setStatus((current) => (current === id ? "" : id)) },
        }}
      />
      <PendingWriteOffSetting companyId={companyId} branchId={branchId} canConfigure={canConfigure} onOpenMinutes={onOpen} onOpenWaste={onOpenWaste} />
      {canRecord && (
        <div className="space-y-2 rounded-xl border border-line bg-surface p-3" data-testid="write-off-new">
          <div className="text-sm font-bold text-ink">{t("inventory.writeOff.new")}</div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs text-muted">
              {t("inventory.writeOff.from")}
              <FieldInput type="date" value={fromDay} onChange={(event) => setFromDay(event.target.value)} aria-label={t("inventory.writeOff.from")} />
            </label>
            <label className="text-xs text-muted">
              {t("inventory.writeOff.to")}
              <FieldInput type="date" value={toDay} onChange={(event) => setToDay(event.target.value)} aria-label={t("inventory.writeOff.to")} />
            </label>
            <label className="min-w-48 flex-1 text-xs text-muted">
              {t("inventory.phase1.col.note")}
              <FieldInput value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} aria-label={t("inventory.phase1.col.note")} />
            </label>
            <Button size="sm" variant="primary" icon={<FileText size={14} />} loading={create.isPending} disabled={!pending || nothing} onClick={submit}>
              {t("inventory.writeOff.create")}
            </Button>
          </div>
          {pending && (
            <p className="text-xs text-muted" data-testid="write-off-pending">
              {nothing
                ? t("inventory.writeOff.nothingPending")
                : t("inventory.writeOff.pendingSummary", {
                    waste: pending.wasteLineCount,
                    wasteValue: `${num(pending.wasteValue)} ${currencyCode}`,
                    sales: pending.signatureLineCount,
                    salesValue: `${num(pending.signatureValue)} ${currencyCode}`,
                  })}
            </p>
          )}
        </div>
      )}
      <FillBody>
        <ListView
          fill
          columns={columns}
          rows={listQuery.data ?? []}
          getRowKey={(row) => row.id}
          onRowClick={(row) => onOpen(row.id)}
          status={listQuery.isLoading ? "loading" : listQuery.isError ? "error" : "ready"}
          emptyTitle={t("inventory.writeOff.emptyTitle")}
          emptyMessage={t("inventory.writeOff.emptyMessage")}
        />
      </FillBody>
    </FillPage>
  );
}

// The committee (up to 5 names with a title), edited on a draft; printed with a place to sign beside each name.
function CommitteeEditor({ minutes, disabled, onSave, saving }) {
  const { t } = useI18n();
  const [members, setMembers] = useState(null);
  const [note, setNote] = useState(null);
  const current = members ?? minutes.committee.map((member) => ({ name: member.name, title: member.title || "" }));
  const currentNote = note ?? (minutes.note || "");
  const dirty = members !== null || note !== null;
  const set = (index, patch) => setMembers(current.map((member, at) => (at === index ? { ...member, ...patch } : member)));
  const save = () => {
    if (current.some((member) => !member.name.trim())) return toast.error(t("inventory.writeOff.errors.InventoryWriteOff.CommitteeMemberInvalid"));
    onSave(
      { note: currentNote.trim() || null, committee: current.map((member) => ({ name: member.name.trim(), title: member.title.trim() || null })) },
      () => {
        setMembers(null);
        setNote(null);
      },
    );
  };
  return (
    <div className="space-y-2" data-testid="write-off-committee">
      <h3 className="flex items-center gap-1.5 text-sm font-bold text-ink">
        <Users size={15} /> {t("inventory.writeOff.committee")}
      </h3>
      {current.map((member, index) => (
        <div key={index} className="flex items-end gap-2">
          <FieldInput value={member.name} disabled={disabled} maxLength={100} placeholder={t("inventory.writeOff.memberName")} aria-label={`${t("inventory.writeOff.memberName")} ${index + 1}`}
            onChange={(event) => set(index, { name: event.target.value })} />
          <FieldInput value={member.title} disabled={disabled} maxLength={100} placeholder={t("inventory.writeOff.memberTitle")} aria-label={`${t("inventory.writeOff.memberTitle")} ${index + 1}`}
            onChange={(event) => set(index, { title: event.target.value })} />
          {!disabled && (
            <button type="button" className="kit-focus rounded p-1 text-muted hover:bg-hover" aria-label={t("inventory.writeOff.removeMember")}
              onClick={() => setMembers(current.filter((_, at) => at !== index))}>
              <X size={14} />
            </button>
          )}
        </div>
      ))}
      {!disabled && (
        <div className="flex flex-wrap items-end gap-2">
          {current.length < MAX_COMMITTEE && (
            <Button size="sm" variant="link" onClick={() => setMembers([...current, { name: "", title: "" }])}>
              {t("inventory.writeOff.addMember")}
            </Button>
          )}
        </div>
      )}
      <label className="block text-xs text-muted">
        {t("inventory.phase1.col.note")}
        <FieldInput value={currentNote} disabled={disabled} maxLength={500} onChange={(event) => setNote(event.target.value)} aria-label={t("inventory.phase1.col.note")} />
      </label>
      {!disabled && dirty && (
        <Button size="sm" loading={saving} onClick={save}>
          {t("inventory.phase1.save")}
        </Button>
      )}
    </div>
  );
}

// One write-off minutes: review (reduce / remove), committee, approve (another user with Inventory.ApproveWriteOff), cancel, print.
export function InventoryWriteOffForm({ companyId, branchId, minutesId, currencyCode = "", onBack, onList }) {
  const { t } = useI18n();
  const query = useWriteOff(companyId, branchId, minutesId);
  const minutes = query.data;
  const [printing, setPrinting] = useState(false);
  const onError = (error) => toast.error(apiError(error, t));
  const change = useWriteOffMutation(companyId, branchId, (body) => inventoryWriteOffApi.change(companyId, branchId, minutesId, body));
  const reduce = useWriteOffMutation(companyId, branchId, ({ lineId, quantity }) => inventoryWriteOffApi.reduce(companyId, branchId, minutesId, lineId, quantity));
  const remove = useWriteOffMutation(companyId, branchId, (lineId) => inventoryWriteOffApi.remove(companyId, branchId, minutesId, lineId));
  const approve = useWriteOffMutation(companyId, branchId, () => inventoryWriteOffApi.approve(companyId, branchId, minutesId));
  const cancel = useWriteOffMutation(companyId, branchId, () => inventoryWriteOffApi.cancel(companyId, branchId, minutesId));
  const crumbs = [{ label: t("nav.inventory") }, { label: t("inventory.tabs.waste"), onClick: onBack }, { label: t("inventory.writeOff.title"), onClick: onList }];

  if (!minutes)
    return (
      <div className="space-y-3">
        <ControlPanel breadcrumbs={[...crumbs, { label: "…" }]} />
        <BlockState status={query.isLoading ? "loading" : "error"} errorMessage={t("inventory.phase1.loadError")} />
      </div>
    );

  const editable = minutes.status === "Draft" && minutes.canEdit;
  const askReduce = (line) => {
    const text = window.prompt(t("inventory.writeOff.reducePrompt", { quantity: qty(line.quantity), unit: line.unitSymbol }), String(line.quantity));
    if (text === null) return;
    const value = Number(String(text).replace(",", "."));
    if (!Number.isFinite(value) || value <= 0 || value >= line.quantity) return toast.error(t("inventory.writeOff.errors.InventoryWriteOff.QuantityInvalid"));
    reduce.mutate({ lineId: line.id, quantity: value }, { onSuccess: () => toast.success(t("inventory.writeOff.backToStock")), onError });
  };
  const askRemove = (line) => {
    if (!window.confirm(line.signatureOnly ? t("inventory.writeOff.removeSignatureConfirm") : t("inventory.writeOff.removeConfirm"))) return;
    remove.mutate(line.id, { onError });
  };
  const lineColumns = [
    { key: "n", header: "#", type: "number", render: (line) => <span className="kit-num">{line.lineNumber}</span> },
    { key: "item", header: t("inventory.writeOff.item"), render: (line) => <span>{line.itemName} <span className="text-xs text-muted" dir="ltr">{line.itemCode}</span></span> },
    { key: "location", header: t("inventory.overview.location"), render: (line) => line.locationName || "—" },
    { key: "source", header: t("inventory.writeOff.document"), render: (line) => <span dir="ltr">{line.reference}</span> },
    { key: "reason", header: t("inventory.writeOff.reason"), render: (line) => reasonLabel(t, line) },
    { key: "qty", header: t("inventory.writeOff.quantity"), type: "number", render: (line) => (
      <span className="kit-num" dir="ltr">{qty(line.quantity)} {line.unitSymbol}{line.quantity !== line.recordedQuantity ? <span className="ms-1 text-xs text-muted line-through">{qty(line.recordedQuantity)}</span> : null}</span>
    ) },
    { key: "cost", header: t("inventory.writeOff.unitCost"), type: "number", render: (line) => <span className="kit-num" dir="ltr">{num(line.unitCost, 4)}</span> },
    { key: "value", header: t("inventory.writeOff.value"), type: "number", render: (line) => <span className="kit-num" dir="ltr">{num(line.value)}</span> },
    { key: "status", header: t("inventory.phase1.col.status"), render: (line) => (
      <span className="text-xs">
        {line.signatureOnly && <StatusBadge tone="neutral">{t("inventory.writeOff.signatureOnly")}</StatusBadge>}
        {line.status !== "Active" && <StatusBadge tone="danger">{t(`inventory.writeOff.lineStatus.${line.status}`)}</StatusBadge>}
      </span>
    ) },
    ...(editable ? [{ key: "actions", header: "", render: (line) => line.status === "Active" && (
      <span className="flex gap-1">
        {!line.signatureOnly && (
          <button type="button" className="kit-focus rounded p-1 text-muted hover:bg-hover" aria-label={`${t("inventory.writeOff.reduce")} ${line.lineNumber}`} onClick={() => askReduce(line)}>
            <Minus size={14} />
          </button>
        )}
        <button type="button" className="kit-focus rounded p-1 text-danger hover:bg-hover" aria-label={`${t("inventory.writeOff.remove")} ${line.lineNumber}`} onClick={() => askRemove(line)}>
          <Trash2 size={14} />
        </button>
      </span>
    ) }] : []),
  ];
  // Feature 6: a row per menu item (its total) with its components indented under it.
  const columns = lineColumns.map((column) => ({
    ...column,
    render: (row) => {
      if (row.kind === "group") {
        if (column.key === "item") return <span className="font-bold text-ink" data-testid="write-off-menu-item">{menuItemTitle(row)}</span>;
        if (column.key === "value") return <span className="kit-num font-bold" dir="ltr">{num(row.value)}</span>;
        return null;
      }
      const content = column.render(row.line);
      return column.key === "item" && row.child ? <span className="block ps-4 text-ink/90">{content}</span> : content;
    },
  }));
  const rows = writeOffRows(minutes.lines, counted(minutes));
  const components = componentTotals(minutes.lines.filter(counted(minutes)));

  const actions = (
    <>
      {minutes.status === "Draft" && minutes.canApprove && (
        <Button size="sm" variant="primary" icon={<ClipboardCheck size={14} />} loading={approve.isPending}
          onClick={() => window.confirm(t("inventory.writeOff.approveConfirm", { value: `${num(minutes.totalValue)} ${currencyCode}` })) &&
            approve.mutate(undefined, { onSuccess: () => toast.success(t("inventory.writeOff.approvedToast")), onError })}>
          {t("inventory.writeOff.approve")}
        </Button>
      )}
      <Button size="sm" icon={<Printer size={14} />} onClick={() => setPrinting(true)}>
        {t("inventory.writeOff.print")}
      </Button>
      {editable && (
        <Button size="sm" variant="link" icon={<Ban size={14} />} loading={cancel.isPending}
          onClick={() => window.confirm(t("inventory.writeOff.cancelConfirm")) && cancel.mutate(undefined, { onError })}>
          {t("inventory.writeOff.cancel")}
        </Button>
      )}
    </>
  );

  return (
    <div className="space-y-3">
      <ControlPanel breadcrumbs={[...crumbs, { label: writeOffNumber(minutes.number) }]} />
      <FormHeader
        actions={actions}
        status={
          minutes.status === "Cancelled" ? (
            <StatusBadge tone="danger">{t("inventory.writeOff.status.Cancelled")}</StatusBadge>
          ) : (
            <StatusBar stages={STAGES.map((id) => ({ id, label: t(`inventory.writeOff.status.${id}`) }))} current={minutes.status} label={t("inventory.phase1.col.status")} />
          )
        }
      />
      <FormSheet eyebrow={t("inventory.writeOff.title")} title={<span className="kit-num" dir="ltr">{writeOffNumber(minutes.number)}</span>}>
        <FieldGrid
          fields={[
            { id: "period", label: t("inventory.writeOff.period"), value: `${day(minutes.fromDay)} – ${day(minutes.toDay)}` },
            { id: "created", label: t("inventory.phase1.col.created"), value: new Date(minutes.createdAtUtc).toLocaleString() },
            { id: "approved", label: t("inventory.writeOff.approvedAt"), value: minutes.approvedAtUtc ? new Date(minutes.approvedAtUtc).toLocaleString() : "—" },
          ]}
        />
        {minutes.status === "Draft" && !minutes.canApprove && <p className="text-xs text-muted">{t("inventory.writeOff.approverNote")}</p>}
        <ListView columns={columns} rows={rows} getRowKey={(row) => row.key}
          getRowClassName={(row) => (row.kind === "group" ? "bg-accent-soft/40" : row.line.status !== "Active" ? "opacity-60" : undefined)}
          emptyTitle={t("inventory.writeOff.noLines")} emptyMessage="" />
        <div className="grid gap-3 md:grid-cols-3">
          <div className="space-y-1 text-sm">
            <h3 className="font-bold text-ink">{t("inventory.writeOff.byLocation")}</h3>
            {minutes.byLocation.map((row) => (
              <div key={row.key} className="flex justify-between"><span>{row.name || "—"}</span><span className="kit-num" dir="ltr">{num(row.value)} {currencyCode}</span></div>
            ))}
          </div>
          <div className="space-y-1 text-sm" data-testid="write-off-by-component">
            <h3 className="font-bold text-ink">{t("inventory.writeOff.byComponent")}</h3>
            {components.map((row) => (
              <div key={row.key} className="flex justify-between gap-2">
                <span>{row.name}</span>
                <span className="kit-num text-muted" dir="ltr">{qty(row.quantity)} {row.unitSymbol}</span>
                <span className="kit-num" dir="ltr">{num(row.value)} {currencyCode}</span>
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <TotalsSummary
              rows={[
                { label: t("inventory.writeOff.heldValue"), value: <span className="kit-num" dir="ltr">{num(minutes.heldValue)} {currencyCode}</span> },
                { label: t("inventory.writeOff.signatureValue"), value: <span className="kit-num" dir="ltr">{num(minutes.signatureOnlyValue)} {currencyCode}</span> },
              ]}
              total={{ label: t("inventory.writeOff.total"), value: <span className="kit-num" dir="ltr" data-testid="write-off-total">{num(minutes.totalValue)} {currencyCode}</span> }}
            />
          </div>
        </div>
        <p className="text-xs text-muted">{t("inventory.writeOff.costNote")}</p>
        <CommitteeEditor key={`${minutes.id}-${minutes.committee.length}-${minutes.note || ""}`} minutes={minutes} disabled={!editable} saving={change.isPending}
          onSave={(body, done) => change.mutate(body, { onSuccess: () => { done(); toast.success(t("inventory.phase1.saved")); }, onError })} />
      </FormSheet>
      {printing && <WriteOffPrintSheet companyId={companyId} branchId={branchId} minutesId={minutesId} currencyCode={currencyCode} onClose={() => setPrinting(false)} />}
    </div>
  );
}

// The A4 sheet (owner decision 11), printed from the browser (and saved as PDF from its print dialog): company and VAT number, branch,
// period, the lines (item, quantity, unit, cost, value, reason, document), a total per location and per reason, the committee with a
// place to sign, who prepared and who approved it and when. Printing shows only this sheet (index.css).
export function WriteOffPrintSheet({ companyId, branchId, minutesId, currencyCode = "", onClose }) {
  const { t } = useI18n();
  const query = useWriteOffPrint(companyId, branchId, minutesId, true);
  const data = query.data;
  const minutes = data?.minutes;
  const lines = minutes ? minutes.lines.filter(counted(minutes)) : [];
  const printRows = writeOffRows(lines).map((row, _, all) => (row.kind === "line" ? { ...row, n: all.slice(0, all.indexOf(row) + 1).filter((entry) => entry.kind === "line").length } : row));
  const components = componentTotals(lines);
  const cell = "border border-black/40 px-1.5 py-1";
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 print:static print:block print:bg-white print:p-0" role="dialog" aria-modal="true">
      <div className="w-full max-w-[210mm] rounded-xl bg-surface shadow-xl print:max-w-none print:rounded-none print:shadow-none">
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3 print:hidden">
          <span className="text-sm font-bold text-ink">{t("inventory.writeOff.print")}</span>
          <span className="flex gap-2">
            <Button size="sm" variant="primary" icon={<Printer size={14} />} disabled={!data} onClick={() => window.print()}>
              {t("inventory.writeOff.printNow")}
            </Button>
            <Button size="sm" variant="link" onClick={onClose}>
              {t("inventory.writeOff.close")}
            </Button>
          </span>
        </div>
        {!data ? (
          <div className="p-6">
            <BlockState status={query.isLoading ? "loading" : "error"} errorMessage={t("inventory.phase1.loadError")} />
          </div>
        ) : (
          <div className="invoice-a4-print-area bg-white p-6 text-[11px] text-black print:p-0" data-testid="write-off-print">
            <div className="flex items-start justify-between gap-4 border-b-2 border-black pb-2">
              <div>
                <div className="text-base font-bold">{data.legalName}</div>
                {data.tradeName && <div>{data.tradeName}</div>}
                {data.vatNumber && <div>{t("inventory.writeOff.vatNumber")}: <span dir="ltr">{data.vatNumber}</span></div>}
                {data.commercialRegistrationNumber && <div>{t("inventory.writeOff.crNumber")}: <span dir="ltr">{data.commercialRegistrationNumber}</span></div>}
                <div>{t("inventory.writeOff.branch")}: {data.branchName}</div>
              </div>
              <div className="text-end">
                <div className="text-lg font-bold">{t("inventory.writeOff.printTitle")}</div>
                <div className="font-bold" dir="ltr">{writeOffNumber(minutes.number)}</div>
                <div>{t("inventory.writeOff.period")}: {day(minutes.fromDay)} – {day(minutes.toDay)}</div>
                <div>{t(`inventory.writeOff.status.${minutes.status}`)}</div>
              </div>
            </div>
            <table className="mt-3 w-full border-collapse">
              <thead>
                <tr className="bg-black/5">
                  {["#", "item", "location", "quantity", "unit", "unitCost", "value", "reason", "document"].map((id) => (
                    <th key={id} className={`${cell} text-start`}>{id === "#" ? "#" : t(`inventory.writeOff.${id}`)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {printRows.map((row) => {
                  if (row.kind === "group")
                    return (
                      <tr key={row.key} className="bg-black/[0.03] font-bold">
                        <td className={cell} />
                        <td className={cell} colSpan={5}>{menuItemTitle(row)}</td>
                        <td className={`${cell} text-end`} dir="ltr">{num(row.value)}</td>
                        <td className={cell} colSpan={2} />
                      </tr>
                    );
                  const line = row.line;
                  return (
                  <tr key={line.id}>
                    <td className={cell}>{row.n}</td>
                    <td className={`${cell} ${row.child ? "ps-4" : ""}`}>{line.itemName} <span dir="ltr">({line.itemCode})</span>{line.signatureOnly ? ` · ${t("inventory.writeOff.signatureOnly")}` : ""}</td>
                    <td className={cell}>{line.locationName || "—"}</td>
                    <td className={`${cell} text-end`} dir="ltr">{qty(line.quantity)}</td>
                    <td className={cell}>{line.unitSymbol}</td>
                    <td className={`${cell} text-end`} dir="ltr">{num(line.unitCost, 4)}</td>
                    <td className={`${cell} text-end`} dir="ltr">{num(line.value)}</td>
                    <td className={cell}>{reasonLabel(t, line)}</td>
                    <td className={cell} dir="ltr">{line.reference}</td>
                  </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="font-bold">
                  <td className={cell} colSpan={6}>{t("inventory.writeOff.total")}</td>
                  <td className={`${cell} text-end`} dir="ltr">{num(minutes.totalValue)} {currencyCode}</td>
                  <td className={cell} colSpan={2} />
                </tr>
              </tfoot>
            </table>
            <div className="mt-3 grid grid-cols-2 gap-4">
              {[["byLocation", minutes.byLocation], ["byReason", minutes.byReason]].map(([id, rows]) => (
                <table key={id} className="w-full border-collapse">
                  <thead><tr className="bg-black/5"><th className={`${cell} text-start`} colSpan={2}>{t(`inventory.writeOff.${id}`)}</th></tr></thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.key}>
                        <td className={cell}>{id === "byReason" ? reasonLabel(t, { sourceKind: row.key === "Refund" ? "RefundWaste" : "WasteComponent", reason: row.key }) : row.name || "—"}</td>
                        <td className={`${cell} text-end`} dir="ltr">{num(row.value)} {currencyCode}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ))}
            </div>
            <table className="mt-3 w-full border-collapse" data-testid="write-off-print-by-component">
              <thead>
                <tr className="bg-black/5">
                  <th className={`${cell} text-start`}>{t("inventory.writeOff.byComponent")}</th>
                  <th className={`${cell} text-end`}>{t("inventory.writeOff.quantity")}</th>
                  <th className={`${cell} text-start`}>{t("inventory.writeOff.unit")}</th>
                  <th className={`${cell} text-end`}>{t("inventory.writeOff.value")}</th>
                </tr>
              </thead>
              <tbody>
                {components.map((row) => (
                  <tr key={row.key}>
                    <td className={cell}>{row.name} <span dir="ltr">({row.code})</span></td>
                    <td className={`${cell} text-end`} dir="ltr">{qty(row.quantity)}</td>
                    <td className={cell}>{row.unitSymbol}</td>
                    <td className={`${cell} text-end`} dir="ltr">{num(row.value)} {currencyCode}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2">{t("inventory.writeOff.costNote")}</p>
            {minutes.note && <p className="mt-1">{t("inventory.phase1.col.note")}: {minutes.note}</p>}
            <div className="mt-4 font-bold">{t("inventory.writeOff.committee")}</div>
            <table className="mt-1 w-full border-collapse">
              <thead>
                <tr className="bg-black/5">
                  <th className={`${cell} text-start`}>{t("inventory.writeOff.memberName")}</th>
                  <th className={`${cell} text-start`}>{t("inventory.writeOff.memberTitle")}</th>
                  <th className={`${cell} w-1/3 text-start`}>{t("inventory.writeOff.signature")}</th>
                </tr>
              </thead>
              <tbody>
                {(minutes.committee.length ? minutes.committee : [{ position: 1, name: "", title: "" }, { position: 2, name: "", title: "" }, { position: 3, name: "", title: "" }]).map((member) => (
                  <tr key={member.position}>
                    <td className={`${cell} h-9`}>{member.name}</td>
                    <td className={cell}>{member.title || ""}</td>
                    <td className={cell} />
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-4 grid grid-cols-2 gap-4">
              <div>{t("inventory.writeOff.preparedBy")}: {data.createdByName || "—"} · {new Date(minutes.createdAtUtc).toLocaleString()}</div>
              <div>
                {t("inventory.writeOff.approvedBy")}: {minutes.approvedAtUtc ? `${data.approvedByName || "—"} · ${new Date(minutes.approvedAtUtc).toLocaleString()}` : "—"}
              </div>
            </div>
            <div className="mt-3 text-[9px] text-black/60">{t("inventory.writeOff.printedAt")}: {new Date(data.printedAtUtc).toLocaleString()}</div>
          </div>
        )}
      </div>
    </div>
  );
}
