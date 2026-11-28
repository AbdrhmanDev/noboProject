import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { httpClient } from "../../../shared/api/httpClient";
import { StatusBadge } from "../../../shared/components/ui";
import { formatDateTime } from "../../../shared/utils/formatters";
import { useI18n } from "../../../i18n/I18nContext";

// Phase 2c (owner decision, option b): NOBO staff unlock -- or lock again -- onboarding against ZATCA's REAL environment (Core) for one
// company, always with a reason (audited, append-only on the server). The owner then runs the steps with their own OTP. While Core does not
// exist yet (coreEnabled = false) the unlock is recorded but nothing can be onboarded against Core.
const url = (companyId) => `/api/platform/compliance/companies/${companyId}/core-onboarding`;

export function PlatformCoreOnboardingPanel({ companyId, canManage }) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const key = ["platform", "coreOnboarding", companyId];

  const query = useQuery({
    queryKey: key,
    queryFn: async () => (await httpClient.get(url(companyId))).data,
    enabled: Boolean(companyId) && canManage,
  });
  const mutation = useMutation({
    mutationFn: async (unlocked) => (await httpClient.put(url(companyId), { unlocked, reason: reason.trim() })).data,
    onSuccess: (data) => {
      queryClient.setQueryData(key, data);
      setReason("");
      setError("");
    },
    onError: (e) => setError(e?.message || t("platform.error.message")),
  });

  if (!canManage) return null;
  const access = query.data;

  return (
    <section className="space-y-2 rounded-xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-black text-ink">{t("platform.coreOnboarding.title")}</div>
        {access && (
          <StatusBadge tone={access.unlocked ? "warning" : "neutral"}>
            {access.unlocked ? t("platform.coreOnboarding.unlocked") : t("platform.coreOnboarding.locked")}
          </StatusBadge>
        )}
      </div>
      <p className="text-xs leading-5 text-subtle">{t("platform.coreOnboarding.help")}</p>
      {access && !access.coreEnabled && <p className="text-xs text-warning">{t("platform.coreOnboarding.coreNotAvailable")}</p>}
      {access?.changedAtUtc && (
        <p className="text-xs text-subtle">
          {t("platform.coreOnboarding.lastChange")}: {formatDateTime(access.changedAtUtc)} — {access.reason}
        </p>
      )}
      {query.isError && <p className="text-xs text-danger">{query.error?.message}</p>}
      {access && (
        <div className="space-y-2">
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={2}
            placeholder={t("platform.coreOnboarding.reasonPlaceholder")}
            className="w-full rounded-lg border border-line bg-canvas p-2 text-sm text-ink outline-none" />
          <button type="button" disabled={!reason.trim() || mutation.isPending} onClick={() => mutation.mutate(!access.unlocked)}
            className="rounded-lg border border-line px-3 py-2 text-xs font-bold text-ink disabled:cursor-not-allowed disabled:opacity-40">
            {access.unlocked ? t("platform.coreOnboarding.lock") : t("platform.coreOnboarding.unlock")}
          </button>
        </div>
      )}
      {error && <p className="text-xs text-danger">{error}</p>}
    </section>
  );
}
