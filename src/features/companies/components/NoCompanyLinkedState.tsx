import { Building2, FileClock, LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useI18n } from "../../../i18n/I18nContext";
import { ROUTES } from "../../../utils/routes";
import { useAuth } from "../../auth/hooks/useAuth";
import {
  PENDING_REGISTRATION_STATUSES,
  useMyLatestRegistration,
  useRegistrationAvailability,
} from "../../my-registration/hooks/useMyRegistration";

// Customers do not create their own company: NOBO support creates it and invites the owner. A signed-in user with no company therefore
// sees ONE clear message ("not linked to a company yet, contact NOBO support") -- never "Create your first company" (which the backend
// refuses) -- unless they really have a registration in progress, or public self-registration is switched on for this environment.
export function NoCompanyLinkedState() {
  const { t } = useI18n();
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const latest = useMyLatestRegistration();
  const availability = useRegistrationAvailability();
  const pending = latest.data && PENDING_REGISTRATION_STATUSES.has(latest.data.status);

  return (
    <div className="panel w-full max-w-md rounded-2xl p-6 text-center">
      <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-accent/15 text-accent">
        {pending ? <FileClock size={26} /> : <Building2 size={26} />}
      </div>
      <h1 className="text-lg font-black text-white">
        {pending ? t("noCompany.pendingTitle") : t("noCompany.title")}
      </h1>
      <p className="mt-2 text-sm leading-6 text-gray-300">
        {pending ? t("noCompany.pendingMessage") : t("noCompany.message")}
      </p>
      {user?.email && <p className="mt-2 text-xs text-gray-500" dir="ltr">{user.email}</p>}

      <div className="mt-5 flex flex-col gap-2">
        {(pending || availability.data?.publicRegistrationEnabled) && (
          <button
            type="button"
            onClick={() => navigate(ROUTES.REGISTRATION_NEW)}
            className="h-11 rounded-xl bg-accent text-sm font-black text-white"
          >
            {pending ? t("noCompany.continueRegistration") : t("noCompany.register")}
          </button>
        )}
        <button
          type="button"
          onClick={() => void logout()}
          className="flex h-11 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] text-sm font-bold text-white"
        >
          <LogOut size={16} /> {t("noCompany.logout")}
        </button>
      </div>
    </div>
  );
}

// A company with no branch yet: NOBO support adds the first branch when it creates the company.
export function NoBranchYetState() {
  const { t } = useI18n();
  const { logout } = useAuth();
  return (
    <div className="panel w-full max-w-md rounded-2xl p-6 text-center">
      <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-accent/15 text-accent">
        <Building2 size={26} />
      </div>
      <h1 className="text-lg font-black text-white">{t("noBranch.title")}</h1>
      <p className="mt-2 text-sm leading-6 text-gray-300">{t("noBranch.message")}</p>
      <button
        type="button"
        onClick={() => void logout()}
        className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] text-sm font-bold text-white"
      >
        <LogOut size={16} /> {t("noCompany.logout")}
      </button>
    </div>
  );
}
