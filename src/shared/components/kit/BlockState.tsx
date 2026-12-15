import "./kit.css";
import "../ui/skeleton.css";
import type { ReactNode } from "react";
import { AlertTriangle, Inbox } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";

export type BlockStatus = "loading" | "error" | "empty" | "ready";

export type BlockStateProps = {
  status: BlockStatus;
  /** Shown for "empty". */
  emptyMessage?: string;
  /** Shown for "error" (never a raw server text). */
  errorMessage?: string;
  /** Rows of skeleton while loading. */
  rows?: number;
  children?: ReactNode;
};

// The loading / empty / error state of ONE block of a page, so a failing call only affects its own block.
export function BlockState({ status, emptyMessage, errorMessage, rows = 3, children }: BlockStateProps) {
  const { t } = useI18n();
  if (status === "ready") return <>{children}</>;
  if (status === "loading") {
    return (
      <div role="status" aria-busy="true" className="space-y-2 py-1">
        <span className="sr-only">{t("kit.list.loading")}</span>
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} aria-hidden="true" className="nobo-skeleton h-4 rounded" style={{ width: `${90 - index * 12}%` }} />
        ))}
      </div>
    );
  }
  const error = status === "error";
  const Icon = error ? AlertTriangle : Inbox;
  return (
    <div role={error ? "alert" : undefined} className={`flex items-center justify-center gap-2 py-4 text-center text-sm ${error ? "text-danger" : "text-subtle"}`}>
      <Icon size={16} aria-hidden="true" className="shrink-0" />
      <span>{error ? errorMessage ?? t("kit.block.error") : emptyMessage ?? t("kit.block.empty")}</span>
    </div>
  );
}
