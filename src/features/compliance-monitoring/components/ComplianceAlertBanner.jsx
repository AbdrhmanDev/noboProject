import { Link } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { ROUTES } from "../../../utils/routes";
import { useComplianceAlerts } from "../hooks/useComplianceMonitoring";

// ZATCA monitoring (M2): the in-app banner. Dashboard (Compliance.Manage users): rejected (last 7 days), unresolved, preparation failed, late
// and long-retrying documents, and a certificate due in 30/7/1 days or expired -- with a link to the ZATCA page. POS (its branch): a short
// line for the cashier when documents are rejected/late/stuck or the certificate is 7 days or less from expiry. Nothing when all is well,
// when zatca.phase2 is off, or for a company not on KSA Phase 2.
const CERT_SOON = ["Due7", "Due1", "Expired"];

export function ComplianceAlertBanner({ companyId, branchId, variant = "dashboard", enabled = true }) {
  const { t } = useI18n();
  const alerts = useComplianceAlerts(companyId, variant === "pos" ? branchId ?? null : null, enabled && Boolean(companyId) && (variant !== "pos" || Boolean(branchId)));
  const a = alerts.data;
  if (!a?.tracked) return null;

  const documents = a.rejected + a.unresolved + a.preparationFailed + a.late + a.retryingLong;
  const certificate = variant === "pos" ? CERT_SOON.includes(a.certificateAlert) : a.certificateAlert !== "None";
  if (documents === 0 && !certificate) return null;

  const certificateText = certificate
    ? a.certificateAlert === "Expired" ? t("zatcaAlerts.certificateExpired") : t("zatcaAlerts.certificateDue", { days: Math.max(0, a.certificateDaysLeft ?? 0) })
    : null;

  if (variant === "pos") {
    return (
      <div role="alert" data-testid="zatca-alert-pos"
        className="flex items-center gap-2 rounded-pos-lg border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-200">
        <ShieldAlert size={14} className="shrink-0" />
        <span className="truncate">
          {[documents > 0 ? t("zatcaAlerts.posDocuments") : null, certificateText].filter(Boolean).join(" · ")}
        </span>
      </div>
    );
  }

  const parts = [
    a.rejected > 0 && t("zatcaAlerts.rejected", { count: a.rejected }),
    a.unresolved > 0 && t("zatcaAlerts.unresolved", { count: a.unresolved }),
    a.preparationFailed > 0 && t("zatcaAlerts.preparationFailed", { count: a.preparationFailed }),
    a.late > 0 && t("zatcaAlerts.late", { count: a.late }),
    a.retryingLong > 0 && t("zatcaAlerts.retryingLong", { count: a.retryingLong }),
    certificateText,
  ].filter(Boolean);

  return (
    <div role="alert" data-testid="zatca-alert-dashboard"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-ink">
      <span className="flex items-center gap-2">
        <ShieldAlert size={16} className="shrink-0 text-amber-600 dark:text-amber-300" />
        <span className="font-bold">{t("zatcaAlerts.title")}</span>
        <span className="text-muted">{parts.join(" · ")}</span>
      </span>
      {a.canManage && (
        <Link to={ROUTES.COMPLIANCE_MONITORING} className="rounded-lg border border-line px-3 py-1 text-xs font-bold text-ink hover:bg-hover">
          {t("zatcaAlerts.open")}
        </Link>
      )}
    </div>
  );
}
