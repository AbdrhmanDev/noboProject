import { useState } from "react";
import { useI18n } from "../../../i18n/I18nContext";
import { useCompany } from "../../companies/context/CompanyContext";
import { BlockState, Button, FieldInput } from "../../../shared/components/kit";
import { formatDateTime } from "../../../shared/utils/formatters";
import { useLossSettings, useSaveLossSettings } from "../api/lossPreventionApi";

const FIELDS = [
  { name: "refundVoidPercent", unit: "%", step: "0.01" },
  { name: "minimumSalesAmount", unit: "currency", step: "0.01" },
  { name: "refundVoidMaxPerShift", unit: "count", step: "1" },
  { name: "ownOrderMinutes", unit: "minutes", step: "1" },
  { name: "discountPercent", unit: "%", step: "0.01" },
  { name: "discountMaxPerShift", unit: "count", step: "1" },
];

const toForm = (settings) => ({
  ...Object.fromEntries(FIELDS.map((field) => [field.name, String(settings[field.name])])),
  ownerCashRefundApprovalEnabled: settings.ownerCashRefundApprovalEnabled,
  ownerCashRefundAmount: settings.ownerCashRefundAmount == null ? "" : String(settings.ownerCashRefundAmount),
});

/**
 * Item 8b: the company's thresholds (owner decision 4) -- read by whoever sees the page, changed by the Owner only. Counts are "more than"
 * (owner decision 3: more than 3 = 4 or more). The owner-approval amount for cash refunds (8c) is off until the Owner turns it on.
 */
export function LossSettingsView() {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const query = useLossSettings(currentCompanyId);
  const save = useSaveLossSettings(currentCompanyId);
  const settings = query.data;
  // The user's edits over what the server has; null = untouched, so a refetch after saving shows the stored values.
  const [edits, setEdits] = useState(null);
  const [saved, setSaved] = useState(false);
  const form = edits ?? (settings ? toForm(settings) : null);
  const status = query.isLoading ? "loading" : query.isError ? "error" : "ready";
  const readOnly = !settings?.canEdit;
  const set = (name, value) => {
    setEdits((current) => ({ ...(current ?? toForm(settings)), [name]: value }));
    setSaved(false);
  };
  const submit = async (event) => {
    event.preventDefault();
    try {
      await save.mutateAsync({
        ...Object.fromEntries(FIELDS.map((field) => [field.name, Number(form[field.name])])),
        ownerCashRefundApprovalEnabled: form.ownerCashRefundApprovalEnabled,
        ownerCashRefundAmount: form.ownerCashRefundAmount === "" ? null : Number(form.ownerCashRefundAmount),
      });
      setEdits(null);
      setSaved(true);
    } catch {
      // shown below
    }
  };

  return (
    <section className="kit-frame kit-surface border border-line px-3 py-3" data-testid="loss-settings">
      <BlockState status={status} errorMessage={query.error?.message} rows={4}>
        {form && (
          <form onSubmit={submit} className="flex max-w-2xl flex-col gap-3 text-sm">
            <p className="text-xs text-muted">
              {settings.isDefault ? t("lossPrevention.settings.defaults")
                : t("lossPrevention.settings.updated", { name: settings.updatedByName ?? "—", at: settings.updatedAtUtc ? formatDateTime(settings.updatedAtUtc) : "" })}
              {readOnly && <span className="ms-1 font-bold">{t("lossPrevention.settings.ownerOnly")}</span>}
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {FIELDS.map((field) => (
                <label key={field.name} className="flex flex-col gap-1">
                  <span className="text-xs font-bold text-ink">{t(`lossPrevention.settings.${field.name}`)}</span>
                  <FieldInput type="number" min="0" step={field.step} value={form[field.name]} disabled={readOnly} dir="ltr"
                    aria-label={t(`lossPrevention.settings.${field.name}`)} onChange={(event) => set(field.name, event.target.value)} />
                  <span className="text-xs text-muted">{t(`lossPrevention.settings.${field.name}.hint`)}</span>
                </label>
              ))}
            </div>
            <fieldset className="flex flex-col gap-2 rounded-md border border-line px-3 py-2">
              <legend className="px-1 text-xs font-bold text-ink">{t("lossPrevention.settings.ownerApproval")}</legend>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={form.ownerCashRefundApprovalEnabled} disabled={readOnly}
                  onChange={(event) => set("ownerCashRefundApprovalEnabled", event.target.checked)} />
                {t("lossPrevention.settings.ownerCashRefundApprovalEnabled")}
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-ink">{t("lossPrevention.settings.ownerCashRefundAmount")}</span>
                <FieldInput type="number" min="0" step="0.01" value={form.ownerCashRefundAmount} disabled={readOnly || !form.ownerCashRefundApprovalEnabled} dir="ltr"
                  aria-label={t("lossPrevention.settings.ownerCashRefundAmount")} onChange={(event) => set("ownerCashRefundAmount", event.target.value)} />
                <span className="text-xs text-muted">{t("lossPrevention.settings.ownerCashRefundAmount.hint")}</span>
              </label>
            </fieldset>
            {!readOnly && (
              <div className="flex items-center gap-3">
                <Button type="submit" disabled={save.isPending}>{t("lossPrevention.settings.save")}</Button>
                {saved && <span className="text-xs text-success" role="status">{t("lossPrevention.settings.saved")}</span>}
              </div>
            )}
            {save.isError && (
              <p className="text-xs text-danger" role="alert">
                {t(`lossPrevention.settings.error.${save.error?.code}`) !== `lossPrevention.settings.error.${save.error?.code}`
                  ? t(`lossPrevention.settings.error.${save.error?.code}`) : save.error?.message}
              </p>
            )}
          </form>
        )}
      </BlockState>
    </section>
  );
}
