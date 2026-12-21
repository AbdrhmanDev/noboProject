import { useState } from "react";
import { CircleCheck, CirclePause, Plus } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "../../../i18n/I18nContext";
import { Button, ControlPanel, FieldInput, ListView, StatusBadge } from "../../../shared/components/kit";
import { useInventorySettings } from "../api/inventoryPhase0Api";
import { inventoryCountsApi, useCategories, useCategoryMutation } from "../api/inventoryCountsApi";
import { inventoryTransfersApi } from "../api/inventoryTransfersApi";
import { inventoryReorderApi } from "../api/inventoryReorderApi";
import { useAllSuppliers } from "../../procurement/hooks/useSuppliers";

const SELECT = "h-8 rounded-md border border-line bg-canvas px-2 text-sm text-ink disabled:opacity-50";
const apiError = (error, t) => {
  const code = error?.response?.data?.errors?.[0]?.code;
  const key = code ? `inventory.counts.errors.${code}` : "";
  const message = key ? t(key) : "";
  return message && message !== key ? message : error?.response?.data?.errors?.[0]?.message || t("inventory.phase1.error");
};

// Inventory item categories (count scope, report grouping): add, rename / reorder in place, suspend or activate.
export function InventoryCategoriesPanel({ companyId, canConfigure }) {
  const { t } = useI18n();
  const categoriesQuery = useCategories(companyId);
  const [name, setName] = useState("");
  const create = useCategoryMutation(companyId, () => inventoryCountsApi.createCategory(companyId, name.trim(), (categoriesQuery.data?.length ?? 0) + 1));
  const update = useCategoryMutation(companyId, (category) => inventoryCountsApi.updateCategory(companyId, category.id, category.name, category.sortOrder, category.status));
  const change = (category, patch) => update.mutate({ ...category, ...patch }, { onError: (error) => toast.error(apiError(error, t)) });

  const columns = [
    {
      key: "name",
      header: t("inventory.categories.name"),
      render: (category) =>
        canConfigure ? (
          <FieldInput
            defaultValue={category.name}
            maxLength={100}
            aria-label={`${t("inventory.categories.name")} ${category.name}`}
            onBlur={(event) => event.target.value.trim() && event.target.value.trim() !== category.name && change(category, { name: event.target.value.trim() })}
            className="w-64"
          />
        ) : (
          <span className="font-bold">{category.name}</span>
        ),
    },
    {
      key: "sort",
      header: t("inventory.locations.field.sortOrder"),
      render: (category) =>
        canConfigure ? (
          <FieldInput
            type="number"
            min="0"
            defaultValue={category.sortOrder}
            aria-label={`${t("inventory.locations.field.sortOrder")} ${category.name}`}
            onBlur={(event) => Number(event.target.value) !== category.sortOrder && Number(event.target.value) >= 0 && change(category, { sortOrder: Number(event.target.value) })}
            className="w-20"
          />
        ) : (
          category.sortOrder
        ),
    },
    {
      key: "status",
      header: t("inventory.phase1.col.status"),
      render: (category) => <StatusBadge tone={category.status === "Active" ? "success" : "warning"}>{t(category.status === "Active" ? "inventory.common.active" : "inventory.common.suspended")}</StatusBadge>,
    },
    ...(canConfigure
      ? [{
          key: "toggle",
          header: "",
          render: (category) => (
            <Button
              size="sm"
              variant="link"
              icon={category.status === "Active" ? <CirclePause size={14} /> : <CircleCheck size={14} />}
              onClick={() => change(category, { status: category.status === "Active" ? "Suspended" : "Active" })}
            >
              {category.status === "Active" ? t("inventory.common.suspend") : t("inventory.common.activate")}
            </Button>
          ),
        }]
      : []),
  ];

  return (
    <div className="space-y-3">
      <ControlPanel breadcrumbs={[{ label: t("inventory.admin.tabs.categories") }]} />
      <p className="text-sm text-muted">{t("inventory.categories.intro")}</p>
      {canConfigure && (
        <form
          className="kit-frame flex flex-wrap items-end gap-2 border border-line bg-surface p-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!name.trim()) return;
            create.mutate(undefined, { onSuccess: () => setName(""), onError: (error) => toast.error(apiError(error, t)) });
          }}
        >
          <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
            {t("inventory.categories.newName")}
            <FieldInput value={name} maxLength={100} onChange={(event) => setName(event.target.value)} className="w-64" />
          </label>
          <Button type="submit" size="sm" variant="primary" icon={<Plus size={14} />} loading={create.isPending} disabled={!name.trim()}>
            {t("inventory.categories.add")}
          </Button>
        </form>
      )}
      <ListView
        columns={columns}
        rows={categoriesQuery.data ?? []}
        getRowKey={(category) => category.id}
        status={categoriesQuery.isLoading ? "loading" : categoriesQuery.isError ? "error" : "ready"}
        emptyTitle={t("inventory.categories.emptyTitle")}
        emptyMessage={t("inventory.categories.emptyMessage")}
      />
    </div>
  );
}

// On the item form: its category and barcode (scanned in the count screen).
export function ItemTagsField({ companyId, item, canConfigure }) {
  const { t } = useI18n();
  const categoriesQuery = useCategories(companyId);
  const [categoryId, setCategoryId] = useState(null);
  const [barcode, setBarcode] = useState(null);
  const currentCategory = categoryId ?? item.categoryId ?? "";
  const currentBarcode = barcode ?? item.barcode ?? "";
  const dirty = currentCategory !== (item.categoryId ?? "") || currentBarcode.trim() !== (item.barcode ?? "");
  const save = useCategoryMutation(companyId, () => inventoryCountsApi.setItemTags(companyId, item.inventoryItemId, currentCategory || null, currentBarcode.trim() || null));
  const categories = (categoriesQuery.data ?? []).filter((category) => category.status === "Active" || category.id === item.categoryId);
  return (
    <div className="kit-frame flex flex-wrap items-end gap-3 border border-line p-3">
      <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
        {t("inventory.counts.category")}
        <select className={SELECT} value={currentCategory} disabled={!canConfigure} onChange={(event) => setCategoryId(event.target.value)} aria-label={t("inventory.counts.category")}>
          <option value="">{t("inventory.categories.none")}</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
        {t("inventory.categories.barcode")}
        <FieldInput value={currentBarcode} dir="ltr" maxLength={64} disabled={!canConfigure} onChange={(event) => setBarcode(event.target.value)} className="w-48" />
      </label>
      {canConfigure && (
        <Button
          size="sm"
          disabled={!dirty}
          loading={save.isPending}
          onClick={() =>
            save.mutate(undefined, {
              onSuccess: () => {
                setCategoryId(null);
                setBarcode(null);
                toast.success(t("inventory.phase1.saved"));
              },
              onError: (error) => toast.error(apiError(error, t)),
            })
          }
        >
          {t("inventory.phase1.save")}
        </Button>
      )}
    </div>
  );
}

// In inventory settings: when a count line is highlighted in review (percent of the expected quantity, or value). 0 turns a check off.
export function CountThresholdsField({ companyId, canConfigure }) {
  const { t } = useI18n();
  const settings = useInventorySettings(companyId);
  const [percent, setPercent] = useState(null);
  const [value, setValue] = useState(null);
  const currentPercent = percent ?? String(settings.data?.countVariancePercentThreshold ?? 5);
  const currentValue = value ?? String(settings.data?.countVarianceValueThreshold ?? 50);
  const save = useCategoryMutation(companyId, () => inventoryCountsApi.setCountThresholds(companyId, Number(currentPercent), Number(currentValue)));
  const invalid = !(Number(currentPercent) >= 0 && Number(currentPercent) <= 1000 && Number(currentValue) >= 0) || currentPercent === "" || currentValue === "";
  return (
    <section className="kit-frame kit-surface max-w-2xl space-y-3 border border-line p-4" aria-label={t("inventory.settings.countTitle")}>
      <h2 className="text-sm font-bold text-ink">{t("inventory.settings.countTitle")}</h2>
      <p className="text-xs text-muted">{t("inventory.settings.countHint")}</p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
          {t("inventory.settings.countPercent")}
          <FieldInput type="number" min="0" max="1000" step="0.1" dir="ltr" value={currentPercent} disabled={!canConfigure} onChange={(event) => setPercent(event.target.value)} className="w-28" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
          {t("inventory.settings.countValue")}
          <FieldInput type="number" min="0" step="0.01" dir="ltr" value={currentValue} disabled={!canConfigure} onChange={(event) => setValue(event.target.value)} className="w-28" />
        </label>
        <Button
          size="sm"
          disabled={!canConfigure || invalid || (percent === null && value === null)}
          loading={save.isPending}
          onClick={() =>
            save.mutate(undefined, {
              onSuccess: () => {
                setPercent(null);
                setValue(null);
                toast.success(t("inventory.settings.saved"));
              },
              onError: (error) => toast.error(apiError(error, t)),
            })
          }
        >
          {t("inventory.settings.save")}
        </Button>
      </div>
    </section>
  );
}

// In inventory settings: after how many hours a transfer still in transit shows in the dashboard's "Needs attention" (both branches).
export function TransitAlertField({ companyId, canConfigure }) {
  const { t } = useI18n();
  const settings = useInventorySettings(companyId);
  const [hours, setHours] = useState(null);
  const current = hours ?? String(settings.data?.transitAlertHours ?? 48);
  const save = useCategoryMutation(companyId, () => inventoryTransfersApi.setTransitAlertHours(companyId, Number(current)));
  const invalid = !/^\d+$/.test(current) || Number(current) < 1 || Number(current) > 2160;
  return (
    <section className="kit-frame kit-surface max-w-2xl space-y-3 border border-line p-4" aria-label={t("inventory.settings.transitTitle")}>
      <h2 className="text-sm font-bold text-ink">{t("inventory.settings.transitTitle")}</h2>
      <p className="text-xs text-muted">{t("inventory.settings.transitHint")}</p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
          {t("inventory.settings.transitHours")}
          <FieldInput type="number" min="1" max="2160" step="1" dir="ltr" value={current} disabled={!canConfigure} onChange={(event) => setHours(event.target.value)} className="w-28" />
        </label>
        <Button
          size="sm"
          disabled={!canConfigure || invalid || hours === null}
          loading={save.isPending}
          onClick={() =>
            save.mutate(undefined, {
              onSuccess: () => {
                setHours(null);
                toast.success(t("inventory.settings.saved"));
              },
              onError: (error) => toast.error(apiError(error, t)),
            })
          }
        >
          {t("inventory.settings.save")}
        </Button>
      </div>
    </section>
  );
}

// On the item form: the preferred supplier (suggested purchases are grouped by it) and the order multiple (a carton of 12, a 25 kg sack).
export function ItemPurchasingField({ companyId, item, canConfigure }) {
  const { t } = useI18n();
  const suppliersQuery = useAllSuppliers(companyId, { status: "Active" });
  const [supplier, setSupplier] = useState(null);
  const [multiple, setMultiple] = useState(null);
  const currentSupplier = supplier ?? item.preferredSupplierId ?? "";
  const currentMultiple = multiple ?? (item.orderMultiple === null || item.orderMultiple === undefined ? "" : String(item.orderMultiple));
  const dirty = currentSupplier !== (item.preferredSupplierId ?? "") || currentMultiple.trim() !== (item.orderMultiple == null ? "" : String(item.orderMultiple));
  const parsedMultiple = currentMultiple.trim() === "" ? null : Number(currentMultiple.trim().replace(",", "."));
  const invalid = parsedMultiple !== null && !(parsedMultiple > 0);
  const save = useCategoryMutation(companyId, () => inventoryReorderApi.setPurchasing(companyId, item.inventoryItemId, currentSupplier || null, parsedMultiple));
  const suppliers = suppliersQuery.data ?? [];
  return (
    <div className="kit-frame flex flex-wrap items-end gap-3 border border-line p-3">
      <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
        {t("inventory.reorder.preferredSupplier")}
        <select className={SELECT} value={currentSupplier} disabled={!canConfigure} onChange={(event) => setSupplier(event.target.value)} aria-label={t("inventory.reorder.preferredSupplier")}>
          <option value="">{t("inventory.reorder.noSupplier")}</option>
          {item.preferredSupplierId && !suppliers.some((entry) => entry.supplierId === item.preferredSupplierId) && (
            <option value={item.preferredSupplierId}>{t("inventory.reorder.supplierUnavailable")}</option>
          )}
          {suppliers.map((entry) => (
            <option key={entry.supplierId} value={entry.supplierId}>
              {entry.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
        {t("inventory.reorder.orderMultiple")}
        <FieldInput value={currentMultiple} inputMode="decimal" dir="ltr" disabled={!canConfigure} onChange={(event) => setMultiple(event.target.value)} className="w-28" aria-label={t("inventory.reorder.orderMultiple")} />
      </label>
      {canConfigure && (
        <Button
          size="sm"
          disabled={!dirty || invalid}
          loading={save.isPending}
          onClick={() =>
            save.mutate(undefined, {
              onSuccess: () => {
                setSupplier(null);
                setMultiple(null);
                toast.success(t("inventory.phase1.saved"));
              },
              onError: (error) => toast.error(apiError(error, t)),
            })
          }
        >
          {t("inventory.phase1.save")}
        </Button>
      )}
      {suppliersQuery.isError && <span className="text-xs text-muted">{t("inventory.reorder.suppliersUnavailable")}</span>}
    </div>
  );
}
