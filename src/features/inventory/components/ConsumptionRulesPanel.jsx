import { useState } from "react";
import { Layers, SlidersHorizontal } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { VariantConsumptionPanel } from "./VariantConsumptionPanel";
import { ModifierAdjustmentPanel } from "./ModifierAdjustmentPanel";

const SUB_TABS = [
  ["variants", "inventory.admin.consumption.variants", Layers],
  ["modifiers", "inventory.admin.consumption.modifiers", SlidersHorizontal],
];

// Consumption rules: what a variant consumes, and how a modifier option changes it.
export function ConsumptionRulesPanel({ companyId, canView, canConfigure }) {
  const { t } = useI18n();
  const [subTab, setSubTab] = useState("variants");
  const breadcrumbs = [{ label: t("inventory.admin.tabs.consumption") }];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1" role="group" aria-label={t("inventory.admin.tabs.consumption")}>
        {SUB_TABS.map(([value, labelKey, Icon]) => (
          <button
            key={value}
            type="button"
            aria-pressed={subTab === value}
            onClick={() => setSubTab(value)}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-bold transition ${
              subTab === value ? "bg-accent-soft text-accent" : "text-muted hover:bg-hover hover:text-ink"
            }`}
          >
            <Icon size={15} />
            {t(labelKey)}
          </button>
        ))}
      </div>

      {subTab === "variants" ? (
        <VariantConsumptionPanel companyId={companyId} canView={canView} canConfigure={canConfigure} breadcrumbs={breadcrumbs} />
      ) : (
        <ModifierAdjustmentPanel companyId={companyId} canView={canView} canConfigure={canConfigure} breadcrumbs={breadcrumbs} />
      )}
    </div>
  );
}
