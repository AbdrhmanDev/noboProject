import { useState } from "react";
import { useI18n } from "../../../i18n/I18nContext";
import { PlatformModal } from "../../platform/components/PlatformModal";

// Every feature flag change needs a reason (it goes into the append-only audit).
export function FeatureReasonDialog({ title, description, isPending, error, onConfirm, onClose }) {
  const { t } = useI18n();
  const [reason, setReason] = useState("");
  const trimmed = reason.trim();

  return (
    <PlatformModal title={title} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (trimmed) onConfirm(trimmed);
        }}
      >
        {description && <p className="text-sm text-muted">{description}</p>}
        <label className="block text-xs font-bold text-muted">
          {t("features.reason")} <span className="text-warning">*</span>
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={500}
            rows={3}
            className="mt-1 w-full rounded-lg border border-line bg-canvas p-2 text-sm text-ink outline-none focus:border-accent"
          />
        </label>
        {error && <div className="rounded-lg border border-danger bg-danger-soft p-2 text-xs text-danger">{error}</div>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-9 rounded-lg border border-line px-3 text-sm font-bold text-ink">
            {t("features.cancel")}
          </button>
          <button type="submit" disabled={!trimmed || isPending} className="h-9 rounded-lg bg-accent px-4 text-sm font-black text-white disabled:opacity-50">
            {isPending ? t("features.saving") : t("features.save")}
          </button>
        </div>
      </form>
    </PlatformModal>
  );
}
