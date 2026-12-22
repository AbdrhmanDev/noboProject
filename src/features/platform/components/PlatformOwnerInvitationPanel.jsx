import { Copy, KeyRound, MailCheck, Send } from "lucide-react";
import { useState } from "react";
import { env } from "../../../app/config/env";
import { useI18n } from "../../../i18n/I18nContext";
import { formatDateTime } from "../../../shared/utils/formatters";
import { StatusBadge } from "../../../shared/components/ui";
import { useCompanyOwnerInvitation, useCurrentPlatformAccess, useResendCompanyOwnerInvitation, useRevealCompanyOwnerSetPasswordLink, useSetCompanyOwnerPassword } from "../hooks/usePlatform";
import { PLATFORM_OWNER_ROLE } from "./PlatformOwnerGate";

const TONE = { Pending: "warning", Accepted: "success", Expired: "danger" };

// The owner of a company NOBO support created: whether they have set their password (the invitation link, valid 7 days), when the email
// was last sent, and "Resend" (a new link; the previous one stops working). Support never sees or sets the password.
// SelfHosted (no e-mail, owner decision 2026-12-22): instead of "Resend", the Platform Owner can show a one-time link valid one hour, to open
// on the customer's PC so the owner types the password; it is shown here once and never stored.
// SelfHosted, once the owner has a password: the Platform Owner can set a NEW one (typed twice) when the owner forgot it; every session of
// the owner's account is signed out and the action is audited (never the password).
export function PlatformOwnerInvitationPanel({ companyId, canResend }) {
  const { t } = useI18n();
  const query = useCompanyOwnerInvitation(companyId);
  const resend = useResendCompanyOwnerInvitation(companyId);
  const reveal = useRevealCompanyOwnerSetPasswordLink(companyId);
  const access = useCurrentPlatformAccess();
  const [copied, setCopied] = useState(false);
  const invitation = query.data;
  if (query.isLoading || !invitation) return null;

  const resendable = invitation.kind === "SetPassword" && invitation.status !== "Accepted";
  const selfHosted = env.deploymentMode === "SelfHosted";
  const isPlatformOwner = (access.data?.roles ?? []).some((role) => role.code === PLATFORM_OWNER_ROLE);
  const link = reveal.data;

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
      {resendable && selfHosted && isPlatformOwner && (
        <div className="mt-3 flex flex-col gap-2">
          <button
            type="button"
            disabled={reveal.isPending}
            onClick={() => { setCopied(false); reveal.mutate(); }}
            className="flex h-9 w-fit items-center gap-2 rounded-lg border border-accent-line bg-accent-soft px-3 text-xs font-bold text-accent disabled:opacity-50"
          >
            <KeyRound size={14} /> {t("platform.ownerInvitation.oneTimeLink")}
          </button>
          <p className="text-xs text-subtle">{t("platform.ownerInvitation.oneTimeLinkHint")}</p>
          {reveal.isError && <span className="text-xs text-danger">{reveal.error?.message}</span>}
          {link && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-canvas p-2">
              <code className="min-w-0 flex-1 break-all text-xs text-ink" dir="ltr">{link.setPasswordUrl}</code>
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(link.setPasswordUrl).then(() => setCopied(true))}
                className="flex h-8 items-center gap-1 rounded-md border border-line px-2 text-xs font-bold text-ink"
              >
                <Copy size={13} /> {copied ? t("platform.ownerInvitation.copied") : t("platform.ownerInvitation.copy")}
              </button>
              <span className="w-full text-xs text-subtle">{t("platform.ownerInvitation.oneTimeLinkExpires", { at: formatDateTime(link.expiresAtUtc) })}</span>
            </div>
          )}
        </div>
      )}
      {!resendable && selfHosted && isPlatformOwner && <OwnerPasswordForm companyId={companyId} />}
      {resendable && canResend && !selfHosted && (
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

function OwnerPasswordForm({ companyId }) {
  const { t } = useI18n();
  const save = useSetCompanyOwnerPassword(companyId);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setDone(null);
    if (!password) return setError(t("platform.ownerPassword.required"));
    if (password !== confirm) return setError(t("platform.ownerPassword.mismatch"));
    try {
      const result = await save.mutateAsync({ newPassword: password, confirmPassword: confirm });
      setPassword("");
      setConfirm("");
      setDone(result);
    } catch (saveError) {
      setError(saveError?.message || t("platform.ownerPassword.error"));
    }
  };

  const input = "h-9 w-full rounded-lg border border-line bg-canvas px-2 text-sm text-ink outline-none";
  return (
    <form onSubmit={submit} className="mt-3 flex flex-col gap-2 rounded-lg border border-line bg-canvas p-3">
      <div className="flex items-center gap-2 text-xs font-black text-ink"><KeyRound size={14} /> {t("platform.ownerPassword.title")}</div>
      <p className="text-xs text-subtle">{t("platform.ownerPassword.hint")}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="text-xs text-subtle">
          {t("platform.ownerPassword.new")}
          <input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className={input} />
        </label>
        <label className="text-xs text-subtle">
          {t("platform.ownerPassword.confirm")}
          <input type="password" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} className={input} />
        </label>
      </div>
      <button type="submit" disabled={save.isPending} className="flex h-9 w-fit items-center gap-2 rounded-lg border border-accent-line bg-accent-soft px-3 text-xs font-bold text-accent disabled:opacity-50">
        {save.isPending ? "..." : t("platform.ownerPassword.save")}
      </button>
      {error && <span className="text-xs text-danger">{error}</span>}
      {done && <span className="text-xs text-success">{t("platform.ownerPassword.saved", { count: done.revokedSessionCount })}</span>}
    </form>
  );
}
