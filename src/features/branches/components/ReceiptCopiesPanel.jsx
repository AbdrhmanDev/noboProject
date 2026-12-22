import { useState } from "react";
import { Printer } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { useBranchReceiptPrintSettings, useSaveBranchReceiptPrintSettings } from "../hooks/useBranches";

// Receipt copies per branch (owner decision 2026-12-22): 1 (the default; every existing branch) or 2. Two copies print the same receipt
// twice, identical except the copy label line; empty labels use the defaults. A manual reprint is one copy labelled "نسخة مكررة".
export function ReceiptCopiesPanel({ companyId, branchId, canManage }) {
  const query = useBranchReceiptPrintSettings(companyId, branchId);
  const [saved, setSaved] = useState(false);
  const settings = query.data;
  if (query.isLoading || !settings) return null;
  // Keyed on the saved values so the form starts from them again after a save or a refetch.
  const key = [settings.copies, settings.firstCopyLabel ?? "", settings.secondCopyLabel ?? ""].join("|");
  return <ReceiptCopiesForm key={key} companyId={companyId} branchId={branchId} canManage={canManage} settings={settings} saved={saved} onSaved={setSaved} />;
}

function ReceiptCopiesForm({ companyId, branchId, canManage, settings, saved, onSaved }) {
  const { t } = useI18n();
  const save = useSaveBranchReceiptPrintSettings(companyId, branchId);
  const [copies, setCopies] = useState(settings.copies);
  const [first, setFirst] = useState(settings.firstCopyLabel ?? "");
  const [second, setSecond] = useState(settings.secondCopyLabel ?? "");
  const [error, setError] = useState("");

  const submit = async () => {
    setError("");
    onSaved(false);
    try {
      await save.mutateAsync({ copies, firstCopyLabel: first.trim() || null, secondCopyLabel: second.trim() || null });
      onSaved(true);
    } catch (saveError) {
      setError(saveError?.message || t("branches.receiptCopies.error"));
    }
  };

  const disabled = !canManage || save.isPending;
  return (
    <div className="space-y-2 rounded-xl border border-line bg-raised p-3">
      <div className="flex items-center gap-2 text-sm font-bold text-muted">
        <Printer size={15} /> {t("branches.receiptCopies.title")}
      </div>
      <div className="flex gap-2" role="radiogroup" aria-label={t("branches.receiptCopies.title")}>
        {[1, 2].map((value) => (
          <label key={value} className="flex items-center gap-1.5 text-sm text-ink">
            <input type="radio" name={`copies-${branchId}`} value={value} checked={copies === value} disabled={disabled} onChange={() => setCopies(value)} />
            {t(value === 1 ? "branches.receiptCopies.one" : "branches.receiptCopies.two")}
          </label>
        ))}
      </div>
      {copies === 2 && (
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-xs text-subtle">
            {t("branches.receiptCopies.firstLabel")}
            <input
              value={first}
              maxLength={40}
              disabled={disabled}
              placeholder={settings.defaultFirstCopyLabel}
              onChange={(event) => setFirst(event.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-line bg-canvas px-2 text-sm text-ink outline-none"
            />
          </label>
          <label className="text-xs text-subtle">
            {t("branches.receiptCopies.secondLabel")}
            <input
              value={second}
              maxLength={40}
              disabled={disabled}
              placeholder={settings.defaultSecondCopyLabel}
              onChange={(event) => setSecond(event.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-line bg-canvas px-2 text-sm text-ink outline-none"
            />
          </label>
          <p className="text-xs text-subtle sm:col-span-2">{t("branches.receiptCopies.reprintHint", { label: settings.duplicateLabel })}</p>
        </div>
      )}
      {canManage && (
        <button
          type="button"
          disabled={save.isPending}
          onClick={submit}
          className="rounded-lg bg-accent px-3 py-1.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {save.isPending ? "..." : t("branches.receiptCopies.save")}
        </button>
      )}
      {saved && <div className="text-xs text-success">{t("branches.receiptCopies.saved")}</div>}
      {error && <div className="rounded-xl border border-danger bg-danger-soft p-2 text-xs text-danger">{error}</div>}
    </div>
  );
}
