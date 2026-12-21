import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Truck } from "lucide-react";
import { toast } from "sonner";
import AppLayout from "../../components/AppLayout";
import { EmptyState, ErrorState, LoadingState } from "../../shared/components/ui";
import { useI18n } from "../../i18n/I18nContext";
import { formatMoney } from "../../shared/utils/formatters";
import { useCompany } from "../../features/companies/context/CompanyContext";
import { useBranch } from "../../features/branches/context/BranchContext";
import { useHasPermission, useMyCompanies } from "../../features/companies/hooks/useCompanies";
import { useActiveInventoryItems } from "../../features/inventory/hooks/useInventory";
import { useAllSuppliers } from "../../features/procurement/hooks/useSuppliers";
import {
  useCreatePurchaseOrder,
  usePurchaseOrderDetails,
  useUpdatePurchaseOrder,
} from "../../features/procurement/hooks/usePurchaseOrders";
import { PurchaseOrderLineEditor } from "../../features/procurement/components/PurchaseOrderLineEditor";
import { useItemUnitsFor } from "../../features/inventory/api/inventoryItemUnitsApi";
import { PURCHASE_ORDER_STATUS_LABEL_KEYS, formatPurchaseAmount, purchaseLineTotal, purchaseOrderNumberDisplay } from "../../features/procurement/utils/procurementFormatters";
import { ROUTES, purchaseOrderDetailsPath } from "../../utils/routes";
import { Button, ControlPanel, FieldGrid, FieldInput, FormHeader, FormSheet, Notebook, StatusBar, TotalsSummary } from "../../shared/components/kit";

const SELECT_CLASS = "h-8 w-full border-b border-line bg-transparent text-sm text-ink outline-none focus:border-accent disabled:opacity-50";

const PURCHASES_VIEW_PERMISSION = "Purchases.View";
const PURCHASES_MANAGE_PERMISSION = "Purchases.Manage";

function getErrorMessage(error) {
  return error?.message || "Request failed.";
}

function toDateInputValue(isoUtc) {
  if (!isoUtc) return "";
  return isoUtc.slice(0, 10);
}

export default function PurchaseOrderEditorPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { purchaseOrderId } = useParams();
  const isEdit = Boolean(purchaseOrderId);
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();

  const viewPermissionQuery = useHasPermission(currentCompanyId, PURCHASES_VIEW_PERMISSION);
  const managePermissionQuery = useHasPermission(currentCompanyId, PURCHASES_MANAGE_PERMISSION);
  const canQuery =
    Boolean(currentCompanyId) &&
    Boolean(currentBranchId) &&
    !viewPermissionQuery.isLoading &&
    viewPermissionQuery.hasPermission;
  const canManage = !managePermissionQuery.isLoading && managePermissionQuery.hasPermission;

  const poDetailsQuery = usePurchaseOrderDetails(
    currentCompanyId,
    currentBranchId,
    purchaseOrderId,
    canQuery && isEdit,
  );
  // New POs default to only Active suppliers (a suspended supplier can
  // still be seen historically on already-created orders, but shouldn't be
  // picked for a new one) — backend still validates Submit regardless.
  // useAllSuppliers drains every page at the backend's legal page size
  // instead of requesting one oversized page (pageSize=200 was rejected
  // with a 400 — this endpoint's real page-size ceiling is smaller).
  const suppliersQuery = useAllSuppliers(currentCompanyId, { status: "Active" }, canQuery && canManage);
  const activeItemsQuery = useActiveInventoryItems(currentCompanyId, canQuery && canManage);
  const myCompaniesQuery = useMyCompanies(canQuery);

  const createMutation = useCreatePurchaseOrder(currentCompanyId, currentBranchId);
  const updateMutation = useUpdatePurchaseOrder(currentCompanyId, currentBranchId, purchaseOrderId);

  const [supplierId, setSupplierId] = useState("");
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState("");
  const [note, setNote] = useState("");
  const [lines, setLines] = useState([]);
  const [formError, setFormError] = useState("");
  const [hydrated, setHydrated] = useState(!isEdit);

  // Real GET details response root is { order, receipts } — not the order's
  // own fields directly.
  const po = poDetailsQuery.data?.order;

  // Pre-save currency preview: a Draft not yet created has no server-side
  // CurrencyCode yet, but the backend will snapshot Company.DefaultCurrency
  // onto it at creation — so until then, mirror that same value from the
  // Company context (same lookup pattern as AppLayout's company display
  // name) purely for the editor's own preview math. Once an edit-mode PO
  // has loaded, its own (immutable) currencyCode always wins.
  const companyDefaultCurrency = (myCompaniesQuery.data || []).find(
    (company) => company.companyId === currentCompanyId,
  )?.defaultCurrency;
  const previewCurrencyCode = po?.currencyCode || companyDefaultCurrency || null;
  const previewCurrencyMinorUnitDigits = po?.currencyCode ? po.currencyMinorUnitDigits : null;

  // Hydrate the editable fields from the server once, the moment PO details
  // finish loading — done as a render-time state adjustment (React's
  // documented pattern for this) rather than an effect, since setState
  // synchronously inside an effect body causes an extra cascading render.
  if (isEdit && po && !hydrated) {
    setSupplierId(po.supplierId);
    setExpectedDeliveryDate(toDateInputValue(po.expectedDeliveryDateUtc));
    setNote(po.note || "");
    setLines(
      // A line in a purchase unit is edited in that unit (quantity and price per carton), as it was entered.
      po.lines.map((line) => ({
        key: line.purchaseOrderLineId,
        inventoryItemId: line.inventoryItemId,
        purchaseUnitId: line.purchaseUnitId || "",
        orderedQuantity: String(line.purchaseUnitId ? line.purchaseQuantity : line.orderedQuantity),
        unitCost: String(line.purchaseUnitId ? line.purchaseUnitPrice : line.unitCost),
      })),
    );
    setHydrated(true);
  }

  const items = activeItemsQuery.data || [];
  // Only the items on the lines (one small request each, cached).
  const unitsByItem = useItemUnitsFor(currentCompanyId, lines.map((line) => line.inventoryItemId), canQuery && canManage);
  const suppliers = suppliersQuery.data || [];

  const isPending = createMutation.isPending || updateMutation.isPending;

  const submit = async (event) => {
    event.preventDefault();
    setFormError("");

    if (!supplierId) {
      setFormError(t("procurement.po.form.supplierRequired"));
      return;
    }

    const validLines = lines.filter((line) => line.inventoryItemId);
    if (validLines.length === 0) {
      setFormError(t("procurement.po.form.lineRequired"));
      return;
    }

    const parsedLines = [];
    for (const line of validLines) {
      const orderedQuantity = Number(line.orderedQuantity);
      const unitCost = Number(line.unitCost);
      if (!Number.isFinite(orderedQuantity) || orderedQuantity <= 0) {
        setFormError(t("procurement.po.form.quantityInvalid"));
        return;
      }
      if (!Number.isFinite(unitCost) || unitCost < 0) {
        setFormError(t("procurement.po.form.unitCostInvalid"));
        return;
      }
      parsedLines.push({ inventoryItemId: line.inventoryItemId, orderedQuantity, unitCost, purchaseUnitId: line.purchaseUnitId || null });
    }

    const payload = {
      supplierId,
      expectedDeliveryDateUtc: expectedDeliveryDate ? new Date(`${expectedDeliveryDate}T00:00:00`).toISOString() : null,
      note: note.trim() || null,
      lines: parsedLines,
    };

    try {
      if (isEdit) {
        await updateMutation.mutateAsync(payload);
        toast.success(t("procurement.toast.poUpdated"));
        navigate(purchaseOrderDetailsPath(purchaseOrderId));
      } else {
        const created = await createMutation.mutateAsync(payload);
        toast.success(
          t("procurement.toast.poCreated", {
            number: purchaseOrderNumberDisplay(created.purchaseOrderNumber, created.purchaseOrderNumberFormatted),
          }),
        );
        navigate(purchaseOrderDetailsPath(created.purchaseOrderId));
      }
    } catch (error) {
      setFormError(getErrorMessage(error));
    }
  };

  // Editing only ever makes sense for a Draft — once it's left Draft the
  // backend won't accept these fields as editable at all, so this page
  // simply doesn't offer edit controls for anything else.
  const notEditableAnymore = isEdit && po && po.status !== "Draft";

  const previewTotal = lines.reduce((sum, line) => sum + purchaseLineTotal(line), 0);

  const goBack = () => navigate(isEdit ? purchaseOrderDetailsPath(purchaseOrderId) : ROUTES.PURCHASES);
  const totalText = previewCurrencyCode
    ? formatMoney(previewTotal, previewCurrencyCode, previewCurrencyMinorUnitDigits ?? undefined)
    : formatPurchaseAmount(previewTotal);

  return (
    <AppLayout activePath={ROUTES.PURCHASES} kit>
      <main className="space-y-3">
        <header className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-line bg-surface px-4 py-2.5 shadow-[var(--shadow-surface)]">
          <div className="flex items-center gap-2 text-lg font-bold text-ink">
            <Truck size={18} className="text-accent" />
            {t("nav.purchases")}
          </div>
        </header>
        <ControlPanel
          breadcrumbs={[
            { label: t("nav.purchases"), onClick: () => navigate(ROUTES.PURCHASES) },
            { label: t("procurement.po.title"), onClick: () => navigate(ROUTES.PURCHASES) },
            { label: isEdit ? t("procurement.po.edit") : t("procurement.po.new") },
          ]}
        />

        {!currentCompanyId || !currentBranchId ? (
          <EmptyState title={t("procurement.companyRequired.title")} message={t("procurement.companyRequired.message")} />
        ) : viewPermissionQuery.isLoading ? (
          <LoadingState label={t("procurement.loading")} />
        ) : !canManage ? (
          <ErrorState title={t("procurement.permissionRequired.title")} message={t("procurement.manageRequired.message")} />
        ) : isEdit && poDetailsQuery.isLoading ? (
          <LoadingState label={t("procurement.loading")} />
        ) : isEdit && poDetailsQuery.isError ? (
          <ErrorState title={t("procurement.error.title")} message={t("procurement.error.message")} />
        ) : notEditableAnymore ? (
          <ErrorState title={t("procurement.po.notEditable.title")} message={t("procurement.po.notEditable.message")} />
        ) : (
          <form onSubmit={submit}>
            <FormHeader
              actions={
                <>
                  <Button type="submit" variant="primary" size="sm" loading={isPending}>
                    {isPending ? t("procurement.actions.saving") : t("procurement.po.form.saveDraft")}
                  </Button>
                  <Button size="sm" variant="link" onClick={goBack}>
                    {t("procurement.actions.back")}
                  </Button>
                </>
              }
              status={
                <StatusBar
                  stages={["Draft", "Submitted", "Received", "Closed"].map((stage) => ({ id: stage, label: t(PURCHASE_ORDER_STATUS_LABEL_KEYS[stage]) }))}
                  current="Draft"
                  label={t("procurement.filters.status")}
                />
              }
            />
            <FormSheet eyebrow={t("procurement.po.title")} title={isEdit ? t("procurement.po.edit") : t("procurement.po.new")}>
              {formError && <div role="alert" className="rounded-lg border border-danger bg-danger-soft px-3 py-2 text-sm text-danger">{formError}</div>}
              <FieldGrid
                mode="edit"
                fields={[
                  {
                    id: "po-supplier",
                    label: t("procurement.po.form.supplier"),
                    value: supplierId,
                    editor: (
                      <select id="po-supplier" value={supplierId} onChange={(event) => setSupplierId(event.target.value)} disabled={suppliersQuery.isLoading} className={SELECT_CLASS}>
                        <option value="">{t("procurement.po.form.supplierSelectPlaceholder")}</option>
                        {suppliers.map((supplier) => (
                          <option key={supplier.supplierId} value={supplier.supplierId}>
                            {supplier.code} — {supplier.name}
                          </option>
                        ))}
                      </select>
                    ),
                  },
                  {
                    id: "po-expected",
                    label: t("procurement.po.form.expectedDelivery"),
                    value: expectedDeliveryDate,
                    editor: <FieldInput id="po-expected" type="date" value={expectedDeliveryDate} onChange={(event) => setExpectedDeliveryDate(event.target.value)} />,
                  },
                  {
                    id: "po-note",
                    label: t("procurement.po.form.note"),
                    value: note,
                    wide: true,
                    editor: <FieldInput id="po-note" type="text" value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} />,
                  },
                ]}
              />
              <Notebook
                tabs={[
                  {
                    id: "lines",
                    label: t("procurement.po.form.lines"),
                    content: activeItemsQuery.isLoading ? (
                      <LoadingState label={t("procurement.loading")} />
                    ) : (
                      <PurchaseOrderLineEditor
                        lines={lines}
                        onChange={setLines}
                        items={items}
                        currencyCode={previewCurrencyCode}
                        currencyMinorUnitDigits={previewCurrencyMinorUnitDigits}
                        unitsByItem={unitsByItem}
                      />
                    ),
                  },
                ]}
              />
              <div className="flex justify-end">
                <TotalsSummary rows={[]} total={{ label: t("procurement.po.total"), value: <span className="kit-num" dir="ltr">{totalText}</span> }} />
              </div>
            </FormSheet>
          </form>
        )}
      </main>
    </AppLayout>
  );
}
