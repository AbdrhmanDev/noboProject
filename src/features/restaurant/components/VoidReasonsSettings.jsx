import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "../../../shared/components/ui";
import { useI18n } from "../../../i18n/I18nContext";
import { useSaveVoidReason, useVoidReasonSettings } from "../../sales-orders/hooks/useOpenCheck";

// Open check: the owner's list of reasons for voiding a sent item. The reason decides the stock
// (returns to inventory or counts as waste) and whether a note is required. Never deleted, only deactivated.

const EMPTY_FORM = { name: "", sortOrder: "0", returnsToInventory: false, noteRequired: false, isActive: true };

const ERROR_KEYS = {
  "SalesOrderVoidReason.NameTaken": "voidReasons.errors.nameTaken",
  "SalesOrderVoidReason.NameRequired": "voidReasons.errors.nameRequired",
  "SalesOrderVoidReason.NameTooLong": "voidReasons.errors.nameTooLong",
  "SalesOrderVoidReason.TooMany": "voidReasons.errors.tooMany",
  "SalesOrderVoidReason.SortOrderInvalid": "voidReasons.errors.sortOrder",
};

function errorText(error, t) {
  const key = ERROR_KEYS[error?.code];
  return key ? t(key) : error?.message || t("voidReasons.errors.generic");
}

const formFromReason = (reason) => ({
  name: reason.name,
  sortOrder: String(reason.sortOrder),
  returnsToInventory: Boolean(reason.returnsToInventory),
  noteRequired: Boolean(reason.noteRequired),
  isActive: Boolean(reason.isActive),
});

export default function VoidReasonsSettings({ companyId, canManage }) {
  const { t } = useI18n();
  const reasonsQuery = useVoidReasonSettings(companyId, canManage);
  const saveMutation = useSaveVoidReason(companyId);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [notice, setNotice] = useState("");

  if (!canManage) {
    return (
      <ErrorState
        title={t("voidReasons.permission.title")}
        message={t("voidReasons.permission.message")}
      />
    );
  }

  const reasons = reasonsQuery.data || [];

  const startCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setNotice("");
  };

  const startEdit = (reason) => {
    setEditingId(reason.id);
    setForm(formFromReason(reason));
    setNotice("");
  };

  const submit = async (event) => {
    event.preventDefault();
    const sortOrder = Number(form.sortOrder);
    if (!form.name.trim()) {
      setNotice(t("voidReasons.errors.nameRequired"));
      return;
    }
    if (!Number.isInteger(sortOrder) || sortOrder < 0) {
      setNotice(t("voidReasons.errors.sortOrder"));
      return;
    }
    try {
      const saved = await saveMutation.mutateAsync({
        voidReasonId: editingId,
        payload: {
          name: form.name.trim(),
          sortOrder,
          returnsToInventory: form.returnsToInventory,
          noteRequired: form.noteRequired,
          isActive: form.isActive,
        },
      });
      setEditingId(saved.id);
      setForm(formFromReason(saved));
      setNotice(editingId ? t("voidReasons.notice.updated") : t("voidReasons.notice.created"));
    } catch (error) {
      setNotice(errorText(error, t));
    }
  };

  const busy = saveMutation.isPending;

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_420px]">
      <section className="rounded-2xl border border-white/10 bg-[#0c1424] p-3">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-black text-white">{t("voidReasons.title")}</div>
            <div className="mt-1 text-xs text-slate-400">{t("voidReasons.subtitle")}</div>
          </div>
          <button
            type="button"
            onClick={startCreate}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white"
          >
            <Plus size={14} />
            {t("voidReasons.action.new")}
          </button>
        </div>
        {reasonsQuery.isLoading ? (
          <LoadingState label={t("voidReasons.loading")} />
        ) : reasonsQuery.isError ? (
          <ErrorState title={t("voidReasons.errors.loadTitle")} message={errorText(reasonsQuery.error, t)} />
        ) : reasons.length === 0 ? (
          <EmptyState title={t("voidReasons.empty.title")} message={t("voidReasons.empty.message")} />
        ) : (
          <ul className="space-y-2">
            {reasons.map((reason) => (
              <li key={reason.id}>
                <button
                  type="button"
                  onClick={() => startEdit(reason)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-start transition hover:border-blue-400/40 ${
                    editingId === reason.id ? "border-blue-400/60 bg-blue-500/15" : "border-white/10 bg-[#0d1728]"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-black text-white">{reason.name}</div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      <StatusBadge tone={reason.returnsToInventory ? "info" : "warning"}>
                        {reason.returnsToInventory ? t("voidReasons.stock.returns") : t("voidReasons.stock.waste")}
                      </StatusBadge>
                      {reason.noteRequired && <StatusBadge tone="neutral">{t("voidReasons.noteRequired")}</StatusBadge>}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <StatusBadge tone={reason.isActive ? "success" : "neutral"}>
                      {reason.isActive ? t("voidReasons.status.active") : t("voidReasons.status.inactive")}
                    </StatusBadge>
                    <Pencil size={14} className="text-slate-400" />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-white/10 bg-[#0c1424] p-3">
        <div className="mb-3 text-sm font-black text-white">
          {editingId ? t("voidReasons.form.editTitle") : t("voidReasons.form.createTitle")}
        </div>
        {notice && (
          <div className="mb-3 rounded-xl border border-blue-400/25 bg-blue-500/10 px-3 py-2 text-xs text-blue-100">
            {notice}
          </div>
        )}
        <form onSubmit={submit} className="space-y-3">
          <label className="block text-xs font-semibold text-slate-400">
            {t("voidReasons.field.name")}
            <input
              value={form.name}
              maxLength={100}
              disabled={busy}
              onChange={(event) => setForm((draft) => ({ ...draft, name: event.target.value }))}
              className="mt-1 h-11 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-sm text-white outline-none focus:border-blue-400/60 disabled:opacity-50"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-400">
            {t("voidReasons.field.sortOrder")}
            <input
              type="number"
              min="0"
              value={form.sortOrder}
              disabled={busy}
              onChange={(event) => setForm((draft) => ({ ...draft, sortOrder: event.target.value }))}
              className="mt-1 h-11 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-sm text-white outline-none focus:border-blue-400/60 disabled:opacity-50"
            />
          </label>
          <fieldset className="space-y-2 rounded-xl border border-white/10 p-3">
            <legend className="px-1 text-xs font-semibold text-slate-400">{t("voidReasons.field.stock")}</legend>
            {[
              [true, t("voidReasons.stock.returnsHint")],
              [false, t("voidReasons.stock.wasteHint")],
            ].map(([value, label]) => (
              <label key={String(value)} className="flex items-start gap-2 text-xs text-slate-200">
                <input
                  type="radio"
                  name="void-reason-stock"
                  checked={form.returnsToInventory === value}
                  disabled={busy}
                  onChange={() => setForm((draft) => ({ ...draft, returnsToInventory: value }))}
                  className="mt-0.5"
                />
                {label}
              </label>
            ))}
          </fieldset>
          <label className="flex items-center gap-2 text-xs text-slate-200">
            <input
              type="checkbox"
              checked={form.noteRequired}
              disabled={busy}
              onChange={(event) => setForm((draft) => ({ ...draft, noteRequired: event.target.checked }))}
            />
            {t("voidReasons.field.noteRequired")}
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-200">
            <input
              type="checkbox"
              checked={form.isActive}
              disabled={busy}
              onChange={(event) => setForm((draft) => ({ ...draft, isActive: event.target.checked }))}
            />
            {t("voidReasons.field.isActive")}
          </label>
          <button
            type="submit"
            disabled={busy}
            className="flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Pencil size={15} />
            {busy ? t("voidReasons.action.saving") : t("voidReasons.action.save")}
          </button>
        </form>
      </section>
    </div>
  );
}
