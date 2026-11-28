import type { ReactNode } from "react";
import { useI18n } from "../../../i18n/I18nContext";
import { EmptyState, LoadingState } from "../../../shared/components/ui";
import { useFeature } from "../hooks/useFeatures";

// A section of a page that exists only while its feature is enabled (renders the fallback, by default nothing, otherwise).
export function FeatureGate({ code, children, fallback = null }: { code: string; children: ReactNode; fallback?: ReactNode }) {
  const { enabled, isLoading } = useFeature(code);
  if (isLoading || !enabled) return <>{fallback}</>;
  return <>{children}</>;
}

// A whole route: a disabled feature looks exactly like a page that does not exist (its backend endpoints answer 404 too).
export function FeatureRoute({ code, children }: { code: string; children: ReactNode }) {
  const { t } = useI18n();
  const { enabled, isLoading } = useFeature(code);
  if (isLoading) return <LoadingState label={t("features.checking")} />;
  if (!enabled) return <EmptyState title={t("features.notAvailableTitle")} message={t("features.notAvailableMessage")} />;
  return <>{children}</>;
}
