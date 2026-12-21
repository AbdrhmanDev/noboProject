import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ExternalLink, Plus, RefreshCw, Trash2 } from "lucide-react";
import { EmptyState } from "../../../shared/components/ui";
import { Button, ControlPanel, FieldInput, ListView } from "../../../shared/components/kit";
import { useI18n } from "../../../i18n/I18nContext";
import { ROUTES } from "../../../utils/routes";
import {
  useActiveUnitsOfMeasure,
  useModifierGroupDetails,
  useProductVariantModifierGroups,
} from "../../catalog/hooks/useCatalog";
import {
  useActiveInventoryItems,
  useModifierOptionInventoryAdjustments,
  useRemoveModifierOptionInventoryAdjustment,
  useSetModifierOptionInventoryAdjustment,
} from "../hooks/useInventory";
import { parseNonZeroQuantity } from "../utils/inventoryQuantity";
import { parseYield } from "../utils/inventoryYield";
import { NetGross, YieldOverrideInput } from "./RecipeYieldCells";
import { RecipeUnitSelect } from "./RecipeUnitSelect";
import { recipeEntry } from "../utils/inventoryUnits";
import { ProductVariantPicker } from "./ProductVariantPicker";

function getErrorMessage(error, t) {
  return error?.message || t("inventory.common.requestFailed");
}

const SELECT_CLASS = "h-8 w-full border-b border-line bg-transparent text-sm text-ink outline-none focus:border-accent disabled:opacity-50";

function ManageModifiersEmptyState({ title, message, onManageModifiers }) {
  const { t } = useI18n();
  return (
    <div className="rounded-lg border border-dashed border-line p-5 text-center">
      <h3 className="text-sm font-bold text-ink">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm leading-5 text-subtle">{message}</p>
      <div className="mt-3">
        <Button size="sm" icon={<ExternalLink size={14} />} onClick={onManageModifiers}>
          {t("inventory.modifierAdjustment.manageModifiers")}
        </Button>
      </div>
    </div>
  );
}

// How a modifier option changes what a variant consumes, on the kit: pick variant, group and option, then an editable
// list of item adjustments (negative = less) and a line to add one. Same rules as before.
export function ModifierAdjustmentPanel({ companyId, canView, canConfigure, breadcrumbs = [] }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [productId, setProductId] = useState(null);
  const [productVariantId, setProductVariantId] = useState(null);
  const [modifierGroupId, setModifierGroupId] = useState(null);
  const [modifierOptionId, setModifierOptionId] = useState(null);
  const [selectedInventoryItemId, setSelectedInventoryItemId] = useState("");
  const [quantityInput, setQuantityInput] = useState("");
  const [yieldInput, setYieldInput] = useState("");
  const [entryUnitInput, setEntryUnitInput] = useState("");
  const [notice, setNotice] = useState("");

  const unitsOfMeasureQuery = useActiveUnitsOfMeasure(canView);
  const activeItemsQuery = useActiveInventoryItems(companyId, canView);
  const variantModifierGroupsQuery = useProductVariantModifierGroups(
    companyId,
    productVariantId,
    canView && Boolean(productVariantId),
  );
  const modifierGroupDetailsQuery = useModifierGroupDetails(
    companyId,
    modifierGroupId,
    canView && Boolean(modifierGroupId),
  );
  const adjustmentsQuery = useModifierOptionInventoryAdjustments(
    companyId,
    modifierOptionId,
    canView && Boolean(modifierOptionId),
  );
  const setAdjustmentMutation = useSetModifierOptionInventoryAdjustment(
    companyId,
    modifierOptionId,
  );
  const removeAdjustmentMutation = useRemoveModifierOptionInventoryAdjustment(
    companyId,
    modifierOptionId,
  );

  const uomAllowsFractional = useMemo(() => {
    const map = new Map((unitsOfMeasureQuery.data || []).map((uom) => [uom.id, uom]));
    return (unitOfMeasureId) => map.get(unitOfMeasureId)?.allowsFractionalQuantity ?? true;
  }, [unitsOfMeasureQuery.data]);

  const showNotice = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3000);
  };

  const selectProduct = (nextProductId) => {
    setProductId(nextProductId);
    setProductVariantId(null);
    setModifierGroupId(null);
    setModifierOptionId(null);
    setSelectedInventoryItemId("");
    setQuantityInput("");
    setYieldInput("");
  };

  const selectVariant = (nextVariantId) => {
    setProductVariantId(nextVariantId);
    setModifierGroupId(null);
    setModifierOptionId(null);
    setSelectedInventoryItemId("");
    setQuantityInput("");
    setYieldInput("");
  };

  const selectModifierGroup = (nextGroupId) => {
    setModifierGroupId(nextGroupId || null);
    setModifierOptionId(null);
    setSelectedInventoryItemId("");
    setQuantityInput("");
    setYieldInput("");
  };

  const selectModifierOption = (nextOptionId) => {
    setModifierOptionId(nextOptionId || null);
    setSelectedInventoryItemId("");
    setQuantityInput("");
    setYieldInput("");
  };

  // Inventory Phase 3: the delta may be entered in another unit of the same kind (-20 g for an item kept in kg).
  const submitAdjustment = async (inventoryItemId, quantityValue, yieldValue, entryUnitId) => {
    if (!inventoryItemId) {
      showNotice(t("inventory.modifierAdjustment.validation.selectItem"));
      return;
    }

    const item = (activeItemsQuery.data || []).find(
      (candidate) => candidate.inventoryItemId === inventoryItemId,
    );
    const baseUnitId = item?.baseUnitOfMeasure.id;
    const allowsFractional = item ? uomAllowsFractional(entryUnitId || baseUnitId) : true;
    const parsed = parseNonZeroQuantity(quantityValue, allowsFractional);

    if (parsed.amount === null) {
      showNotice(parsed.error);
      return;
    }
    const yieldParsed = parseYield(yieldValue, { allowsFractional, allowEmpty: true });
    if (yieldParsed.errorKey) {
      showNotice(t(yieldParsed.errorKey));
      return;
    }

    const entry = recipeEntry(unitsOfMeasureQuery.data || [], baseUnitId, entryUnitId, parsed.amount);
    if (!entry) {
      showNotice(t("inventory.units.error.notCompatible"));
      return;
    }

    try {
      await setAdjustmentMutation.mutateAsync({
        inventoryItemId,
        payload: {
          quantityDelta: entry.quantity,
          yieldPercentOverride: yieldParsed.value,
          entryUnitOfMeasureId: entry.entryUnitOfMeasureId,
          entryQuantity: entry.entryQuantity,
        },
      });
      setSelectedInventoryItemId("");
      setQuantityInput("");
      setYieldInput("");
      showNotice(t("inventory.modifierAdjustment.notice.adjustmentSaved"));
    } catch (error) {
      showNotice(getErrorMessage(error, t));
    }
  };

  const removeAdjustment = async (inventoryItemId) => {
    try {
      await removeAdjustmentMutation.mutateAsync({ inventoryItemId });
      showNotice(t("inventory.modifierAdjustment.notice.adjustmentRemoved"));
    } catch (error) {
      showNotice(getErrorMessage(error, t));
    }
  };

  const goToManageModifiers = () => {
    navigate(ROUTES.CATALOG_ADMIN, { state: { tab: "modifiers" } });
  };

  const enabledModifierGroups = (variantModifierGroupsQuery.data?.items || []).filter(
    (group) => group.isEnabled && group.modifierGroupStatus === "Active",
  );
  const modifierOptions = (modifierGroupDetailsQuery.data?.options || []).filter(
    (option) => option.status === "Active",
  );
  const adjustments = adjustmentsQuery.data?.adjustments || [];
  const configuredItemIds = new Set(adjustments.map((adjustment) => adjustment.inventoryItemId));
  const selectedItem = (activeItemsQuery.data || []).find((item) => item.inventoryItemId === selectedInventoryItemId);
  const availableItemsToAdd = (activeItemsQuery.data || []).filter(
    (item) => !configuredItemIds.has(item.inventoryItemId),
  );

  const columns = [
    { key: "code", header: t("inventory.stock.col.code"), render: (adjustment) => <span className="text-muted">{adjustment.inventoryItemCode}</span> },
    { key: "name", header: t("inventory.stock.col.item"), render: (adjustment) => <span className="font-bold">{adjustment.inventoryItemName}</span> },
    {
      key: "qty",
      header: t("inventory.modifierAdjustment.field.quantityDelta"),
      render: (adjustment) => (
        <span className="flex items-center gap-2">
          <FieldInput
            type="text"
            inputMode="decimal"
            dir="ltr"
            data-recipe-qty={adjustment.inventoryItemId}
            defaultValue={String(adjustment.entryQuantity ?? adjustment.quantityDelta)}
            disabled={!canConfigure || setAdjustmentMutation.isPending}
            aria-label={`${t("inventory.modifierAdjustment.field.quantityDelta")} ${adjustment.inventoryItemName}`}
            onClick={(event) => event.stopPropagation()}
            onBlur={(event) => {
              if (event.target.value === String(adjustment.entryQuantity ?? adjustment.quantityDelta)) return;
              submitAdjustment(adjustment.inventoryItemId, event.target.value, adjustment.yieldPercentOverride ?? "", adjustment.entryUnitOfMeasureId);
            }}
            className={`w-28 text-end ${adjustment.quantityDelta < 0 ? "text-danger" : ""}`}
          />
          <RecipeUnitSelect
            units={unitsOfMeasureQuery.data || []}
            baseUnit={adjustment.baseUnitOfMeasure}
            value={adjustment.entryUnitOfMeasureId}
            name={adjustment.inventoryItemName}
            disabled={!canConfigure || setAdjustmentMutation.isPending}
            onChange={(unitId) => {
              const input = document.querySelector(`[data-recipe-qty="${adjustment.inventoryItemId}"]`);
              submitAdjustment(adjustment.inventoryItemId, input?.value ?? String(adjustment.entryQuantity ?? adjustment.quantityDelta),
                adjustment.yieldPercentOverride ?? "", unitId);
            }}
          />
        </span>
      ),
    },
    {
      key: "yield",
      header: t("inventory.yield.override"),
      render: (adjustment) => (
        <YieldOverrideInput
          line={adjustment}
          name={adjustment.inventoryItemName}
          disabled={!canConfigure || setAdjustmentMutation.isPending || !adjustment.baseUnitOfMeasure.allowsFractionalQuantity}
          onSave={(value) => submitAdjustment(adjustment.inventoryItemId, String(adjustment.entryQuantity ?? adjustment.quantityDelta), value, adjustment.entryUnitOfMeasureId)}
        />
      ),
    },
    {
      key: "gross",
      header: t("inventory.yield.netGross"),
      render: (adjustment) => <NetGross net={adjustment.quantityDelta} line={adjustment} unitSymbol={adjustment.baseUnitOfMeasure.symbol} />,
    },
    {
      key: "remove",
      header: "",
      render: (adjustment) => (
        <Button
          size="sm"
          variant="link"
          disabled={!canConfigure || removeAdjustmentMutation.isPending}
          aria-label={t("inventory.phase1.removeLine")}
          title={t("inventory.phase1.removeLine")}
          icon={<Trash2 size={14} />}
          onClick={() => removeAdjustment(adjustment.inventoryItemId)}
        />
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <ControlPanel
        breadcrumbs={[...breadcrumbs, { label: t("inventory.modifierAdjustment.heading") }]}
        actions={
          modifierOptionId && (
            <Button size="sm" icon={<RefreshCw size={14} />} onClick={() => adjustmentsQuery.refetch()}>
              {t("inventory.common.refresh")}
            </Button>
          )
        }
      />

      {notice && (
        <div role="status" className="rounded-lg border border-accent-line bg-accent-soft px-3 py-2 text-sm text-accent">
          {notice}
        </div>
      )}

      <section className="kit-frame space-y-3 rounded-lg border border-line bg-surface p-4">
        <ProductVariantPicker
          companyId={companyId}
          enabled={canView}
          productId={productId}
          onProductChange={selectProduct}
          productVariantId={productVariantId}
          onVariantChange={selectVariant}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
            {t("inventory.modifierAdjustment.field.modifierGroup")}
            <select
              value={modifierGroupId || ""}
              onChange={(event) => selectModifierGroup(event.target.value)}
              disabled={!productVariantId || variantModifierGroupsQuery.isLoading}
              className={SELECT_CLASS}
            >
              <option value="">{t("inventory.modifierAdjustment.field.selectModifierGroupPlaceholder")}</option>
              {enabledModifierGroups.map((group) => (
                <option key={group.modifierGroupId} value={group.modifierGroupId}>
                  {group.modifierGroupName}
                </option>
              ))}
            </select>
            {!productVariantId && <span className="text-xs font-normal text-subtle">{t("inventory.modifierAdjustment.hint.selectVariantFirst")}</span>}
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
            {t("inventory.modifierAdjustment.field.modifierOption")}
            <select
              value={modifierOptionId || ""}
              onChange={(event) => selectModifierOption(event.target.value)}
              disabled={!modifierGroupId || modifierGroupDetailsQuery.isLoading}
              className={SELECT_CLASS}
            >
              <option value="">{t("inventory.modifierAdjustment.field.selectModifierOptionPlaceholder")}</option>
              {modifierOptions.map((option) => (
                <option key={option.modifierOptionId} value={option.modifierOptionId}>
                  {option.name}
                </option>
              ))}
            </select>
            {!modifierGroupId && productVariantId && <span className="text-xs font-normal text-subtle">{t("inventory.modifierAdjustment.hint.selectGroupFirst")}</span>}
          </label>
        </div>

        {productVariantId && enabledModifierGroups.length === 0 && !variantModifierGroupsQuery.isLoading && (
          <ManageModifiersEmptyState
            title={t("inventory.modifierAdjustment.emptyOptions.title")}
            message={t("inventory.modifierAdjustment.emptyOptions.messageNoGroups")}
            onManageModifiers={goToManageModifiers}
          />
        )}
        {modifierGroupId && modifierOptions.length === 0 && !modifierGroupDetailsQuery.isLoading && (
          <ManageModifiersEmptyState
            title={t("inventory.modifierAdjustment.emptyOptions.title")}
            message={t("inventory.modifierAdjustment.emptyOptions.messageNoOptions")}
            onManageModifiers={goToManageModifiers}
          />
        )}
      </section>

      {!modifierOptionId ? (
        <EmptyState title={t("inventory.modifierAdjustment.emptySelectOption.title")} message={t("inventory.modifierAdjustment.emptySelectOption.message")} />
      ) : (
        <section className="space-y-3">
          <h3 className="text-sm font-bold text-muted">{t("inventory.modifierAdjustment.subheading")}</h3>
          <ListView
            columns={columns}
            rows={adjustments}
            getRowKey={(adjustment) => adjustment.inventoryItemId}
            status={adjustmentsQuery.isLoading ? "loading" : adjustmentsQuery.isError ? "error" : "ready"}
            errorTitle={t("inventory.modifierAdjustment.loadError")}
            errorMessage={getErrorMessage(adjustmentsQuery.error, t)}
            emptyTitle={t("inventory.modifierAdjustment.emptyAdjustments")}
            emptyMessage=""
          />
          {canConfigure ? (
            <div className="kit-frame flex flex-wrap items-end gap-3 rounded-lg border border-line bg-surface p-3">
              <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
                {t("inventory.modifierAdjustment.field.addItem")}
                <select value={selectedInventoryItemId} onChange={(event) => { setSelectedInventoryItemId(event.target.value); setEntryUnitInput(""); }} disabled={activeItemsQuery.isLoading} className={`${SELECT_CLASS} w-56`}>
                  <option value="">{t("inventory.modifierAdjustment.field.selectItemPlaceholder")}</option>
                  {availableItemsToAdd.map((item) => (
                    <option key={item.inventoryItemId} value={item.inventoryItemId}>
                      {item.name} ({item.baseUnitOfMeasure.symbol})
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
                {t("inventory.modifierAdjustment.field.quantityDelta")}
                <FieldInput
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={quantityInput}
                  onChange={(event) => setQuantityInput(event.target.value)}
                  placeholder={t("inventory.modifierAdjustment.field.quantityDeltaPlaceholder")}
                  className="w-32"
                />
                {selectedItem && (
                  <RecipeUnitSelect units={unitsOfMeasureQuery.data || []} baseUnit={selectedItem.baseUnitOfMeasure} value={entryUnitInput} onChange={setEntryUnitInput} />
                )}
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
                {t("inventory.yield.override")}
                <FieldInput type="text" inputMode="decimal" dir="ltr" value={yieldInput} onChange={(event) => setYieldInput(event.target.value)} placeholder={t("inventory.yield.itemsYield")} className="w-32" />
              </label>
              <Button variant="primary" size="sm" icon={<Plus size={14} />} loading={setAdjustmentMutation.isPending} onClick={() => submitAdjustment(selectedInventoryItemId, quantityInput, yieldInput, entryUnitInput || null)}>
                {t("inventory.modifierAdjustment.action.addAdjustment")}
              </Button>
            </div>
          ) : (
            <div className="rounded-lg border border-warning bg-warning-soft px-3 py-2 text-sm text-warning">{t("inventory.modifierAdjustment.notice.configurePermissionRequired")}</div>
          )}
        </section>
      )}
    </div>
  );
}
