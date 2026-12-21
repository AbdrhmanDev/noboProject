import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { PackageCheck, Truck } from "lucide-react";
import { toast } from "sonner";
import AppLayout from "../../components/AppLayout";
import { EmptyState, ErrorState, LoadingState } from "../../shared/components/ui";
import { formatDateTime, formatMoney } from "../../shared/utils/formatters";
import { useI18n } from "../../i18n/I18nContext";
import { useCompany } from "../../features/companies/context/CompanyContext";
import { useBranch } from "../../features/branches/context/BranchContext";
import { useHasPermission } from "../../features/companies/hooks/useCompanies";
import {
  useCancelPurchaseOrder,
  useClosePurchaseOrder,
  usePurchaseOrderDetails,
  useSubmitPurchaseOrder,
} from "../../features/procurement/hooks/usePurchaseOrders";
import { GoodsReceiptDialog } from "../../features/procurement/components/GoodsReceiptDialog";
import { ConfirmActionDialog } from "../../features/procurement/components/ConfirmActionDialog";
import {
  PURCHASE_ORDER_STATUS_LABEL_KEYS,
  getProcurementErrorMessageKey,
  grnNumberDisplay,
  purchaseLineInUnit,
  purchaseOrderNumberDisplay,
} from "../../features/procurement/utils/procurementFormatters";
import {
  Button, ControlPanel, FieldGrid, FormHeader, FormSheet, ListView, Notebook, SmartButtons, StatusBar, TotalsSummary,
} from "../../shared/components/kit";
import { ROUTES, purchaseOrderEditPath } from "../../utils/routes";

const PURCHASES_VIEW_PERMISSION = "Purchases.View";
const PURCHASES_MANAGE_PERMISSION = "Purchases.Manage";
const PURCHASES_RECEIVE_PERMISSION = "Purchases.Receive";

function getErrorMessage(error, t) {
  const key = getProcurementErrorMessageKey(error);
  return key ? t(key) : error?.message || t("procurement.error.message");
}

export default function PurchaseOrderDetailsPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { purchaseOrderId } = useParams();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const [confirmAction, setConfirmAction] = useState(null); // "submit" | "cancel" | "close"
  const [showReceiveDialog, setShowReceiveDialog] = useState(false);
  const [tab, setTab] = useState("lines");

  const viewPermissionQuery = useHasPermission(currentCompanyId, PURCHASES_VIEW_PERMISSION);
  const managePermissionQuery = useHasPermission(currentCompanyId, PURCHASES_MANAGE_PERMISSION);
  const receivePermissionQuery = useHasPermission(currentCompanyId, PURCHASES_RECEIVE_PERMISSION);
  const canQuery =
    Boolean(currentCompanyId) &&
    Boolean(currentBranchId) &&
    !viewPermissionQuery.isLoading &&
    viewPermissionQuery.hasPermission;
  const canManage = !managePermissionQuery.isLoading && managePermissionQuery.hasPermission;
  const canReceive = !receivePermissionQuery.isLoading && receivePermissionQuery.hasPermission;

  // Real response root is { order, receipts } — the GET details endpoint
  // already returns the complete receipt history, so that's the one source
  // used here; the dedicated GET .../receipts endpoint stays available for
  // other workflows without being called a second time on this page.
  const poQuery = usePurchaseOrderDetails(currentCompanyId, currentBranchId, purchaseOrderId, canQuery);
  const po = poQuery.data?.order;
  const receipts = poQuery.data?.receipts || [];

  const submitMutation = useSubmitPurchaseOrder(currentCompanyId, currentBranchId, purchaseOrderId);
  const cancelMutation = useCancelPurchaseOrder(currentCompanyId, currentBranchId, purchaseOrderId);
  const closeMutation = useClosePurchaseOrder(currentCompanyId, currentBranchId, purchaseOrderId);

  const canSubmit = canManage && po?.status === "Draft";
  const canEdit = canManage && po?.status === "Draft";
  const canCancel =
    canManage && po && (po.status === "Draft" || (po.status === "Submitted" && receipts.length === 0));
  const canClose = canManage && po && (po.status === "Submitted" || po.status === "PartiallyReceived");
  const canReceiveGoods = canReceive && po && (po.status === "Submitted" || po.status === "PartiallyReceived");

  const runAction = async () => {
    if (!confirmAction) return;
    try {
      if (confirmAction === "submit") {
        await submitMutation.mutateAsync();
        toast.success(t("procurement.toast.poSubmitted"));
      } else if (confirmAction === "cancel") {
        await cancelMutation.mutateAsync();
        toast.success(t("procurement.toast.poCancelled"));
      } else if (confirmAction === "close") {
        await closeMutation.mutateAsync();
        toast.success(t("procurement.toast.poClosed"));
      }
      setConfirmAction(null);
    } catch (error) {
      toast.error(getErrorMessage(error, t));
    }
  };

  const number = po ? purchaseOrderNumberDisplay(po.purchaseOrderNumber, po.purchaseOrderNumberFormatted) : "—";
  const toList = () => navigate(ROUTES.PURCHASES);
  const orderedTotal = po ? po.lines.reduce((sum, line) => sum + Number(line.orderedQuantity), 0) : 0;
  const receivedTotal = po ? po.lines.reduce((sum, line) => sum + Number(line.receivedQuantity), 0) : 0;

  const lineColumns = po
    ? [
        {
          key: "item",
          header: t("procurement.po.form.item"),
          render: (line) => (
            <span className="font-bold">
              {line.inventoryItemName}
              <span className="ms-1 text-xs font-normal text-subtle">({line.inventoryItemCode})</span>
            </span>
          ),
        },
        // Inventory Phase 3: quantities and price in the line's own unit (cartons), with the base equivalent beside a purchase-unit line.
        { key: "unit", header: t("inventory.units.unit"), render: (line) => <span className="text-muted">{purchaseLineInUnit(line).unitName}</span> },
        {
          key: "ordered",
          header: t("procurement.receipt.ordered"),
          type: "number",
          fractionDigits: 3,
          value: (line) => Number(purchaseLineInUnit(line).ordered),
          render: (line) => {
            const view = purchaseLineInUnit(line);
            return (
              <span className="kit-num" dir="ltr">
                {view.ordered}
                {view.inPurchaseUnit && <span className="ms-1 text-xs text-subtle">= {line.orderedQuantity} {view.baseSymbol}</span>}
              </span>
            );
          },
        },
        { key: "received", header: t("procurement.receipt.previouslyReceived"), type: "number", fractionDigits: 3, value: (line) => Number(purchaseLineInUnit(line).received) },
        {
          key: "remaining",
          header: t("procurement.receipt.remaining"),
          type: "number",
          fractionDigits: 3,
          value: (line) => Number(purchaseLineInUnit(line).remaining),
          render: (line) => <span className="font-bold text-warning">{purchaseLineInUnit(line).remaining}</span>,
        },
        {
          key: "unitCost",
          header: t("procurement.po.form.unitCost"),
          type: "currency",
          value: (line) => Number(purchaseLineInUnit(line).price),
          render: (line) => formatMoney(purchaseLineInUnit(line).price, po.currencyCode, po.currencyMinorUnitDigits ?? undefined),
        },
        {
          key: "lineTotal",
          header: t("procurement.po.form.lineTotal"),
          type: "currency",
          value: (line) => Number(line.lineTotal),
          render: (line) => <span className="font-bold">{formatMoney(line.lineTotal, po.currencyCode, po.currencyMinorUnitDigits ?? undefined)}</span>,
        },
      ]
    : [];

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
            { label: t("nav.purchases"), onClick: toList },
            { label: t("procurement.po.title"), onClick: toList },
            { label: number },
          ]}
        />

        {!currentCompanyId || !currentBranchId ? (
          <EmptyState title={t("procurement.companyRequired.title")} message={t("procurement.companyRequired.message")} />
        ) : viewPermissionQuery.isLoading ? (
          <LoadingState label={t("procurement.loading")} />
        ) : !viewPermissionQuery.hasPermission ? (
          <ErrorState title={t("procurement.permissionRequired.title")} message={t("procurement.permissionRequired.message")} />
        ) : poQuery.isLoading ? (
          <LoadingState label={t("procurement.loading")} />
        ) : poQuery.isError || !po ? (
          <ErrorState title={t("procurement.po.notFound.title")} message={poQuery.error?.message || t("procurement.po.notFound.message")} />
        ) : (
          <div>
            <FormHeader
              actions={
                <>
                  {canSubmit && (
                    <Button variant="primary" size="sm" onClick={() => setConfirmAction("submit")}>
                      {t("procurement.actions.submit")}
                    </Button>
                  )}
                  {canReceiveGoods && (
                    <Button variant="primary" size="sm" icon={<PackageCheck size={14} />} onClick={() => setShowReceiveDialog(true)}>
                      {t("procurement.actions.receiveGoods")}
                    </Button>
                  )}
                  {canEdit && (
                    <Button size="sm" onClick={() => navigate(purchaseOrderEditPath(purchaseOrderId))}>
                      {t("procurement.actions.edit")}
                    </Button>
                  )}
                  {canClose && (
                    <Button size="sm" onClick={() => setConfirmAction("close")}>
                      {t("procurement.actions.close")}
                    </Button>
                  )}
                  {canCancel && (
                    <Button variant="danger" size="sm" onClick={() => setConfirmAction("cancel")}>
                      {t("procurement.actions.cancel")}
                    </Button>
                  )}
                </>
              }
              status={
                // PartiallyReceived only appears as a step while it is the current state; Cancelled replaces the pipeline.
                <StatusBar
                  stages={["Draft", "Submitted", ...(po.status === "PartiallyReceived" ? ["PartiallyReceived"] : []), "Received", "Closed"].map((stage) => ({
                    id: stage,
                    label: t(PURCHASE_ORDER_STATUS_LABEL_KEYS[stage]),
                  }))}
                  current={po.status}
                  exception={po.status === "Cancelled" ? t(PURCHASE_ORDER_STATUS_LABEL_KEYS.Cancelled) : undefined}
                  label={t("procurement.filters.status")}
                />
              }
            />
            <FormSheet
              eyebrow={t("procurement.po.title")}
              title={<span className="kit-num" dir="ltr">{number}</span>}
              smartButtons={
                <SmartButtons
                  items={[
                    { id: "receipts", label: t("procurement.receipt.history"), count: receipts.length, icon: PackageCheck, onClick: () => setTab("receipts") },
                    { id: "progress", label: t("procurement.receipt.progress"), count: `${receivedTotal} / ${orderedTotal}`, icon: Truck, onClick: () => setTab("lines") },
                  ]}
                />
              }
            >
              <FieldGrid
                fields={[
                  { id: "supplier", label: t("procurement.po.form.supplier"), value: po.supplierName },
                  { id: "expected", label: t("procurement.po.form.expectedDelivery"), value: po.expectedDeliveryDateUtc ? formatDateTime(po.expectedDeliveryDateUtc) : "" },
                  { id: "created", label: t("procurement.po.created"), value: formatDateTime(po.createdAtUtc) },
                  { id: "submitted", label: t("procurement.po.submitted"), value: po.submittedAtUtc ? formatDateTime(po.submittedAtUtc) : "" },
                  ...(po.note ? [{ id: "note", label: t("procurement.po.form.note"), value: po.note, wide: true }] : []),
                ]}
              />
              <Notebook
                activeTab={tab}
                onTabChange={setTab}
                tabs={[
                  {
                    id: "lines",
                    label: t("procurement.po.form.lines"),
                    content: (
                      <div className="space-y-3">
                        <ListView columns={lineColumns} rows={po.lines} getRowKey={(line) => line.purchaseOrderLineId} />
                        <div className="flex justify-end">
                          <TotalsSummary rows={[]} total={{ label: t("procurement.po.total"), value: <span className="kit-num" dir="ltr">{formatMoney(po.totalAmount, po.currencyCode, po.currencyMinorUnitDigits ?? undefined)}</span> }} />
                        </div>
                      </div>
                    ),
                  },
                  {
                    id: "receipts",
                    label: `${t("procurement.receipt.history")} (${receipts.length})`,
                    content:
                      receipts.length === 0 ? (
                        <EmptyState title={t("procurement.receipt.empty.title")} message={t("procurement.receipt.empty.message")} />
                      ) : (
                        <div className="space-y-2">
                          {receipts.map((receipt) => (
                            <div key={receipt.purchaseGoodsReceiptId} className="rounded-lg border border-line p-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="kit-num text-sm font-black text-ink" dir="ltr">{grnNumberDisplay(receipt.grnNumber, receipt.grnNumberFormatted)}</span>
                                <span className="text-xs text-subtle">{formatDateTime(receipt.receivedAtUtc)}</span>
                              </div>
                              <div className="mt-1 text-xs text-muted">
                                {receipt.inventoryLocationId
                                  ? `${receipt.inventoryLocationCode} — ${receipt.inventoryLocationName}`
                                  : t("procurement.receipt.notInventoryTracked")}
                              </div>
                              <div className="mt-2 space-y-1">
                                {receipt.lines.map((line) => (
                                  <div key={line.purchaseOrderLineId} className="flex items-center justify-between text-xs text-muted">
                                    <span>{line.inventoryItemName}</span>
                                    <span className="kit-num font-bold text-success" dir="ltr">
                                      +{line.purchaseQuantity ?? line.receivedQuantity}
                                      {line.purchaseQuantity != null && (
                                        <span className="ms-1 font-normal text-subtle">
                                          {po.lines.find((poLine) => poLine.purchaseOrderLineId === line.purchaseOrderLineId)?.purchaseUnitName} = {line.receivedQuantity}
                                        </span>
                                      )}
                                    </span>
                                  </div>
                                ))}
                              </div>
                              {receipt.note && <p className="mt-2 text-xs text-subtle">{receipt.note}</p>}
                            </div>
                          ))}
                        </div>
                      ),
                  },
                ]}
              />
            </FormSheet>
          </div>
        )}

      {showReceiveDialog && po && (
        <GoodsReceiptDialog
          companyId={currentCompanyId}
          branchId={currentBranchId}
          purchaseOrder={po}
          onClose={() => setShowReceiveDialog(false)}
          onSuccess={() => setShowReceiveDialog(false)}
        />
      )}

      {confirmAction && (
        <ConfirmActionDialog
          title={t(`procurement.actions.${confirmAction}`)}
          message={t(`procurement.confirm.${confirmAction}Po`, {
            number: purchaseOrderNumberDisplay(po?.purchaseOrderNumber, po?.purchaseOrderNumberFormatted),
          })}
          confirmLabel={t(`procurement.actions.${confirmAction}`)}
          tone={confirmAction === "cancel" ? "danger" : "default"}
          isPending={submitMutation.isPending || cancelMutation.isPending || closeMutation.isPending}
          onConfirm={runAction}
          onClose={() => setConfirmAction(null)}
        />
      )}
      </main>
    </AppLayout>
  );
}
