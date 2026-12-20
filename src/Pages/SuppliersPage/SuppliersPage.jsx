import { useEffect, useMemo, useState } from "react";
import { ClipboardList, Mail, Phone, Plus, Truck, UserRound, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import AppLayout from "../../components/AppLayout";
import { EmptyState, ErrorState, LoadingState } from "../../shared/components/ui";
import { useI18n } from "../../i18n/I18nContext";
import { useCompany } from "../../features/companies/context/CompanyContext";
import { useHasPermission } from "../../features/companies/hooks/useCompanies";
import { useActivateSupplier, useSuppliers, useSuspendSupplier } from "../../features/procurement/hooks/useSuppliers";
import { SupplierStatusBadge } from "../../features/procurement/components/SupplierStatusBadge";
import { SupplierFormDialog } from "../../features/procurement/components/SupplierFormDialog";
import { ConfirmActionDialog } from "../../features/procurement/components/ConfirmActionDialog";
import { Button, ControlPanel, FieldGrid, ListView, SmartButtons } from "../../shared/components/kit";
import { ROUTES } from "../../utils/routes";

const PURCHASES_VIEW_PERMISSION = "Purchases.View";
const PURCHASES_MANAGE_PERMISSION = "Purchases.Manage";
// Odoo's default page size for list views.
const PAGE_SIZE = 80;
const STATUS_OPTIONS = ["Active", "Suspended"];

// Suppliers on the back-office kit: control panel -- search,
// Filters by status, Group By status, list <-> kanban, pager -- over a list or kanban view, and the
// selected supplier in a side sheet with its actions (edit / suspend / activate / its purchase
// orders). Same queries, mutations and dialogs as before -- presentation only.
export default function SuppliersPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { currentCompanyId } = useCompany();

  const [status, setStatus] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [pageNumber, setPageNumber] = useState(1);
  const [groupBy, setGroupBy] = useState("");
  const [view, setView] = useState("list");
  const [dialog, setDialog] = useState(null); // { type: "create" | "edit", supplier? }
  const [confirmAction, setConfirmAction] = useState(null); // { type: "activate"|"suspend", supplier }
  const [selectedSupplierId, setSelectedSupplierId] = useState(null);

  const viewPermissionQuery = useHasPermission(currentCompanyId, PURCHASES_VIEW_PERMISSION);
  const managePermissionQuery = useHasPermission(currentCompanyId, PURCHASES_MANAGE_PERMISSION);
  const canQuery = Boolean(currentCompanyId) && !viewPermissionQuery.isLoading && viewPermissionQuery.hasPermission;
  const canManage = !managePermissionQuery.isLoading && managePermissionQuery.hasPermission;

  // Debounced server-side search — never filters an already-fetched page.
  useEffect(() => {
    const handle = setTimeout(() => {
      setSearch(searchInput.trim());
      setPageNumber(1);
    }, 350);
    return () => clearTimeout(handle);
  }, [searchInput]);

  const filters = useMemo(() => ({ pageNumber, pageSize: PAGE_SIZE, status, search }), [pageNumber, status, search]);
  const suppliersQuery = useSuppliers(currentCompanyId, filters, canQuery);
  const page = suppliersQuery.data;
  const suppliers = useMemo(() => page?.items ?? [], [page]);

  const activateMutation = useActivateSupplier(currentCompanyId);
  const suspendMutation = useSuspendSupplier(currentCompanyId);

  const selectedSupplier = suppliers.find((supplier) => supplier.supplierId === selectedSupplierId) || null;

  const runConfirm = async () => {
    if (!confirmAction) return;
    const { type, supplier } = confirmAction;
    try {
      if (type === "activate") {
        await activateMutation.mutateAsync(supplier.supplierId);
        toast.success(t("procurement.toast.supplierActivated", { name: supplier.name }));
      } else {
        await suspendMutation.mutateAsync(supplier.supplierId);
        toast.success(t("procurement.toast.supplierSuspended", { name: supplier.name }));
      }
      setConfirmAction(null);
    } catch (error) {
      toast.error(error?.message || t("procurement.error.message"));
    }
  };

  const statusLabel = (value) => t(`procurement.supplier.status.${value.toLowerCase()}`);
  const facets = [
    status && { id: "status", kind: "filter", label: statusLabel(status) },
    groupBy && { id: "group", kind: "groupBy", label: t("procurement.list.groupBy.status") },
  ].filter(Boolean);
  const removeFacet = (id) => {
    if (id === "status") {
      setStatus("");
      setPageNumber(1);
    } else setGroupBy("");
  };

  const columns = [
    { key: "code", header: t("procurement.supplier.code"), render: (supplier) => <span className="text-muted">{supplier.code}</span> },
    { key: "name", header: t("procurement.supplier.name"), render: (supplier) => <span className="font-bold">{supplier.name}</span> },
    { key: "contact", header: t("procurement.supplier.contactPerson"), render: (supplier) => supplier.contactPerson || "—" },
    { key: "phone", header: t("procurement.supplier.phone"), render: (supplier) => <span className="kit-num" dir="ltr">{supplier.phone || "—"}</span> },
    { key: "email", header: t("procurement.supplier.email"), render: (supplier) => supplier.email || "—" },
    { key: "status", header: t("procurement.filters.status"), render: (supplier) => <SupplierStatusBadge status={supplier.status} /> },
  ];

  const groups = useMemo(() => {
    if (!groupBy) return null;
    return STATUS_OPTIONS.map((value) => ({
      key: value,
      label: t(`procurement.supplier.status.${value.toLowerCase()}`),
      rows: suppliers.filter((supplier) => supplier.status === value),
    })).filter((group) => group.rows.length > 0);
  }, [groupBy, suppliers, t]);

  const total = page?.totalCount ?? 0;

  return (
    <AppLayout activePath={ROUTES.SUPPLIERS} kit>
      <main className="space-y-3">
        {/* App bar: module name. */}
        <header className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-line bg-surface px-4 py-2.5 shadow-[var(--shadow-surface)]">
          <div className="flex items-center gap-2 text-lg font-bold text-ink">
            <Truck size={18} className="text-accent" />
            {t("nav.purchases")}
          </div>
        </header>

        {!currentCompanyId ? (
          <EmptyState title={t("procurement.companyRequired.title")} message={t("procurement.companyRequired.message")} />
        ) : viewPermissionQuery.isLoading ? (
          <LoadingState label={t("procurement.loading")} />
        ) : !viewPermissionQuery.hasPermission ? (
          <ErrorState title={t("procurement.permissionRequired.title")} message={t("procurement.permissionRequired.message")} />
        ) : (
          <>
            <ControlPanel
              breadcrumbs={[{ label: t("nav.purchases") }, { label: t("procurement.supplier.title") }]}
              actions={
                canManage && (
                  <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => setDialog({ type: "create" })}>
                    {t("procurement.supplier.new")}
                  </Button>
                )
              }
              search={{
                value: searchInput,
                onChange: setSearchInput,
                placeholder: t("procurement.supplier.search"),
                facets,
                onRemoveFacet: removeFacet,
                filters: {
                  options: STATUS_OPTIONS.map((value) => ({ id: value, label: statusLabel(value), active: status === value })),
                  onToggle: (id) => {
                    setStatus((current) => (current === id ? "" : id));
                    setPageNumber(1);
                  },
                },
                groupBy: {
                  options: [{ id: "status", label: t("procurement.list.groupBy.status"), active: groupBy === "status" }],
                  onToggle: () => setGroupBy((current) => (current ? "" : "status")),
                },
              }}
              views={{ views: ["list", "kanban"], current: view, onChange: setView }}
              pager={{ page: pageNumber, pageSize: PAGE_SIZE, total, onPageChange: setPageNumber }}
            />

            <div className="flex flex-col gap-3 xl:flex-row xl:items-start">
              <div className="min-w-0 flex-1">
                {view === "list" && (
                  <ListView
                    columns={columns}
                    rows={groups ? undefined : suppliers}
                    groups={groups ?? undefined}
                    getRowKey={(supplier) => supplier.supplierId}
                    onRowClick={(supplier) => setSelectedSupplierId(supplier.supplierId)}
                    status={suppliersQuery.isLoading ? "loading" : suppliersQuery.isError ? "error" : "ready"}
                    errorTitle={t("procurement.error.title")}
                    errorMessage={suppliersQuery.error?.message || t("procurement.error.message")}
                    emptyTitle={t("procurement.supplier.empty.title")}
                    emptyMessage={t("procurement.supplier.empty.message")}
                  />
                )}
                {view === "kanban" && suppliersQuery.isLoading && <LoadingState label={t("procurement.loading")} />}
                {view === "kanban" && suppliersQuery.isError && (
                  <ErrorState title={t("procurement.error.title")} message={suppliersQuery.error?.message || t("procurement.error.message")} />
                )}

                {!suppliersQuery.isLoading && !suppliersQuery.isError && view === "kanban" && (
                  suppliers.length === 0 ? (
                    <EmptyState title={t("procurement.supplier.empty.title")} message={t("procurement.supplier.empty.message")} />
                  ) : (
                    <div className="space-y-4">
                      {(groups ?? [{ key: "all", label: null, rows: suppliers }]).map((group) => (
                        <div key={group.key}>
                          {group.label && (
                            <div className="mb-2 flex items-center gap-2 text-sm font-bold text-ink">
                              {group.label} <span className="kit-num font-normal text-subtle" dir="ltr">({group.rows.length})</span>
                            </div>
                          )}
                          <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-2">
                            {group.rows.map((supplier) => (
                              <button
                                key={supplier.supplierId}
                                type="button"
                                onClick={() => setSelectedSupplierId(supplier.supplierId)}
                                className={`kit-frame flex items-start gap-3 rounded-lg border bg-surface p-3 text-start shadow-[var(--shadow-surface)] transition hover:border-accent-line hover:bg-hover ${
                                  selectedSupplierId === supplier.supplierId ? "border-accent-line" : "border-line"
                                }`}
                              >
                                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-inset text-base font-bold text-muted">
                                  {(supplier.name || "?").trim().charAt(0).toUpperCase()}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="flex items-start justify-between gap-2">
                                    <span className="truncate font-bold text-ink">{supplier.name}</span>
                                    <SupplierStatusBadge status={supplier.status} />
                                  </span>
                                  <span className="block truncate text-xs text-muted">{supplier.code}</span>
                                  {supplier.contactPerson && (
                                    <span className="mt-1 flex items-center gap-1 truncate text-xs text-muted">
                                      <UserRound size={12} className="shrink-0" /> {supplier.contactPerson}
                                    </span>
                                  )}
                                  {supplier.phone && (
                                    <span className="flex items-center gap-1 truncate text-xs text-muted">
                                      <Phone size={12} className="shrink-0" /> <span className="kit-num" dir="ltr">{supplier.phone}</span>
                                    </span>
                                  )}
                                  {supplier.email && (
                                    <span className="flex items-center gap-1 truncate text-xs text-muted">
                                      <Mail size={12} className="shrink-0" /> {supplier.email}
                                    </span>
                                  )}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                )}
              </div>

              {selectedSupplier && (
                <aside className="kit-frame w-full shrink-0 space-y-3 rounded-lg border border-line bg-surface shadow-[var(--shadow-surface)] xl:w-[400px]">
                  <SmartButtons
                    items={[
                      {
                        id: "orders",
                        label: t("procurement.supplier.viewPurchaseOrders"),
                        count: "→",
                        icon: ClipboardList,
                        onClick: () => navigate(`${ROUTES.PURCHASES}?supplierId=${selectedSupplier.supplierId}`),
                      },
                    ]}
                  />
                  <div className="space-y-3 px-4 pb-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs text-muted">{selectedSupplier.code}</div>
                        <h2 className="truncate text-xl font-bold text-ink">{selectedSupplier.name}</h2>
                        <div className="mt-1">
                          <SupplierStatusBadge status={selectedSupplier.status} />
                        </div>
                      </div>
                      <Button size="sm" variant="link" aria-label={t("procurement.actions.back")} icon={<X size={16} />} onClick={() => setSelectedSupplierId(null)} />
                    </div>

                    <FieldGrid
                      fields={[
                        { id: "contact", label: t("procurement.supplier.contactPerson"), value: selectedSupplier.contactPerson, wide: true },
                        { id: "phone", label: t("procurement.supplier.phone"), value: selectedSupplier.phone, numeric: true, wide: true },
                        { id: "email", label: t("procurement.supplier.email"), value: selectedSupplier.email, wide: true },
                        { id: "tax", label: t("procurement.supplier.taxNumber"), value: selectedSupplier.taxNumber, numeric: true, wide: true },
                        { id: "address", label: t("procurement.supplier.address"), value: selectedSupplier.address, wide: true },
                        { id: "note", label: t("procurement.supplier.note"), value: selectedSupplier.note, wide: true },
                      ]}
                    />

                    {canManage && (
                      <div className="flex gap-2">
                        <Button variant="primary" size="sm" onClick={() => setDialog({ type: "edit", supplier: selectedSupplier })}>
                          {t("procurement.actions.editSupplier")}
                        </Button>
                        {selectedSupplier.status === "Active" ? (
                          <Button variant="danger" size="sm" onClick={() => setConfirmAction({ type: "suspend", supplier: selectedSupplier })}>
                            {t("procurement.actions.suspend")}
                          </Button>
                        ) : (
                          <Button size="sm" onClick={() => setConfirmAction({ type: "activate", supplier: selectedSupplier })}>
                            {t("procurement.actions.activate")}
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </aside>
              )}
            </div>
          </>
        )}

        {/* Dialogs are fixed overlays; their position in the tree doesn't affect layout. */}
        {dialog && (
          <SupplierFormDialog
            companyId={currentCompanyId}
            supplier={dialog.type === "edit" ? dialog.supplier : null}
            onClose={() => setDialog(null)}
            onSuccess={() => setDialog(null)}
          />
        )}

        {confirmAction && (
          <ConfirmActionDialog
            title={confirmAction.type === "activate" ? t("procurement.actions.activate") : t("procurement.actions.suspend")}
            message={
              confirmAction.type === "activate"
                ? t("procurement.confirm.activateSupplier", { name: confirmAction.supplier.name })
                : t("procurement.confirm.suspendSupplier", { name: confirmAction.supplier.name })
            }
            confirmLabel={confirmAction.type === "activate" ? t("procurement.actions.activate") : t("procurement.actions.suspend")}
            tone={confirmAction.type === "suspend" ? "danger" : "default"}
            isPending={activateMutation.isPending || suspendMutation.isPending}
            onConfirm={runConfirm}
            onClose={() => setConfirmAction(null)}
          />
        )}
      </main>
    </AppLayout>
  );
}
