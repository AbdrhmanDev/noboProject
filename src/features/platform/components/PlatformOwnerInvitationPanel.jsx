import { MailCheck, Send } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { formatDateTime } from "../../../shared/utils/formatters";
import { StatusBadge } from "../../../shared/components/ui";
import { useCompanyOwnerInvitation, useResendCompanyOwnerInvitation } from "../hooks/usePlatform";

const TONE = { Pending: "warning", Accepted: "success", Expired: "danger" };

// The owner of a company NOBO support created: whether they have set their password (the invitation link, valid 7 days), when the email
// was last sent, and "Resend" (a new link; the previous one stops working). Support never sees or sets the password.
export function PlatformOwnerInvitationPanel({ companyId, canResend }) {
  const { t } = useI18n();
  const query = useCompanyOwnerInvitation(companyId);
  const resend = useResendCompanyOwnerInvitation(companyId);
  const invitation = query.data;
  if (query.isLoading || !invitation) return null;

  const resendable = invitation.kind === "SetPassword" && invitation.status !== "Accepted";

  return (
    <section className="rounded-xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-black text-ink">
          <MailCheck size={16} /> {t("platform.ownerInvitation.title")}
        </h3>
        <StatusBadge tone={TONE[invitation.status] || "neutral"}>{t(`platform.ownerInvitation.status.${invitation.status}`)}</StatusBadge>
      </div>
      <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
        <div><dt className="text-subtle">{t("platform.ownerInvitation.email")}</dt><dd className="font-bold text-ink" dir="ltr">{invitation.ownerEmail}</dd></div>
        <div><dt className="text-subtle">{t("platform.ownerInvitation.kind")}</dt><dd className="text-ink">{t(`platform.ownerInvitation.kind.${invitation.kind}`)}</dd></div>
        {invitation.expiresAtUtc && invitation.status !== "Accepted" && (
          <div><dt className="text-subtle">{t("platform.ownerInvitation.expires")}</dt><dd className="text-ink">{formatDateTime(invitation.expiresAtUtc)}</dd></div>
        )}
        {invitation.acceptedAtUtc && (
          <div><dt className="text-subtle">{t("platform.ownerInvitation.accepted")}</dt><dd className="text-ink">{formatDateTime(invitation.acceptedAtUtc)}</dd></div>
        )}
        <div>
          <dt className="text-subtle">{t("platform.ownerInvitation.lastSent")}</dt>
          <dd className={invitation.lastDeliveryFailed ? "font-bold text-danger" : "text-ink"}>
            {invitation.lastSentAtUtc ? formatDateTime(invitation.lastSentAtUtc) : "—"}
            {invitation.lastDeliveryFailed && ` · ${t("platform.ownerInvitation.deliveryFailed")}`}
            {` · ${t("platform.ownerInvitation.sendCount", { count: invitation.sendCount })}`}
          </dd>
        </div>
      </dl>
      {resendable && canResend && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={resend.isPending}
            onClick={() => resend.mutate()}
            className="flex h-9 items-center gap-2 rounded-lg border border-accent-line bg-accent-soft px-3 text-xs font-bold text-accent disabled:opacity-50"
          >
            <Send size={14} /> {resend.isPending ? t("platform.ownerInvitation.resending") : t("platform.ownerInvitation.resend")}
          </button>
          {resend.isError && <span className="text-xs text-danger">{resend.error?.message}</span>}
          {resend.isSuccess && !resend.data?.lastDeliveryFailed && <span className="text-xs text-success">{t("platform.ownerInvitation.resent")}</span>}
        </div>
      )}
    </section>
  );
}
