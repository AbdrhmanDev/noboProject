import { useState } from "react";
import { Boxes, Layers3, MapPin, Settings2, SlidersHorizontal, Tags } from "lucide-react";
import AppLayout from "../../components/AppLayout";
import { EmptyState, ErrorState, LoadingState } from "../../shared/components/ui";
import { useI18n } from "../../i18n/I18nContext";
import { useCompany } from "../../features/companies/context/CompanyContext";
import { useBranch } from "../../features/branches/context/BranchContext";
import { useHasPermission } from "../../features/companies/hooks/useCompanies";
import { InventoryItemsPanel } from "../../features/inventory/components/InventoryItemsPanel";
import { InventoryLocationsPanel } from "../../features/inventory/components/InventoryLocationsPanel";
import { ConsumptionRulesPanel } from "../../features/inventory/components/ConsumptionRulesPanel";
import { InventorySettingsPanel } from "../../features/inventory/components/InventoryPhase0Panels";
import { CountThresholdsField, InventoryCategoriesPanel, TransitAlertField } from "../../features/inventory/components/InventoryCategoryPanels";
import { ROUTES } from "../../utils/routes";

const INVENTORY_VIEW_PERMISSION = "Inventory.View";
const INVENTORY_CONFIGURE_PERMISSION = "Inventory.Configure";

const TABS = [
  ["items", "inventory.admin.tabs.items", Boxes],
  ["categories", "inventory.admin.tabs.categories", Tags],
  ["locations", "inventory.admin.tabs.locations", MapPin],
  ["consumption", "inventory.admin.tabs.consumption", Layers3],
  ["settings", "inventory.admin.tabs.settings", SlidersHorizontal],
];

// Inventory configuration, on the back-office kit: items, locations, consumption rules and settings.
export default function InventoryAdminPage() {
  const { t } = useI18n();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const [tab, setTab] = useState("items");

  const viewPermissionQuery = useHasPermission(currentCompanyId, INVENTORY_VIEW_PERMISSION);
  const configurePermissionQuery = useHasPermission(currentCompanyId, INVENTORY_CONFIGURE_PERMISSION);
  const canView = Boolean(currentCompanyId) && !viewPermissionQuery.isLoading && viewPermissionQuery.hasPermission;
  const canConfigure = Boolean(currentCompanyId) && !configurePermissionQuery.isLoading && configurePermissionQuery.hasPermission;

  return (
    <AppLayout activePath={ROUTES.INVENTORY_ADMIN} kit>
      <main className="space-y-3">
        <header className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-line bg-surface px-4 py-2.5 shadow-[var(--shadow-surface)]">
          <div className="flex items-center gap-2 text-lg font-bold text-ink">
            <Settings2 size={18} className="text-accent" />
            {t("inventory.admin.title")}
          </div>
          <nav className="flex flex-wrap gap-1" aria-label={t("inventory.admin.title")}>
            {TABS.map(([value, labelKey, Icon]) => (
              <button
                key={value}
                type="button"
                onClick={() => setTab(value)}
                aria-current={tab === value ? "page" : undefined}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-bold transition ${
                  tab === value ? "bg-accent-soft text-accent" : "text-muted hover:bg-hover hover:text-ink"
                }`}
              >
                <Icon size={15} />
                {t(labelKey)}
              </button>
            ))}
          </nav>
        </header>

        {!currentCompanyId ? (
          <EmptyState title={t("inventory.admin.gate.companyRequired.title")} message={t("inventory.admin.gate.companyRequired.message")} />
        ) : viewPermissionQuery.isLoading ? (
          <LoadingState label={t("inventory.gate.checkingPermissions")} />
        ) : !canView ? (
          <ErrorState title={t("inventory.gate.permissionRequired.title")} message={t("inventory.admin.gate.permissionRequired.message")} />
        ) : tab === "items" ? (
          <InventoryItemsPanel companyId={currentCompanyId} canView={canView} canConfigure={canConfigure} />
        ) : tab === "locations" ? (
          <InventoryLocationsPanel companyId={currentCompanyId} branchId={currentBranchId} canView={canView} canConfigure={canConfigure} />
        ) : tab === "categories" ? (
          <InventoryCategoriesPanel companyId={currentCompanyId} canConfigure={canConfigure} />
        ) : tab === "settings" ? (
          <div className="space-y-3">
            <InventorySettingsPanel companyId={currentCompanyId} canConfigure={canConfigure} />
            <CountThresholdsField companyId={currentCompanyId} canConfigure={canConfigure} />
            <TransitAlertField companyId={currentCompanyId} canConfigure={canConfigure} />
          </div>
        ) : (
          <ConsumptionRulesPanel companyId={currentCompanyId} canView={canView} canConfigure={canConfigure} />
        )}
      </main>
    </AppLayout>
  );
}
