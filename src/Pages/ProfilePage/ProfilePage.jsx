import { useState } from "react";
import { BadgeCheck, LogOut, ShieldAlert } from "lucide-react";
import AppLayout from "../../components/AppLayout";
import { EmptyState, ErrorState, LoadingState } from "../../shared/components/ui";
import { useI18n } from "../../i18n/I18nContext";
import { LANGUAGES } from "../../i18n/translations";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { useCurrentUserProfile } from "../../features/auth/hooks/useCurrentUserProfile";
import { useCompany } from "../../features/companies/context/CompanyContext";
import { useBranch } from "../../features/branches/context/BranchContext";
import { useMyBranches } from "../../features/branches/hooks/useBranches";
import { useCompanyPermissions, useMyCompanies } from "../../features/companies/hooks/useCompanies";
import { ManagerPinForm } from "../../features/users-access/components/ManagerPinForm";
import { displayFullName } from "../../shared/utils/displayNames";
import { ROUTES } from "../../utils/routes";

function Card({ title, hint, children, className = "" }) {
  return (
    <section className={`min-w-0 rounded-[18px] border border-line bg-surface p-5 ${className}`}>
      {title && <h2 className="text-[17px] font-extrabold text-ink">{title}</h2>}
      {hint && <p className="mt-0.5 text-[13px] text-subtle">{hint}</p>}
      <div className={title || hint ? "mt-3" : ""}>{children}</div>
    </section>
  );
}

// Label / value rows. `ltr` keeps Latin values (logins, emails, codes) in their own order.
function InfoRows({ rows }) {
  return (
    <dl className="divide-y divide-line">
      {rows
        .filter((row) => row.value)
        .map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-3 py-3">
            <dt className="shrink-0 text-[15px] font-semibold text-muted">{row.label}</dt>
            <dd className="min-w-0 truncate text-end text-[15px] font-bold text-ink">
              {row.ltr ? <bdi dir="ltr">{row.value}</bdi> : row.value}
            </dd>
          </div>
        ))}
    </dl>
  );
}

// The signed-in account: identity from GET /api/auth/me (read-only -- there is no profile-update
// endpoint), the company / branch being worked in, the member's own Manager PIN, the UI language
// and sign-out.
export default function ProfilePage({ onLogout }) {
  const { t, lang, setLang } = useI18n();
  const { logout } = useAuth();
  const profileQuery = useCurrentUserProfile();
  const { currentCompanyId } = useCompany();
  const { currentBranchId } = useBranch();
  const { data: myCompanies } = useMyCompanies();
  const { data: branches = [] } = useMyBranches(currentCompanyId);
  const permissionsQuery = useCompanyPermissions(currentCompanyId);
  const [pinNotice, setPinNotice] = useState("");

  const company = myCompanies?.find((entry) => entry.companyId === currentCompanyId);
  const branchName = branches.find((branch) => branch.branchId === currentBranchId)?.name;
  const role = permissionsQuery.data ? t(permissionsQuery.data.isOwner ? "profile.roleOwner" : "profile.roleMember") : null;
  const profile = profileQuery.data;
  const fullName = profile ? displayFullName(profile.displayName, lang) || profile.email : "";

  return (
    <AppLayout onLogout={onLogout} activePath={ROUTES.PROFILE}>
      {profileQuery.isLoading && <LoadingState label={t("profile.loading")} />}
      {profileQuery.isError && <ErrorState title={t("platform.error.title")} message={t("platform.error.message")} />}
      {!profileQuery.isLoading && !profileQuery.isError && !profile && (
        <EmptyState title={t("platform.error.title")} message={t("platform.error.message")} />
      )}

      {profile && (
        <div className="mx-auto max-w-[1100px] space-y-3.5">
          {/* Who */}
          <section className="flex flex-wrap items-center gap-4 rounded-[20px] border border-line bg-surface p-5 sm:p-6">
            <span className="grid h-[76px] w-[76px] shrink-0 place-items-center rounded-full bg-accent-soft text-[32px] font-extrabold text-accent">
              {fullName.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-[26px] font-extrabold leading-tight text-ink">{fullName}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                <bdi dir="ltr" className="truncate">{profile.email}</bdi>
                {profile.emailConfirmed ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-bold text-success">
                    <BadgeCheck size={13} />
                    {t("profile.emailVerified")}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2.5 py-0.5 text-xs font-bold text-warning">
                    <ShieldAlert size={13} />
                    {t("profile.emailNotVerified")}
                  </span>
                )}
              </div>
            </div>
            {(role || branchName) && (
              <div className="flex flex-wrap gap-2 sm:ms-auto">
                {role && <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-bold text-accent">{role}</span>}
                {branchName && (
                  <span className="rounded-full bg-inset px-3 py-1 text-xs font-bold text-muted">
                    <bdi>{branchName}</bdi>
                  </span>
                )}
              </div>
            )}
          </section>

          <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <div className="grid content-start gap-3.5">
              <Card title={t("profile.account")} hint={t("profile.editingUnavailable")}>
                <InfoRows
                  rows={[
                    { label: t("profile.name"), value: fullName },
                    { label: t("profile.accountName"), value: profile.displayName, ltr: true },
                    { label: t("profile.email"), value: profile.email, ltr: true },
                  ]}
                />
              </Card>

              {company && (
                <Card title={t("profile.currentCompany")} hint={t("profile.currentCompanyHint")}>
                  <InfoRows
                    rows={[
                      { label: t("profile.company"), value: company.tradeName || company.legalName },
                      { label: t("profile.sector"), value: company.businessSectorName },
                      { label: t("dash.branch"), value: branchName },
                      { label: t("profile.role"), value: role },
                      { label: t("profile.currency"), value: company.defaultCurrency, ltr: true },
                      { label: t("profile.timeZone"), value: company.timeZone, ltr: true },
                    ]}
                  />
                </Card>
              )}
            </div>

            <div className="grid content-start gap-3.5">
              {currentCompanyId && company?.membershipId && (
                <Card title={t("usersAccess.pin.myTitle")}>
                  {pinNotice && (
                    <div className="mb-3 rounded-xl bg-success-soft px-3 py-2 text-sm font-semibold text-success">{pinNotice}</div>
                  )}
                  <ManagerPinForm
                    key={`${currentCompanyId}-${company.membershipId}`}
                    companyId={currentCompanyId}
                    membershipId={company.membershipId}
                    onSuccess={() => setPinNotice(t("usersAccess.pin.myUpdatedNotice"))}
                  />
                </Card>
              )}

              <Card title={t("profile.language")} hint={t("profile.languageHint")}>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" role="group" aria-label={t("profile.language")}>
                  {LANGUAGES.map((language) => {
                    const selected = language.code === lang;
                    return (
                      <button
                        key={language.code}
                        type="button"
                        onClick={() => setLang(language.code)}
                        aria-pressed={selected}
                        lang={language.code}
                        // Inline colour: GlobalStyle's light-theme `button` rule would otherwise darken it.
                        style={selected ? { color: "var(--nobo-canvas)" } : undefined}
                        className={`min-h-11 rounded-[10px] border text-sm font-bold transition ${
                          selected ? "border-ink bg-ink" : "border-line bg-surface text-muted hover:bg-hover"
                        }`}
                      >
                        {language.native}
                      </button>
                    );
                  })}
                </div>
              </Card>

              <Card>
                <button
                  type="button"
                  onClick={() => (onLogout || logout)()}
                  style={{ color: "var(--color-danger)" }}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-danger-soft text-[15px] font-extrabold transition hover:brightness-95"
                >
                  <LogOut size={17} />
                  {t("header.logout")}
                </button>
              </Card>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
