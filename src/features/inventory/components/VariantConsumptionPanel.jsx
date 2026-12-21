import { useMemo, useState } from "react";
import { Plus, RefreshCw, Trash2 } from "lucide-react";
import { EmptyState } from "../../../shared/components/ui";
import { Button, ControlPanel, FieldInput, ListView } from "../../../shared/components/kit";
import { useI18n } from "../../../i18n/I18nContext";
import { useActiveUnitsOfMeasure } from "../../catalog/hooks/useCatalog";
import {
  useActiveInventoryItems,
  useProductVariantInventoryConsumption,
  useRemoveProductVariantInventoryComponent,
  useSetProductVariantInventoryComponent,
} from "../hooks/useInventory";
import { parsePositiveQuantity } from "../utils/inventoryQuantity";
import { parseYield } from "../utils/inventoryYield";
import { NetGross, YieldOverrideInput } from "./RecipeYieldCells";
import { RecipeUnitSelect } from "./RecipeUnitSelect";
import { recipeEntry } from "../utils/inventoryUnits";
import { ProductVariantPicker } from "./ProductVariantPicker";

const SELECT_CLASS = "h-8 w-56 border-b border-line bg-transparent text-sm text-ink outline-none focus:border-accent disabled:opacity-50";
const errorMessage = (error, t) => error?.message || t("inventory.common.requestFailed");

// What one product variant consumes per sales unit (its recipe), on the kit: pick the variant, then an editable list
// of components (quantity saved on leaving the field) and a line to add one. Same rules as before.
export function VariantConsumptionPanel({ companyId, canView, canConfigure, breadcrumbs = [] }) {
  const { t } = useI18n();
  const [productId, setProductId] = useState(null);
  const [productVariantId, setProductVariantId] = useState(null);
  const [selectedInventoryItemId, setSelectedInventoryItemId] = useState("");
  const [quantityInput, setQuantityInput] = useState("");
  const [yieldInput, setYieldInput] = useState("");
  const [entryUnitInput, setEntryUnitInput] = useState("");
  const [notice, setNotice] = useState("");

  const unitsOfMeasureQuery = useActiveUnitsOfMeasure(canView);
  const activeItemsQuery = useActiveInventoryItems(companyId, canView);
  const consumptionQuery = useProductVariantInventoryConsumption(companyId, productVariantId, canView && Boolean(productVariantId));
  const setComponentMutation = useSetProductVariantInventoryComponent(companyId, productVariantId);
  const removeComponentMutation = useRemoveProductVariantInventoryComponent(companyId, productVariantId);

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
    setSelectedInventoryItemId("");
    setQuantityInput("");
    setYieldInput("");
  };
  const selectVariant = (nextVariantId) => {
    setProductVariantId(nextVariantId);
    setSelectedInventoryItemId("");
    setQuantityInput("");
  };

  // Inventory Phase 3: the quantity may be entered in another unit of the same kind (150 g for an item kept in kg); it is saved in the base
  // unit and the entry is kept to show the line as entered.
  const submitComponent = async (inventoryItemId, quantityValue, yieldValue, entryUnitId) => {
    if (!inventoryItemId) {
      showNotice(t("inventory.variantConsumption.validation.selectItem"));
      return;
    }
    const item = (activeItemsQuery.data || []).find((candidate) => candidate.inventoryItemId === inventoryItemId);
    const baseUnitId = item?.baseUnitOfMeasure.id;
    const allowsFractional = item ? uomAllowsFractional(entryUnitId || baseUnitId) : true;
    const parsed = parsePositiveQuantity(quantityValue, allowsFractional);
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
      await setComponentMutation.mutateAsync({
        inventoryItemId,
        payload: {
          quantityPerSalesUnit: entry.quantity,
          yieldPercentOverride: yieldParsed.value,
          entryUnitOfMeasureId: entry.entryUnitOfMeasureId,
          entryQuantity: entry.entryQuantity,
        },
      });
      setSelectedInventoryItemId("");
      setQuantityInput("");
      setYieldInput("");
      setEntryUnitInput("");
      showNotice(t("inventory.variantConsumption.notice.componentSaved"));
    } catch (error) {
      showNotice(errorMessage(error, t));
    }
  };

  const removeComponent = async (inventoryItemId) => {
    try {
      await removeComponentMutation.mutateAsync({ inventoryItemId });
      showNotice(t("inventory.variantConsumption.notice.componentRemoved"));
    } catch (error) {
      showNotice(errorMessage(error, t));
    }
  };

  const components = consumptionQuery.data?.components || [];
  const configuredItemIds = new Set(components.map((component) => component.inventoryItemId));
  const selectedItem = (activeItemsQuery.data || []).find((item) => item.inventoryItemId === selectedInventoryItemId);
  const availableItemsToAdd = (activeItemsQuery.data || []).filter((item) => !configuredItemIds.has(item.inventoryItemId));

  const columns = [
    { key: "code", header: t("inventory.stock.col.code"), render: (component) => <span className="text-muted">{component.code}</span> },
    { key: "name", header: t("inventory.stock.col.item"), render: (component) => <span className="font-bold">{component.name}</span> },
    {
      key: "qty",
      header: t("inventory.variantConsumption.field.quantityPerSalesUnit"),
      render: (component) => (
        <span className="flex items-center gap-2">
          <FieldInput
            type="text"
            inputMode="decimal"
            dir="ltr"
            data-recipe-qty={component.inventoryItemId}
            defaultValue={String(component.entryQuantity ?? component.quantityPerSalesUnit)}
            disabled={!canConfigure || setComponentMutation.isPending}
            aria-label={`${t("inventory.variantConsumption.field.quantityPerSalesUnit")} ${component.name}`}
            onClick={(event) => event.stopPropagation()}
            onBlur={(event) => {
              if (event.target.value === String(component.entryQuantity ?? component.quantityPerSalesUnit)) return;
              submitComponent(component.inventoryItemId, event.target.value, component.yieldPercentOverride ?? "", component.entryUnitOfMeasureId);
            }}
            className="w-28 text-end"
          />
          <RecipeUnitSelect
            units={unitsOfMeasureQuery.data || []}
            baseUnit={component.baseUnitOfMeasure}
            value={component.entryUnitOfMeasureId}
            name={component.name}
            disabled={!canConfigure || setComponentMutation.isPending}
            onChange={(unitId) => {
              const input = document.querySelector(`[data-recipe-qty="${component.inventoryItemId}"]`);
              submitComponent(component.inventoryItemId, input?.value ?? String(component.entryQuantity ?? component.quantityPerSalesUnit), component.yieldPercentOverride ?? "", unitId);
            }}
          />
        </span>
      ),
    },
    {
      key: "yield",
      header: t("inventory.yield.override"),
      render: (component) => (
        <YieldOverrideInput
          line={component}
          name={component.name}
          disabled={!canConfigure || setComponentMutation.isPending || !component.baseUnitOfMeasure.allowsFractionalQuantity}
          onSave={(value) => submitComponent(component.inventoryItemId, String(component.entryQuantity ?? component.quantityPerSalesUnit), value, component.entryUnitOfMeasureId)}
        />
      ),
    },
    {
      key: "gross",
      header: t("inventory.yield.netGross"),
      render: (component) => <NetGross net={component.quantityPerSalesUnit} line={component} unitSymbol={component.baseUnitOfMeasure.symbol} />,
    },
    {
      key: "remove",
      header: "",
      render: (component) => (
        <Button
          size="sm"
          variant="link"
          disabled={!canConfigure || removeComponentMutation.isPending}
          aria-label={t("inventory.phase1.removeLine")}
          title={t("inventory.phase1.removeLine")}
          icon={<Trash2 size={14} />}
          onClick={() => removeComponent(component.inventoryItemId)}
        />
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <ControlPanel
        breadcrumbs={[...breadcrumbs, { label: t("inventory.variantConsumption.heading") }]}
        actions={
          productVariantId && (
            <Button size="sm" icon={<RefreshCw size={14} />} onClick={() => consumptionQuery.refetch()}>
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

      <section className="kit-frame rounded-lg border border-line bg-surface p-4">
        <ProductVariantPicker
          companyId={companyId}
          enabled={canView}
          productId={productId}
          onProductChange={selectProduct}
          productVariantId={productVariantId}
          onVariantChange={selectVariant}
        />
      </section>

      {!productVariantId ? (
        <EmptyState title={t("inventory.variantConsumption.emptySelectVariant.title")} message={t("inventory.variantConsumption.emptySelectVariant.message")} />
      ) : (
        <section className="space-y-3">
          <h3 className="text-sm font-bold text-muted">{t("inventory.variantConsumption.subheading")}</h3>
          <ListView
            columns={columns}
            rows={components}
            getRowKey={(component) => component.inventoryItemId}
            status={consumptionQuery.isLoading ? "loading" : consumptionQuery.isError ? "error" : "ready"}
            errorTitle={t("inventory.variantConsumption.loadError")}
            errorMessage={errorMessage(consumptionQuery.error, t)}
            emptyTitle={t("inventory.variantConsumption.emptyComponents")}
            emptyMessage=""
          />
          {canConfigure ? (
            <div className="kit-frame flex flex-wrap items-end gap-3 rounded-lg border border-line bg-surface p-3">
              <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
                {t("inventory.variantConsumption.field.addItem")}
                <select value={selectedInventoryItemId} onChange={(event) => { setSelectedInventoryItemId(event.target.value); setEntryUnitInput(""); }} disabled={activeItemsQuery.isLoading} className={SELECT_CLASS}>
                  <option value="">{t("inventory.variantConsumption.field.selectItemPlaceholder")}</option>
                  {availableItemsToAdd.map((item) => (
                    <option key={item.inventoryItemId} value={item.inventoryItemId}>
                      {item.name} ({item.baseUnitOfMeasure.symbol})
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
                {t("inventory.variantConsumption.field.quantityPerSalesUnit")}
                <span className="flex items-center gap-1.5">
                  <FieldInput type="text" inputMode="decimal" dir="ltr" value={quantityInput} onChange={(event) => setQuantityInput(event.target.value)} placeholder="0.00" className="w-32" />
                  {selectedItem && (
                    <RecipeUnitSelect units={unitsOfMeasureQuery.data || []} baseUnit={selectedItem.baseUnitOfMeasure} value={entryUnitInput} onChange={setEntryUnitInput} />
                  )}
                </span>
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold text-muted">
                {t("inventory.yield.override")}
                <FieldInput type="text" inputMode="decimal" dir="ltr" value={yieldInput} onChange={(event) => setYieldInput(event.target.value)} placeholder={t("inventory.yield.itemsYield")} className="w-32" />
              </label>
              <Button variant="primary" size="sm" icon={<Plus size={14} />} loading={setComponentMutation.isPending} onClick={() => submitComponent(selectedInventoryItemId, quantityInput, yieldInput, entryUnitInput || null)}>
                {t("inventory.variantConsumption.action.addComponent")}
              </Button>
            </div>
          ) : (
            <div className="rounded-lg border border-warning bg-warning-soft px-3 py-2 text-sm text-warning">{t("inventory.variantConsumption.notice.configurePermissionRequired")}</div>
          )}
        </section>
      )}
    </div>
  );
}
