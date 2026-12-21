import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "../../../i18n/I18nContext";
import { Button, FieldInput, ListView, StatusBadge } from "../../../shared/components/kit";
import { useItemUnitMutations, useItemUnits } from "../api/inventoryItemUnitsApi";
import { describeUnit } from "../utils/inventoryUnits";

const ERROR_KEYS = {
  "InventoryItemUnit.NameInvalid": "inventory.units.error.name",
  "InventoryItemUnit.NameTaken": "inventory.units.error.nameTaken",
  "InventoryItemUnit.FactorInvalid": "inventory.units.error.factor",
  "InventoryItemUnit.TooMany": "inventory.units.error.tooMany",
  "InventoryItemUnit.Used": "inventory.units.error.used",
  "InventoryItemUnit.Inactive": "inventory.units.error.inactive",
};

const EMPTY = { unitId: null, name: "", factor: "", isDefault: false };

// The item's purchase units (a carton = 24 cans), Odoo style: the list, and with Inventory.Configure a line to add or change one.
// A unit used on a purchase order or a count is deactivated, never removed; the default purchase unit rounds suggested purchases.
export function ItemPurchaseUnits({ companyId, itemId, canConfigure }) {
  const { t } = useI18n();
  const query = useItemUnits(companyId, itemId);
  const { save, setActive, remove } = useItemUnitMutations(companyId, itemId);
  const [draft, setDraft] = useState(EMPTY);
  const data = query.data;
  const baseSymbol = data?.baseUnitSymbol || "";

  const fail = (error) => toast.error(t(ERROR_KEYS[error?.response?.data?.errors?.[0]?.code] || "inventory.units.error.generic"));

  const submit = () => {
    const factor = Number(String(draft.factor).replace(",", "."));
    if (!draft.name.trim()) return toast.error(t("inventory.units.error.name"));
    if (!Number.isFinite(factor) || factor <= 0) return toast.error(t("inventory.units.error.factor"));
    if (data?.allowsFractionalQuantity === false && !Number.isInteger(factor)) return toast.error(t("inventory.units.error.factor"));
    save.mutate(
      { unitId: draft.unitId, body: { name: draft.name.trim(), factorToBase: factor, isDefaultPurchaseUnit: draft.isDefault } },
      { onSuccess: () => { setDraft(EMPTY); toast.success(t("inventory.phase1.saved")); }, onError: fail },
    );
  };

  const columns = [
    { key: "name", header: t("inventory.units.name"), render: (unit) => <span className="font-bold">{unit.name}</span> },
    { key: "size", header: t("inventory.units.size"), render: (unit) => <span className="kit-num" dir="ltr">{describeUnit(unit, baseSymbol)}</span> },
    {
      key: "state",
      header: t("inventory.units.state"),
      render: (unit) => (
        <span className="flex flex-wrap gap-1">
          {unit.isDefaultPurchaseUnit && <StatusBadge tone="success">{t("inventory.units.default")}</StatusBadge>}
          {!unit.isActive && <StatusBadge tone="neutral">{t("inventory.units.inactive")}</StatusBadge>}
          {unit.isUsed && <StatusBadge tone="info">{t("inventory.units.used")}</StatusBadge>}
        </span>
      ),
    },
    {
      key: "actions",
      header: "",
      render: (unit) =>
        canConfigure && (
          <span className="flex flex-wrap gap-1">
            <Button size="sm" variant="link" onClick={() => setDraft({ unitId: unit.itemUnitId, name: unit.name, factor: String(unit.factorToBase), isDefault: unit.isDefaultPurchaseUnit })}>
              {t("inventory.phase1.edit")}
            </Button>
            <Button size="sm" variant="link" onClick={() => setActive.mutate({ unitId: unit.itemUnitId, active: !unit.isActive }, { onError: fail })}>
              {unit.isActive ? t("inventory.units.deactivate") : t("inventory.units.activate")}
            </Button>
            {!unit.isUsed && (
              <Button size="sm" variant="link" onClick={() => remove.mutate({ unitId: unit.itemUnitId }, { onError: fail })}>
                {t("inventory.phase1.removeLine")}
              </Button>
            )}
          </span>
        ),
    },
  ];

  return (
    <div className="space-y-2">
      <p className="text-sm text-muted">{t("inventory.units.hint", { base: baseSymbol })}</p>
      <ListView
        label={t("inventory.units.title")}
        columns={columns}
        rows={data?.units ?? []}
        getRowKey={(unit) => unit.itemUnitId}
        status={query.isLoading ? "loading" : query.isError ? "error" : "ready"}
        emptyTitle={t("inventory.units.empty")}
        emptyMessage=""
      />
      {canConfigure && (
        <div className="kit-frame flex flex-wrap items-end gap-3 rounded-lg border border-line bg-surface p-3">
          <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
            {t("inventory.units.name")}
            <FieldInput value={draft.name} maxLength={50} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder={t("inventory.units.namePlaceholder")} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
            {t("inventory.units.factor", { base: baseSymbol })}
            <FieldInput type="text" inputMode="decimal" dir="ltr" className="w-28" value={draft.factor} onChange={(event) => setDraft({ ...draft, factor: event.target.value })} />
          </label>
          <label className="flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={draft.isDefault} onChange={(event) => setDraft({ ...draft, isDefault: event.target.checked })} />
            {t("inventory.units.default")}
          </label>
          <Button size="sm" variant="primary" icon={draft.unitId ? null : <Plus size={14} />} loading={save.isPending} onClick={submit}>
            {draft.unitId ? t("inventory.phase1.save") : t("inventory.units.add")}
          </Button>
          {draft.unitId && (
            <Button size="sm" variant="link" onClick={() => setDraft(EMPTY)}>
              {t("inventory.phase1.cancel")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
