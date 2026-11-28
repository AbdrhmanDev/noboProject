import { useQuery } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { getComplianceKeyHealth } from "../api/platformApi";

// Phase 2a: the compliance master key is never silently missing. Shown on every platform page (staff with Platform.Companies.View) while the
// key is missing or is not the one that encrypted the stored unit keys/CSIDs -- KSA Phase 2 sales are refused until it is fixed.
export function ComplianceKeyHealthBanner() {
  const { t } = useI18n();
  const query = useQuery({
    queryKey: ["platform", "compliance", "key-health"],
    queryFn: getComplianceKeyHealth,
    staleTime: 60_000,
  });

  if (!query.data?.requiresAttention) return null;

  return (
    <div role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-danger bg-danger-soft p-3 text-sm text-danger">
      <TriangleAlert size={18} className="mt-0.5 shrink-0" />
      <div>
        <div className="font-bold">{t(`platform.keyHealth.${query.data.status}.title`)}</div>
        <div>{t(`platform.keyHealth.${query.data.status}.body`)}</div>
      </div>
    </div>
  );
}
