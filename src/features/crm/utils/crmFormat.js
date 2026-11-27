import { useI18n } from "../../../i18n/I18nContext";

export const HEALTH_TONES = { healthy: "success", declining: "warning", risk: "danger", suspended: "muted" };

// "2 days", in the wording each language needs for that count.
export function useCrmDurations() {
  const { t } = useI18n();
  const duration = (count) => {
    if (count === 1) return t("crm.duration.one");
    if (count === 2) return t("crm.duration.two");
    return t(count <= 10 ? "crm.duration.few" : "crm.duration.many", { count });
  };
  const ago = (count) => {
    if (count === 0) return t("crm.today");
    if (count === 1) return t("crm.yesterday");
    return t("crm.ago", { duration: duration(count) });
  };
  return { duration, ago };
}

export const formatCrmNumber = (value) => Number(value).toLocaleString("en-US");
