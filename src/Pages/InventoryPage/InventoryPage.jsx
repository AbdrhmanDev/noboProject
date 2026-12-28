import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import AppLayout from "../../components/AppLayout";
import { EmptyState, ErrorState, LoadingState } from "../../shared/components/ui";
import { useI18n } from "../../i18n/I18nContext";
import { useCompany } from "../../features/companies/context/CompanyContext";
import { useBranch } from "../../features/branches/context/BranchContext";
import { useHasPermission, useMyCompanies } from "../../features/companies/hooks/useCompanies";
import { InventoryOperationsHeader } from "../../features/inventory/components/InventoryOperationsHeader";
import { INVENTORY_TABS } from "../../features/inventory/utils/inventoryTabs";
import { StockPanel } from "../../features/inventory/components/StockPanel";
import { InventoryLedgerPanel } from "../../features/inventory/components/InventoryLedgerPanel";
import { InventoryOverviewPanel } from "../../features/inventory/components/InventoryOverviewPanel";
import { InventoryRefundsPanel } from "../../features/inventory/components/InventoryPhase0Panels";
import { InventoryItemForm } from "../../features/inventory/components/InventoryItemForm";
import { InventoryValuationForm, InventoryValuationList } from "../../features/inventory/components/InventoryValuationViews";
import { InventoryReportsView } from "../../features/inventory/components/InventoryReportsView";
import { InventoryCountCreate, InventoryCountForm, InventoryCountList } from "../../features/inventory/components/InventoryCountViews";
import { InventoryWasteCreate, InventoryWasteForm, InventoryWasteList } from "../../features/inventory/components/InventoryWasteViews";
import { InventoryTransferCreate, InventoryTransferForm, InventoryTransferList } from "../../features/inventory/components/InventoryTransferViews";
import { InventoryReorderView } from "../../features/inventory/components/InventoryReorderViews";
import { InventoryWriteOffForm, InventoryWriteOffList } from "../../features/inventory/components/InventoryWriteOffViews";
import { FEATURE_INVENTORY_WRITE_OFF } from "../../features/inventory/api/inventoryWriteOffApi";
import { useFeature } from "../../features/feature-flags/hooks/useFeatures";
import { ROUTES } from "../../utils/routes";

const INVENTORY_VIEW_PERMISSION = "Inventory.View";
const INVENTORY_ADJUST_STOCK_PERMISSION = "Inventory.AdjustStock";
const INVENTORY_CONFIGURE_PERMISSION = "Inventory.Configure";
const INVENTORY_COUNT_PERMISSION = "Inventory.Count";
const INVENTORY_RECORD_WASTE_PERMISSION = "Inventory.RecordWaste";
const INVENTORY_TRANSFER_PERMISSION = "Inventory.Transfer";
const PURCHASES_MANAGE_PERMISSION = "Purchases.Manage";
const TAB_IDS = INVENTORY_TABS.map(([id]) => id);

// Inventory, on the back-office kit. The tab, an open item (?item=&location=) and an open valuation (?valuation=) live in the
// URL, so Back returns to the list and a link opens the same record.
export default function InventoryPage() {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const requestedOrDefault = TAB_IDS.includes(requestedTab) ? requestedTab : "overview";
  const itemId = searchParams.get("item");
  const itemLocationId = searchParams.get("location") || "";
  const valuationId = searchParams.get("valuation");
  const countId = searchParams.get("count");
  const wasteId = searchParams.get("waste");
  const transferId = searchParams.get("transfer");
  const writeOffId = searchParams.get("writeoff");
  // Report review item ب: ?tab=ledger&item=&from=&to=&location= opens the movements of one item over a report's period.
  const ledgerFrom = searchParams.get("from") || "";
  const ledgerTo = searchParams.get("to") || "";
  const writeOffFeature = useFeature(FEATURE_INVENTORY_WRITE_OFF);

  const navigate = (next) => {
    const params = new URLSearchParams();
    Object.entries(next).forEach(([key, value]) => value && params.set(key, value));
    setSearchParams(params);
  };
  // Movement type the Ledger opens pre-filtered on (from an Overview card / movement row).
  const [ledgerType, setLedgerType] = useState("");
  const openLedger = (transactionType = "") => {
    setLedgerType(transactionType);
    navigate({ tab: "ledger" });
  };
  const switchTab = (next) => {
    if (next === "ledger") setLedgerType("");
    navigate({ tab: next === "overview" ? "" : next });
  };
  const [notice, setNotice] = useState("");

  const viewPermissionQuery = useHasPermission(currentCompanyId, INVENTORY_VIEW_PERMISSION);
  const adjustPermissionQuery = useHasPermission(currentCompanyId, INVENTORY_ADJUST_STOCK_PERMISSION);
  const configurePermissionQuery = useHasPermission(currentCompanyId, INVENTORY_CONFIGURE_PERMISSION);
  const countPermissionQuery = useHasPermission(currentCompanyId, INVENTORY_COUNT_PERMISSION);
  const wastePermissionQuery = useHasPermission(currentCompanyId, INVENTORY_RECORD_WASTE_PERMISSION);
  const transferPermissionQuery = useHasPermission(currentCompanyId, INVENTORY_TRANSFER_PERMISSION);
  const purchasePermissionQuery = useHasPermission(currentCompanyId, PURCHASES_MANAGE_PERMISSION);
  const ready = Boolean(currentCompanyId) && Boolean(currentBranchId);
  const canView = ready && !viewPermissionQuery.isLoading && viewPermissionQuery.hasPermission;
  const canAdjust = ready && !adjustPermissionQuery.isLoading && adjustPermissionQuery.hasPermission;
  const canConfigure = ready && !configurePermissionQuery.isLoading && configurePermissionQuery.hasPermission;
  const canCount = ready && !countPermissionQuery.isLoading && countPermissionQuery.hasPermission;
  const canRecordWaste = ready && !wastePermissionQuery.isLoading && wastePermissionQuery.hasPermission;
  const canTransfer = ready && !transferPermissionQuery.isLoading && transferPermissionQuery.hasPermission;
  const canPurchase = ready && !purchasePermissionQuery.isLoading && purchasePermissionQuery.hasPermission;
  // Without Inventory.View: a counter sees the counts, a waste recorder the waste, a storekeeper the transfers -- nothing else.
  const limitedTabs = INVENTORY_TABS.filter(([id]) => (id === "counts" && canCount) || (id === "waste" && canRecordWaste) || (id === "transfers" && canTransfer));
  const limited = !canView && limitedTabs.length > 0;
  const tab = limited ? (limitedTabs.some(([id]) => id === requestedOrDefault) ? requestedOrDefault : limitedTabs[0][0]) : requestedOrDefault;

  const myCompaniesQuery = useMyCompanies(Boolean(currentCompanyId));
  const currencyCode = myCompaniesQuery.data?.find((company) => company.companyId === currentCompanyId)?.defaultCurrency || "";

  const notify = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3000);
  };

  // List screens keep their header still and scroll only the list; forms and dashboards scroll as a page.
  const isFillList = (tab === "stock" && !itemId) || (tab === "valuation" && !valuationId) || (tab === "counts" && !countId) || (tab === "waste" && !wasteId && (!writeOffId || writeOffId === "list")) || (tab === "transfers" && !transferId);

  const body = () => {
    if (tab === "overview")
      return <InventoryOverviewPanel companyId={currentCompanyId} branchId={currentBranchId} canView={canView} onOpenLedger={openLedger} currencyCode={currencyCode} />;
    if (tab === "refunds") return <InventoryRefundsPanel companyId={currentCompanyId} branchId={currentBranchId} canAdjust={canAdjust} />;
    if (tab === "stock" && itemId)
      return (
        <InventoryItemForm
          companyId={currentCompanyId}
          branchId={currentBranchId}
          itemId={itemId}
          locationId={itemLocationId}
          currencyCode={currencyCode}
          canConfigure={canConfigure}
          onBack={() => navigate({ tab: "stock", location: itemLocationId })}
        />
      );
    if (tab === "stock")
      return (
        <StockPanel
          companyId={currentCompanyId}
          branchId={currentBranchId}
          canView={canView}
          canAdjust={canAdjust}
          notify={notify}
          currencyCode={currencyCode}
          locationId={itemLocationId}
          onLocationChange={(location) => navigate({ tab: "stock", location })}
          onOpenItem={(item, location) => navigate({ tab: "stock", item, location })}
        />
      );
    if (tab === "valuation" && valuationId)
      return (
        <InventoryValuationForm
          companyId={currentCompanyId}
          branchId={currentBranchId}
          documentId={valuationId}
          canAdjust={canAdjust}
          currencyCode={currencyCode}
          onBack={() => navigate({ tab: "valuation" })}
        />
      );
    if (tab === "valuation")
      return <InventoryValuationList companyId={currentCompanyId} branchId={currentBranchId} canAdjust={canAdjust} onOpen={(valuation) => navigate({ tab: "valuation", valuation })} />;
    if (tab === "counts" && countId === "new")
      return <InventoryCountCreate companyId={currentCompanyId} branchId={currentBranchId} onCreated={(count) => navigate({ tab: "counts", count })} onBack={() => navigate({ tab: "counts" })} />;
    if (tab === "counts" && countId)
      return (
        <InventoryCountForm
          companyId={currentCompanyId}
          branchId={currentBranchId}
          documentId={countId}
          canCount={canCount}
          canAdjust={canAdjust}
          canConfigure={canConfigure}
          currencyCode={currencyCode}
          onBack={() => navigate({ tab: "counts" })}
        />
      );
    if (tab === "counts") return <InventoryCountList companyId={currentCompanyId} branchId={currentBranchId} canCount={canCount} onOpen={(count) => navigate({ tab: "counts", count })} />;
    if (tab === "waste" && writeOffId && writeOffFeature.enabled && writeOffId !== "list")
      return (
        <InventoryWriteOffForm
          companyId={currentCompanyId}
          branchId={currentBranchId}
          minutesId={writeOffId}
          currencyCode={currencyCode}
          onBack={() => navigate({ tab: "waste" })}
          onList={() => navigate({ tab: "waste", writeoff: "list" })}
        />
      );
    if (tab === "waste" && writeOffId && writeOffFeature.enabled)
      return (
        <InventoryWriteOffList
          companyId={currentCompanyId}
          branchId={currentBranchId}
          canRecord={canRecordWaste}
          canConfigure={canConfigure}
          currencyCode={currencyCode}
          onOpen={(id) => navigate({ tab: "waste", writeoff: id })}
          onOpenWaste={(waste) => navigate({ tab: "waste", waste })}
          onBack={() => navigate({ tab: "waste" })}
        />
      );
    if (tab === "waste" && wasteId === "new")
      return <InventoryWasteCreate companyId={currentCompanyId} branchId={currentBranchId} onCreated={(waste) => navigate({ tab: "waste", waste })} onBack={() => navigate({ tab: "waste" })} />;
    if (tab === "waste" && wasteId)
      return (
        <InventoryWasteForm
          companyId={currentCompanyId}
          branchId={currentBranchId}
          documentId={wasteId}
          canRecord={canRecordWaste}
          canAdjust={canAdjust}
          canConfigure={canConfigure}
          currencyCode={currencyCode}
          onBack={() => navigate({ tab: "waste" })}
        />
      );
    if (tab === "waste")
      return (
        <InventoryWasteList
          companyId={currentCompanyId}
          branchId={currentBranchId}
          canRecord={canRecordWaste || canAdjust}
          onOpen={(waste) => navigate({ tab: "waste", waste })}
          onWriteOffs={writeOffFeature.enabled ? () => navigate({ tab: "waste", writeoff: "list" }) : undefined}
        />
      );
    if (tab === "transfers" && transferId === "new")
      return <InventoryTransferCreate companyId={currentCompanyId} branchId={currentBranchId} onCreated={(transfer) => navigate({ tab: "transfers", transfer })} onBack={() => navigate({ tab: "transfers" })} />;
    if (tab === "transfers" && transferId)
      return (
        <InventoryTransferForm companyId={currentCompanyId} branchId={currentBranchId} documentId={transferId} currencyCode={currencyCode} onBack={() => navigate({ tab: "transfers" })} />
      );
    if (tab === "transfers")
      return <InventoryTransferList companyId={currentCompanyId} branchId={currentBranchId} canTransfer={canTransfer} onOpen={(transfer) => navigate({ tab: "transfers", transfer })} />;
    if (tab === "reorder")
      return <InventoryReorderView companyId={currentCompanyId} branchId={currentBranchId} canConfigure={canConfigure} canPurchase={canPurchase} currencyCode={currencyCode} />;
    if (tab === "reports") return <InventoryReportsView companyId={currentCompanyId} branchId={currentBranchId} currencyCode={currencyCode} />;
    return (
      <InventoryLedgerPanel
        key={`${ledgerType || "all"}:${itemId || ""}:${itemLocationId}:${ledgerFrom}:${ledgerTo}`}
        initialTransactionType={ledgerType}
        initialItemId={itemId || ""}
        initialLocationId={itemLocationId}
        initialFrom={ledgerFrom}
        initialTo={ledgerTo}
        companyId={currentCompanyId}
        branchId={currentBranchId}
        canView={canView}
      />
    );
  };

  return (
    <AppLayout activePath={ROUTES.INVENTORY} kit fill={isFillList}>
      <main className={`${isFillList ? "kit-fill " : ""}space-y-3`}>
        <InventoryOperationsHeader tab={tab} setTab={switchTab} tabs={limited ? limitedTabs : INVENTORY_TABS} />

        {notice && (
          <div className="rounded-xl border border-accent-line bg-accent-soft px-3 py-2 text-xs text-accent">
            {notice}
          </div>
        )}

        {!ready ? (
          <EmptyState title={t("inventory.gate.companyRequired.title")} message={t("inventory.gate.companyRequired.message")} />
        ) : viewPermissionQuery.isLoading || countPermissionQuery.isLoading || wastePermissionQuery.isLoading || transferPermissionQuery.isLoading ? (
          <LoadingState label={t("inventory.gate.checkingPermissions")} />
        ) : !canView && !canCount && !canRecordWaste && !canTransfer ? (
          <ErrorState title={t("inventory.gate.permissionRequired.title")} message={t("inventory.gate.permissionRequired.message")} />
        ) : (
          body()
        )}
      </main>
    </AppLayout>
  );
}
