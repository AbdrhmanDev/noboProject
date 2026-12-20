import { useMemo, useState } from "react";
import { CircleCheck, CirclePause, Plus, RefreshCw, Star } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { formatDateTime } from "../../../shared/utils/formatters";
import { EmptyState } from "../../../shared/components/ui";
import {
  BlockState, Button, ControlPanel, FieldGrid, FieldInput, FormHeader, FormSheet, ListView, StatusBadge, StatusBar,
} from "../../../shared/components/kit";
import {
  useChangeInventoryLocationStatus,
  useCreateInventoryLocation,
  useInventoryLocationDetails,
  useInventoryLocations,
  useUpdateInventoryLocation,
} from "../hooks/useInventory";

const EMPTY_LOCATION_FORM = { code: "", name: "", isDefault: false, sortOrder: "0" };
const STATUSES = ["Active", "Suspended"];

const errorMessage = (error, t) => error?.message || t("inventory.common.requestFailed");
const statusTone = (status) => (status === "Active" ? "success" : "warning");
const statusLabel = (status, t) => (status === "Active" ? t("inventory.common.active") : t("inventory.common.suspended"));
function parseSortOrder(value) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
}

// Inventory locations of the branch, on the kit: list view and the location's form view (status bar Active / Suspended).
// Same rules as before: the default flag is chosen at creation; the default location cannot be suspended.
export function InventoryLocationsPanel({ companyId, branchId, canView, canConfigure }) {
  const { t } = useI18n();
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [view, setView] = useState("list");
  const [selectedLocationId, setSelectedLocationId] = useState(null);
  const [form, setForm] = useState(EMPTY_LOCATION_FORM);
  const [notice, setNotice] = useState("");
  const mode = selectedLocationId ? "edit" : "create";

  const filters = useMemo(() => ({ status, search: search.trim() }), [status, search]);
  const locationsQuery = useInventoryLocations(companyId, branchId, filters, canView);
  const detailsQuery = useInventoryLocationDetails(companyId, branchId, selectedLocationId, canView && Boolean(selectedLocationId));
  const createMutation = useCreateInventoryLocation(companyId, branchId);
  const updateMutation = useUpdateInventoryLocation(companyId, branchId, selectedLocationId);
  const statusMutation = useChangeInventoryLocationStatus(companyId, branchId, selectedLocationId);
  const selectedLocation = detailsQuery.data || null;
  const isPending = createMutation.isPending || updateMutation.isPending || statusMutation.isPending;

  const showNotice = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3000);
  };
  const fill = (location) => setForm({ code: location.code, name: location.name, isDefault: location.isDefault, sortOrder: String(location.sortOrder) });

  const startCreate = () => {
    setSelectedLocationId(null);
    setForm(EMPTY_LOCATION_FORM);
    setView("form");
  };
  const openLocation = (location) => {
    setSelectedLocationId(location.inventoryLocationId);
    fill(location);
    setView("form");
  };

  const submitLocation = async () => {
    const sortOrder = parseSortOrder(form.sortOrder);
    if (sortOrder === null) {
      showNotice(t("inventory.locations.notice.invalidSortOrder"));
      return;
    }
    try {
      if (mode === "create") {
        const created = await createMutation.mutateAsync({ code: form.code, name: form.name, isDefault: form.isDefault, sortOrder });
        setSelectedLocationId(created.inventoryLocationId);
        fill(created);
        showNotice(t("inventory.locations.notice.locationCreated"));
        return;
      }
      fill(await updateMutation.mutateAsync({ code: form.code, name: form.name, sortOrder }));
      showNotice(t("inventory.locations.notice.locationUpdated"));
    } catch (error) {
      showNotice(errorMessage(error, t));
    }
  };

  const changeStatus = async (nextStatus) => {
    try {
      fill(await statusMutation.mutateAsync({ status: nextStatus }));
      showNotice(nextStatus === "Active" ? t("inventory.locations.notice.locationActivated") : t("inventory.locations.notice.locationSuspended"));
    } catch (error) {
      showNotice(errorMessage(error, t));
    }
  };

  if (!branchId) {
    return <EmptyState title={t("inventory.locations.gate.branchRequired.title")} message={t("inventory.locations.gate.branchRequired.message")} />;
  }

  const noticeBar = notice && (
    <div role="status" className="rounded-lg border border-accent-line bg-accent-soft px-3 py-2 text-sm text-accent">
      {notice}
    </div>
  );

  if (view === "form") {
    const nextStatus = selectedLocation?.status === "Active" ? "Suspended" : "Active";
    const suspendBlocked = nextStatus === "Suspended" && selectedLocation?.isDefault && selectedLocation?.status === "Active";
    const disabled = !canConfigure || isPending;
    const set = (key) => (event) => setForm((draft) => ({ ...draft, [key]: event.target.value }));
    return (
      <div className="space-y-3">
        <ControlPanel
          breadcrumbs={[
            { label: t("inventory.locations.heading"), onClick: () => setView("list") },
            { label: mode === "create" ? t("inventory.locations.details.newLocationTitle") : selectedLocation?.name || "…" },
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
              submitLocation();
            }}
          >
            <FormHeader
              actions={
                <>
                  <Button type="submit" variant="primary" size="sm" loading={isPending} disabled={disabled}>
                    {mode === "edit" ? t("inventory.locations.action.saveLocation") : t("inventory.locations.action.createLocation")}
                  </Button>
                  {mode === "edit" && selectedLocation && (
                    <Button
                      size="sm"
                      disabled={disabled}
                      title={suspendBlocked ? t("inventory.locations.defaultCannotSuspendTooltip") : undefined}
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
                selectedLocation && (
                  <StatusBar stages={STATUSES.map((id) => ({ id, label: statusLabel(id, t) }))} current={selectedLocation.status} label={t("inventory.phase1.col.status")} />
                )
              }
            />
            <FormSheet
              eyebrow={mode === "create" ? t("inventory.locations.details.createLabel") : t("inventory.locations.details.detailsLabel")}
              title={mode === "create" ? t("inventory.locations.details.newLocationTitle") : selectedLocation?.name}
            >
              <FieldGrid
                mode="edit"
                fields={[
                  { id: "location-code", label: t("inventory.locations.field.code"), value: form.code, editor: <FieldInput id="location-code" value={form.code} maxLength={50} disabled={disabled} onChange={set("code")} /> },
                  { id: "location-name", label: t("inventory.locations.field.name"), value: form.name, editor: <FieldInput id="location-name" value={form.name} maxLength={200} disabled={disabled} onChange={set("name")} /> },
                  {
                    id: "location-sort",
                    label: t("inventory.locations.field.sortOrder"),
                    value: form.sortOrder,
                    editor: <FieldInput id="location-sort" type="number" min="0" value={form.sortOrder} disabled={disabled} onChange={set("sortOrder")} />,
                  },
                  {
                    id: "location-default",
                    label: t("inventory.locations.field.defaultLocation"),
                    value: selectedLocation?.isDefault ? t("inventory.common.yes") : t("inventory.common.no"),
                    editor:
                      mode === "create" ? (
                        <input
                          id="location-default"
                          type="checkbox"
                          checked={form.isDefault}
                          disabled={disabled}
                          onChange={(event) => setForm((draft) => ({ ...draft, isDefault: event.target.checked }))}
                        />
                      ) : undefined,
                  },
                  ...(selectedLocation ? [{ id: "location-created", label: t("inventory.common.created"), value: formatDateTime(selectedLocation.createdAtUtc) }] : []),
                ]}
              />
              {mode === "create" ? (
                <p className="text-sm text-muted">{t("inventory.locations.field.setAsDefault")}</p>
              ) : (
                <p className="text-sm text-muted">
                  {t("inventory.locations.defaultFlagReadOnlyNotice")}
                  {selectedLocation?.isDefault && <span className="ms-1 font-semibold text-warning">{t("inventory.locations.isDefaultForBranch")}</span>}
                </p>
              )}
              {!canConfigure && (
                <div className="rounded-lg border border-warning bg-warning-soft px-3 py-2 text-sm text-warning">{t("inventory.locations.notice.configurePermissionRequired")}</div>
              )}
            </FormSheet>
          </form>
        </BlockState>
      </div>
    );
  }

  const columns = [
    { key: "code", header: t("inventory.locations.field.code"), render: (location) => <span className="text-muted">{location.code}</span> },
    {
      key: "name",
      header: t("inventory.locations.field.name"),
      render: (location) => (
        <span className="flex items-center gap-1.5 font-bold">
          {location.name}
          {location.isDefault && <Star size={13} className="shrink-0 text-warning" aria-label={t("inventory.locations.isDefaultForBranch")} />}
        </span>
      ),
    },
    { key: "sort", header: t("inventory.locations.field.sortOrder"), type: "number", value: (location) => location.sortOrder },
    { key: "status", header: t("inventory.phase1.col.status"), render: (location) => <StatusBadge tone={statusTone(location.status)}>{statusLabel(location.status, t)}</StatusBadge> },
  ];

  return (
    <div className="space-y-3">
      <ControlPanel
        breadcrumbs={[{ label: t("inventory.locations.heading") }]}
        actions={
          <>
            <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={startCreate}>
              {t("inventory.locations.action.newLocation")}
            </Button>
            <Button size="sm" icon={<RefreshCw size={14} />} onClick={() => locationsQuery.refetch()}>
              {t("inventory.common.refresh")}
            </Button>
          </>
        }
        search={{
          value: search,
          onChange: setSearch,
          placeholder: t("inventory.locations.field.searchCodeOrName"),
          facets: status ? [{ id: "status", kind: "filter", label: statusLabel(status, t) }] : [],
          onRemoveFacet: () => setStatus(""),
          filters: {
            options: STATUSES.map((id) => ({ id, label: statusLabel(id, t), active: status === id })),
            onToggle: (id) => setStatus((current) => (current === id ? "" : id)),
          },
        }}
      />
      {noticeBar}
      <ListView
        columns={columns}
        rows={locationsQuery.data ?? []}
        getRowKey={(location) => location.inventoryLocationId}
        onRowClick={openLocation}
        status={locationsQuery.isLoading ? "loading" : locationsQuery.isError ? "error" : "ready"}
        errorTitle={t("inventory.locations.loadError")}
        errorMessage={errorMessage(locationsQuery.error, t)}
        emptyTitle={t("inventory.locations.emptyLocations.title")}
        emptyMessage={t("inventory.locations.emptyLocations.message")}
      />
    </div>
  );
}
