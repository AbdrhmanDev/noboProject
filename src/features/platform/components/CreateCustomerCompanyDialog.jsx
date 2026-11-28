import { useState } from "react";
import { X } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { useBusinessSectors } from "../../companies/hooks/useCompanies";
import { useCreateCustomerCompany } from "../hooks/usePlatform";

// NOBO support creates a customer company (customers do not register themselves). Only the basic data is required; everything else
// (financial, representative, documents) is completed later from the company page. The owner gets an email to set their own password:
// support never sees or sets it.
const VAT_PATTERN = /^3\d{13}3$/;

const EMPTY_ADDRESS = { countryCode: "SA", city: "", district: "", street: "", buildingNumber: "", additionalNumber: "", postalCode: "", shortAddress: "" };

function clean(address) {
  return Object.fromEntries(Object.entries(address).map(([key, value]) => [key, String(value ?? "").trim() || null]));
}

function Field({ label, required, children, error }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-bold text-muted">
      <span>
        {label}
        {required && <span className="text-warning"> *</span>}
      </span>
      {children}
      {error && <span className="text-[11px] font-normal text-danger">{error}</span>}
    </label>
  );
}

const inputClass = "h-10 rounded-lg border border-line bg-canvas px-3 text-sm text-ink outline-none focus:border-accent";

function AddressFields({ value, onChange, t, prefix, showShort }) {
  const set = (key) => (event) => onChange({ ...value, [key]: event.target.value });
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <Field label={t("platform.createCompany.city")} required>
        <input className={inputClass} value={value.city} onChange={set("city")} name={`${prefix}-city`} />
      </Field>
      <Field label={t("platform.createCompany.district")}>
        <input className={inputClass} value={value.district} onChange={set("district")} />
      </Field>
      <Field label={t("platform.createCompany.street")}>
        <input className={inputClass} value={value.street} onChange={set("street")} />
      </Field>
      <Field label={t("platform.createCompany.buildingNumber")}>
        <input className={inputClass} value={value.buildingNumber} onChange={set("buildingNumber")} dir="ltr" inputMode="numeric" />
      </Field>
      <Field label={t("platform.createCompany.additionalNumber")}>
        <input className={inputClass} value={value.additionalNumber} onChange={set("additionalNumber")} dir="ltr" inputMode="numeric" />
      </Field>
      <Field label={t("platform.createCompany.postalCode")}>
        <input className={inputClass} value={value.postalCode} onChange={set("postalCode")} dir="ltr" inputMode="numeric" />
      </Field>
      {showShort && (
        <Field label={t("platform.createCompany.shortAddress")}>
          <input className={inputClass} value={value.shortAddress} onChange={set("shortAddress")} dir="ltr" />
        </Field>
      )}
      <Field label={t("platform.createCompany.country")}>
        <input className={inputClass} value={value.countryCode} onChange={set("countryCode")} dir="ltr" maxLength={2} />
      </Field>
    </div>
  );
}

export function CreateCustomerCompanyDialog({ onClose, onCreated }) {
  const { t } = useI18n();
  const sectors = useBusinessSectors();
  const create = useCreateCustomerCompany();
  const [form, setForm] = useState({
    legalName: "", tradeName: "", taxNumber: "", commercialRegistrationNumber: "", businessSectorId: "",
    billingRegime: "KsaPhase1", pricesIncludeVat: "true", ownerName: "", ownerEmail: "", primaryPhone: "",
  });
  const [address, setAddress] = useState(EMPTY_ADDRESS);
  const [branch, setBranch] = useState({ name: "", code: "", phone: "", sameAddress: true, address: EMPTY_ADDRESS });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const vatRegistered = form.billingRegime === "KsaPhase1";

  const validate = () => {
    const next = {};
    const required = t("platform.createCompany.required");
    for (const key of ["legalName", "tradeName", "commercialRegistrationNumber", "businessSectorId", "ownerName", "ownerEmail"])
      if (!form[key].trim()) next[key] = required;
    if (!address.city.trim()) next.city = required;
    if (!branch.name.trim()) next.branchName = required;
    if (!branch.code.trim()) next.branchCode = required;
    if (!branch.sameAddress && !branch.address.city.trim()) next.branchCity = required;
    const vat = form.taxNumber.trim();
    if (vatRegistered && !vat) next.taxNumber = required;
    else if (vat && !VAT_PATTERN.test(vat)) next.taxNumber = t("platform.createCompany.vatInvalid");
    // Any valid address, "+" included (e.g. owner+shop@example.com).
    if (form.ownerEmail.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.ownerEmail.trim())) next.ownerEmail = t("platform.createCompany.emailInvalid");
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event) => {
    event.preventDefault();
    setServerError("");
    if (!validate()) return;
    try {
      const result = await create.mutateAsync({
        legalName: form.legalName.trim(),
        tradeName: form.tradeName.trim(),
        taxNumber: form.taxNumber.trim() || null,
        commercialRegistrationNumber: form.commercialRegistrationNumber.trim(),
        businessSectorId: form.businessSectorId,
        billingRegime: form.billingRegime,
        pricesIncludeVat: vatRegistered ? form.pricesIncludeVat === "true" : null,
        registeredAddress: clean(address),
        firstBranch: {
          name: branch.name.trim(),
          code: branch.code.trim(),
          phone: branch.phone.trim() || null,
          address: clean(branch.sameAddress ? { ...address, shortAddress: "" } : branch.address),
        },
        ownerName: form.ownerName.trim(),
        ownerEmail: form.ownerEmail.trim(),
        primaryPhone: form.primaryPhone.trim() || null,
      });
      onCreated(result);
    } catch (error) {
      const code = error?.code;
      const key = `platform.createCompany.error.${code}`;
      const known = code ? t(key) : key;
      setServerError(code ? `${known !== key ? known : error?.message || code} (${code})` : error?.message || t("platform.error.message"));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4" role="dialog" aria-modal="true">
      <form onSubmit={submit} className="w-full max-w-3xl space-y-4 rounded-2xl bg-surface p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black text-ink">{t("platform.createCompany.title")}</h2>
          <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-lg border border-line text-muted" aria-label={t("platform.createCompany.cancel")}>
            <X size={16} />
          </button>
        </div>
        <p className="text-xs text-subtle">{t("platform.createCompany.help")}</p>

        <section className="space-y-2">
          <h3 className="text-sm font-black text-ink">{t("platform.createCompany.identity")}</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            <Field label={t("platform.createCompany.legalName")} required error={errors.legalName}>
              <input className={inputClass} value={form.legalName} onChange={set("legalName")} />
            </Field>
            <Field label={t("platform.createCompany.tradeName")} required error={errors.tradeName}>
              <input className={inputClass} value={form.tradeName} onChange={set("tradeName")} />
            </Field>
            <Field label={t("platform.createCompany.sector")} required error={errors.businessSectorId}>
              <select className={inputClass} value={form.businessSectorId} onChange={set("businessSectorId")}>
                <option value="">—</option>
                {(sectors.data ?? []).map((sector) => (
                  <option key={sector.id} value={sector.id}>{sector.name}</option>
                ))}
              </select>
            </Field>
            <Field label={t("platform.createCompany.cr")} required error={errors.commercialRegistrationNumber}>
              <input className={inputClass} value={form.commercialRegistrationNumber} onChange={set("commercialRegistrationNumber")} dir="ltr" />
            </Field>
            <Field label={t("platform.createCompany.regime")} required>
              <select className={inputClass} value={form.billingRegime} onChange={set("billingRegime")}>
                <option value="KsaPhase1">{t("platform.createCompany.regime.KsaPhase1")}</option>
                <option value="NotVatRegistered">{t("platform.createCompany.regime.NotVatRegistered")}</option>
              </select>
            </Field>
            <Field label={t("platform.createCompany.vat")} required={vatRegistered} error={errors.taxNumber}>
              <input className={inputClass} value={form.taxNumber} onChange={set("taxNumber")} dir="ltr" inputMode="numeric" placeholder="3XXXXXXXXXXXXX3" />
            </Field>
            {vatRegistered && (
              <Field label={t("platform.createCompany.pricesIncludeVat")} required>
                <select className={inputClass} value={form.pricesIncludeVat} onChange={set("pricesIncludeVat")}>
                  <option value="true">{t("platform.createCompany.yes")}</option>
                  <option value="false">{t("platform.createCompany.no")}</option>
                </select>
              </Field>
            )}
            <Field label={t("platform.createCompany.phone")}>
              <input className={inputClass} value={form.primaryPhone} onChange={set("primaryPhone")} dir="ltr" />
            </Field>
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-black text-ink">{t("platform.createCompany.address")}</h3>
          <AddressFields value={address} onChange={setAddress} t={t} prefix="company" showShort />
          {errors.city && <p className="text-[11px] text-danger">{t("platform.createCompany.city")}: {errors.city}</p>}
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-black text-ink">{t("platform.createCompany.firstBranch")}</h3>
          <div className="grid gap-2 sm:grid-cols-3">
            <Field label={t("platform.createCompany.branchName")} required error={errors.branchName}>
              <input className={inputClass} value={branch.name} onChange={(e) => setBranch({ ...branch, name: e.target.value })} />
            </Field>
            <Field label={t("platform.createCompany.branchCode")} required error={errors.branchCode}>
              <input className={inputClass} value={branch.code} onChange={(e) => setBranch({ ...branch, code: e.target.value })} dir="ltr" />
            </Field>
            <Field label={t("platform.createCompany.branchPhone")}>
              <input className={inputClass} value={branch.phone} onChange={(e) => setBranch({ ...branch, phone: e.target.value })} dir="ltr" />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-xs font-bold text-muted">
            <input type="checkbox" checked={branch.sameAddress} onChange={(e) => setBranch({ ...branch, sameAddress: e.target.checked })} />
            {t("platform.createCompany.sameAddress")}
          </label>
          {!branch.sameAddress && (
            <AddressFields value={branch.address} onChange={(next) => setBranch({ ...branch, address: next })} t={t} prefix="branch" showShort={false} />
          )}
          {errors.branchCity && <p className="text-[11px] text-danger">{t("platform.createCompany.city")}: {errors.branchCity}</p>}
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-black text-ink">{t("platform.createCompany.owner")}</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            <Field label={t("platform.createCompany.ownerName")} required error={errors.ownerName}>
              <input className={inputClass} value={form.ownerName} onChange={set("ownerName")} />
            </Field>
            <Field label={t("platform.createCompany.ownerEmail")} required error={errors.ownerEmail}>
              <input className={inputClass} value={form.ownerEmail} onChange={set("ownerEmail")} dir="ltr" type="text" inputMode="email" autoComplete="off" />
            </Field>
          </div>
          <p className="text-xs text-subtle">{t("platform.createCompany.ownerHelp")}</p>
        </section>

        {serverError && <div className="rounded-lg border border-danger bg-danger-soft p-2 text-xs text-danger">{serverError}</div>}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-10 rounded-lg border border-line px-4 text-sm font-bold text-ink">
            {t("platform.createCompany.cancel")}
          </button>
          <button type="submit" disabled={create.isPending} className="h-10 rounded-lg bg-accent px-5 text-sm font-black text-white disabled:opacity-50">
            {create.isPending ? t("platform.createCompany.creating") : t("platform.createCompany.submit")}
          </button>
        </div>
      </form>
    </div>
  );
}
