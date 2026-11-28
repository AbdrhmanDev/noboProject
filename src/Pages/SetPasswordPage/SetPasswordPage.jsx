import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { KeyRound, CheckCircle2 } from "lucide-react";
import { useI18n } from "../../i18n/I18nContext";
import { ROUTES } from "../../utils/routes";
import { acceptOwnerInvitation, previewOwnerInvitation } from "../../features/auth/api/ownerInvitationApi";

// "Set your password" -- the link NOBO support's company creation emails to the owner. Valid 7 days, works once, confirms the email.
export default function SetPasswordPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { token = "" } = useParams();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(null);

  const preview = useQuery({ queryKey: ["owner-invitation", token], queryFn: () => previewOwnerInvitation(token), retry: false, enabled: Boolean(token) });

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (password.length < 8) return setError(t("setPassword.tooShort"));
    if (password !== confirm) return setError(t("setPassword.mismatch"));
    setSaving(true);
    try {
      setDone(await acceptOwnerInvitation(token, password));
    } catch (failure) {
      setError(failure?.message || t("setPassword.failed"));
    } finally {
      setSaving(false);
    }
  };

  const status = preview.data?.status;
  const unusable = preview.isError || (status && status !== "Pending");

  return (
    <div className="bg-space grid min-h-screen place-items-center p-4 text-white">
      <div className="bg-stars absolute inset-0 pointer-events-none" />
      <div className="panel relative z-10 w-full max-w-md rounded-2xl p-6">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-accent/15 text-accent">
          {done ? <CheckCircle2 size={26} /> : <KeyRound size={26} />}
        </div>
        {done ? (
          <div className="text-center">
            <h1 className="text-lg font-black">{t("setPassword.doneTitle")}</h1>
            <p className="mt-2 text-sm text-gray-300">{t("setPassword.doneMessage")}</p>
            <p className="mt-1 text-xs text-gray-500" dir="ltr">{done.ownerEmail}</p>
            <button type="button" onClick={() => navigate(ROUTES.LOGIN)} className="mt-5 h-11 w-full rounded-xl bg-accent text-sm font-black text-white">
              {t("setPassword.signIn")}
            </button>
          </div>
        ) : preview.isLoading ? (
          <p className="text-center text-sm text-gray-300">{t("setPassword.checking")}</p>
        ) : unusable ? (
          <div className="text-center">
            <h1 className="text-lg font-black">
              {status === "Accepted" ? t("setPassword.usedTitle") : status === "Expired" ? t("setPassword.expiredTitle") : t("setPassword.invalidTitle")}
            </h1>
            <p className="mt-2 text-sm text-gray-300">
              {status === "Accepted" ? t("setPassword.usedMessage") : t("setPassword.askSupport")}
            </p>
            {status === "Accepted" && (
              <button type="button" onClick={() => navigate(ROUTES.LOGIN)} className="mt-5 h-11 w-full rounded-xl bg-accent text-sm font-black text-white">
                {t("setPassword.signIn")}
              </button>
            )}
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div className="text-center">
              <h1 className="text-lg font-black">{t("setPassword.title")}</h1>
              <p className="mt-1 text-sm text-gray-300">{preview.data?.companyName}</p>
              <p className="text-xs text-gray-500" dir="ltr">{preview.data?.ownerEmail}</p>
            </div>
            <label className="block text-xs font-bold text-gray-300">
              {t("setPassword.password")}
              <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-white outline-none" />
            </label>
            <label className="block text-xs font-bold text-gray-300">
              {t("setPassword.confirm")}
              <input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-white outline-none" />
            </label>
            {error && <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-2 text-xs text-red-300">{error}</div>}
            <button type="submit" disabled={saving} className="h-11 w-full rounded-xl bg-accent text-sm font-black text-white disabled:opacity-50">
              {saving ? t("setPassword.saving") : t("setPassword.submit")}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
