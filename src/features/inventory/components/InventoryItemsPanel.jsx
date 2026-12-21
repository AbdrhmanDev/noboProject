import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CircleCheck, CirclePause, Plus, RefreshCw, Warehouse } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { formatDateTime } from "../../../shared/utils/formatters";
import {
  BlockState, Button, ControlPanel, FieldGrid, FieldInput, FormHeader, FormSheet, ListView, SmartButtons, StatusBadge, StatusBar,
} from "../../../shared/components/kit";
import { useActiveUnitsOfMeasure } from "../../catalog/hooks/useCatalog";
import {
  useChangeInventoryItemStatus,
  useCreateInventoryItem,
  useInventoryItemDetails,
  useInventoryItems,
  useUpdateInventoryItem,
} from "../hooks/useInventory";
import { ClassificationField, ResaleSuggestions } from "./InventoryPhase0Panels";
import { ItemPurchasingField, ItemTagsField } from "./InventoryCategoryPanels";
import { ROUTES } from "../../../utils/routes";

const EMPTY_ITEM_FORM = { code: "", name: "", baseUnitOfMeasureId: "" };
const STATUSES = ["Active", "Suspended"];
const SELECT_CLASS = "h-8 w-full border-b border-line bg-transparent text-sm text-ink outline-none focus:border-accent";

const errorMessage = (error, t) => error?.message || t("inventory.common.requestFailed");
const statusTone = (status) => (status === "Active" ? "success" : "warning");
const statusLabel = (status, t) => (status === "Active" ? t("inventory.common.active") : t("inventory.common.suspended"));

// Inventory items (configuration), on the kit: list view (search, status filter, pager) and the item's form view
// (status bar Active / Suspended, the fields, classification). Same rules as before: the unit is chosen once.
export function InventoryItemsPanel({ companyId, canView, canConfigure }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [pageNumber, setPageNumber] = useState(1);
  const [view, setView] = useState("list"); // list | form
  const [selectedItemId, setSelectedItemId] = useState(null);
  const [form, setForm] = useState(EMPTY_ITEM_FORM);
  const [notice, setNotice] = useState("");
  const mode = selectedItemId ? "edit" : "create";

  const filters = useMemo(() => ({ status, search: search.trim(), pageNumber, pageSize: 25 }), [status, search, pageNumber]);
  const unitsOfMeasureQuery = useActiveUnitsOfMeasure(canView);
  const itemsQuery = useInventoryItems(companyId, filters, canView);
  const detailsQuery = useInventoryItemDetails(companyId, selectedItemId, canView && Boolean(selectedItemId));
  const createMutation = useCreateInventoryItem(companyId);
  const updateMutation = useUpdateInventoryItem(companyId, selectedItemId);
  const statusMutation = useChangeInventoryItemStatus(companyId, selectedItemId);
  const selectedItem = detailsQuery.data || null;
  const isPending = createMutation.isPending || updateMutation.isPending || statusMutation.isPending;

  const showNotice = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3000);
  };
  const fill = (item) => setForm({ code: item.code, name: item.name, baseUnitOfMeasureId: item.baseUnitOfMeasure.id });

  const startCreate = () => {
    setSelectedItemId(null);
    setForm(EMPTY_ITEM_FORM);
    setView("form");
  };
  const openItem = (item) => {
    setSelectedItemId(item.inventoryItemId);
    fill(item);
    setView("form");
  };

  const submitItem = async () => {
    if (mode === "create" && !form.baseUnitOfMeasureId) {
      showNotice(t("inventory.items.validation.selectUnit"));
      return;
    }
    try {
      if (mode === "create") {
        const created = await createMutation.mutateAsync({ code: form.code, name: form.name, baseUnitOfMeasureId: form.baseUnitOfMeasureId });
        setSelectedItemId(created.inventoryItemId);
        fill(created);
        showNotice(t("inventory.items.notice.itemCreated"));
        return;
      }
      fill(await updateMutation.mutateAsync({ code: form.code, name: form.name }));
      showNotice(t("inventory.items.notice.itemUpdated"));
    } catch (error) {
      showNotice(errorMessage(error, t));
    }
  };

  const changeStatus = async (nextStatus) => {
    try {
      fill(await statusMutation.mutateAsync({ status: nextStatus }));
      showNotice(nextStatus === "Active" ? t("inventory.items.notice.itemActivated") : t("inventory.items.notice.itemSuspended"));
    } catch (error) {
      showNotice(errorMessage(error, t));
    }
  };

  const page = itemsQuery.data;
  const noticeBar = notice && (
    <div role="status" className="rounded-lg border border-accent-line bg-accent-soft px-3 py-2 text-sm text-accent">
      {notice}
    </div>
  );

  if (view === "form") {
    const nextStatus = selectedItem?.status === "Active" ? "Suspended" : "Active";
    const disabled = !canConfigure || isPending;
    const unit = selectedItem ? `${selectedItem.baseUnitOfMeasure.name} (${selectedItem.baseUnitOfMeasure.symbol})` : "";
    return (
      <div className="space-y-3">
        <ControlPanel
          breadcrumbs={[
            { label: t("inventory.items.heading"), onClick: () => setView("list") },
            { label: mode === "create" ? t("inventory.items.details.newItemTitle") : selectedItem?.name || "…" },
          ]}
        />
        {noticeBar}
        <BlockState
          status={mode === "edit" && detailsQuery.isLoading ? "loading" : mode === "edit" && detailsQuery.isError ? "error" : "ready"}
          errorMessage={errorMessage(detailsQuery.error, t)}
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              submitItem();
            }}
          >
            <FormHeader
              actions={
                <>
                  <Button type="submit" variant="primary" size="sm" loading={isPending} disabled={disabled}>
                    {mode === "edit" ? t("inventory.items.action.saveItem") : t("inventory.items.action.createItem")}
                  </Button>
                  {mode === "edit" && selectedItem && (
                    <Button
                      size="sm"
                      disabled={disabled}
                      icon={nextStatus === "Active" ? <CircleCheck size={14} /> : <CirclePause size={14} />}
                      onClick={() => changeStatus(nextStatus)}
                    >
                      {nextStatus === "Active" ? t("inventory.common.activate") : t("inventory.common.suspend")}
                    </Button>
                  )}
                  <Button size="sm" variant="link" onClick={() => setView("list")}>
                    {t("inventory.phase1.cancel")}
                  </Button>
                </>
              }
              status={
                selectedItem && (
                  <StatusBar stages={STATUSES.map((id) => ({ id, label: statusLabel(id, t) }))} current={selectedItem.status} label={t("inventory.phase1.col.status")} />
                )
              }
            />
            <FormSheet
              eyebrow={mode === "create" ? t("inventory.items.details.createLabel") : t("inventory.items.details.detailsLabel")}
              title={mode === "create" ? t("inventory.items.details.newItemTitle") : selectedItem?.name}
              smartButtons={
                selectedItem && (
                  <SmartButtons
                    items={[
                      {
                        id: "stock",
                        label: t("inventory.phase1.itemCard"),
                        count: t("inventory.tabs.stock"),
                        icon: Warehouse,
                        onClick: () => navigate(`${ROUTES.INVENTORY}?tab=stock&item=${selectedItem.inventoryItemId}`),
                      },
                    ]}
                  />
                )
              }
            >
              <FieldGrid
                mode="edit"
                fields={[
                  {
                    id: "item-code",
                    label: t("inventory.items.field.code"),
                    value: form.code,
                    editor: <FieldInput id="item-code" value={form.code} maxLength={50} disabled={disabled} onChange={(event) => setForm((draft) => ({ ...draft, code: event.target.value }))} />,
                  },
                  {
                    id: "item-name",
                    label: t("inventory.items.field.name"),
                    value: form.name,
                    editor: <FieldInput id="item-name" value={form.name} maxLength={200} disabled={disabled} onChange={(event) => setForm((draft) => ({ ...draft, name: event.target.value }))} />,
                  },
                  {
                    id: "item-unit",
                    label: t("inventory.items.field.baseUnitOfMeasure"),
                    value: unit,
                    editor:
                      mode === "create" ? (
                        <select
                          id="item-unit"
                          value={form.baseUnitOfMeasureId}
                          onChange={(event) => setForm((draft) => ({ ...draft, baseUnitOfMeasureId: event.target.value }))}
                          disabled={disabled || unitsOfMeasureQuery.isLoading}
                          className={SELECT_CLASS}
                        >
                          <option value="">{t("inventory.items.field.selectUnitPlaceholder")}</option>
                          {(unitsOfMeasureQuery.data || []).map((uom) => (
                            <option key={uom.id} value={uom.id}>
                              {uom.name} ({uom.symbol})
                            </option>
                          ))}
                        </select>
                      ) : undefined,
                  },
                  ...(selectedItem
                    ? [{ id: "item-created", label: t("inventory.common.created"), value: selectedItem.createdAtUtc ? formatDateTime(selectedItem.createdAtUtc) : "" }]
                    : []),
                ]}
              />
              <p className="text-sm text-muted">{t("inventory.items.uomReadOnlyNotice")}</p>
              {mode === "edit" && selectedItem && <ClassificationField companyId={selectedItem.companyId} item={selectedItem} canConfigure={canConfigure} />}
              {mode === "edit" && selectedItem && <ItemTagsField key={selectedItem.inventoryItemId} companyId={selectedItem.companyId} item={selectedItem} canConfigure={canConfigure} />}
              {mode === "edit" && selectedItem && <ItemPurchasingField key={`p:${selectedItem.inventoryItemId}`} companyId={selectedItem.companyId} item={selectedItem} canConfigure={canConfigure} />}
              {!canConfigure && (
                <div className="rounded-lg border border-warning bg-warning-soft px-3 py-2 text-sm text-warning">{t("inventory.items.notice.configurePermissionRequired")}</div>
              )}
            </FormSheet>
          </form>
        </BlockState>
      </div>
    );
  }

  const columns = [
    { key: "code", header: t("inventory.items.field.code"), render: (item) => <span className="text-muted">{item.code}</span> },
    { key: "name", header: t("inventory.items.field.name"), render: (item) => <span className="font-bold">{item.name}</span> },
    { key: "unit", header: t("inventory.items.field.unitOfMeasure"), render: (item) => `${item.baseUnitOfMeasure.name} (${item.baseUnitOfMeasure.symbol})` },
    {
      key: "classification",
      header: t("inventory.classification.label"),
      render: (item) => <StatusBadge tone={item.classification === "GoodsForResale" ? "info" : "neutral"}>{t(`inventory.classification.${item.classification || "Raw"}`)}</StatusBadge>,
    },
    { key: "status", header: t("inventory.phase1.col.status"), render: (item) => <StatusBadge tone={statusTone(item.status)}>{statusLabel(item.status, t)}</StatusBadge> },
  ];

  return (
    <div className="space-y-3">
      <ControlPanel
        breadcrumbs={[{ label: t("inventory.items.heading") }]}
        actions={
          <>
            <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={startCreate}>
              {t("inventory.items.action.newItem")}
            </Button>
            <Button size="sm" icon={<RefreshCw size={14} />} onClick={() => itemsQuery.refetch()}>
              {t("inventory.common.refresh")}
            </Button>
          </>
        }
        search={{
          value: search,
          onChange: (value) => {
            setSearch(value);
            setPageNumber(1);
          },
          placeholder: t("inventory.items.field.searchCodeOrName"),
          facets: status ? [{ id: "status", kind: "filter", label: statusLabel(status, t) }] : [],
          onRemoveFacet: () => setStatus(""),
          filters: {
            options: STATUSES.map((id) => ({ id, label: statusLabel(id, t), active: status === id })),
            onToggle: (id) => {
              setStatus((current) => (current === id ? "" : id));
              setPageNumber(1);
            },
          },
        }}
        pager={page ? { page: page.pageNumber, pageSize: 25, total: page.totalCount, onPageChange: setPageNumber } : undefined}
      />
      <ResaleSuggestions companyId={companyId} canConfigure={canConfigure} />
      {noticeBar}
      <ListView
        columns={columns}
        rows={page?.items ?? []}
        getRowKey={(item) => item.inventoryItemId}
        onRowClick={openItem}
        status={itemsQuery.isLoading ? "loading" : itemsQuery.isError ? "error" : "ready"}
        errorTitle={t("inventory.items.loadError")}
        errorMessage={errorMessage(itemsQuery.error, t)}
        emptyTitle={t("inventory.items.emptyItems.title")}
        emptyMessage={t("inventory.items.emptyItems.message")}
      />
    </div>
  );
}
