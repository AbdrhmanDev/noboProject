import { useState } from "react";
import { AlertTriangle, CheckCircle2, Circle, Loader2, RefreshCw, XCircle } from "lucide-react";
import { StatusBadge } from "../../../shared/components/ui";
import { formatDateTime } from "../../../shared/utils/formatters";
import { useI18n } from "../../../i18n/I18nContext";
import {
  useCreateBranchUnit,
  useIssueOnboardingProductionCsid,
  useRenewProductionCsid,
  useRestartOnboarding,
  useRunOnboardingChecks,
  useSetBranchCompliance,
  useSubmitOnboardingOtp,
} from "../hooks/useCompanyCompliance";

// Phase 2c -- the ZATCA onboarding page: one row per active branch, and a step-by-step panel for the selected branch
// (OTP -> Compliance CSID -> compliance checks -> Production CSID), plus renewal. Every step is one explicit click; nothing is retried by itself.
// The OTP is kept only in this component's state until it is sent, then cleared.

const SUBTYPES = { 1: "Standard", 2: "Simplified", Standard: "Standard", Simplified: "Simplified" };
const ROLES = { 1: "Invoice", 2: "CreditNote", 3: "DebitNote", Invoice: "Invoice", CreditNote: "CreditNote", DebitNote: "DebitNote" };
const PCSID_DISPOSITIONS = { 1: "Issued", 2: "RemoteFailure", 3: "UnknownRemoteOutcome", 4: "AlreadyGenerated" };

const ALERT_TONE = { None: "success", Due30: "warning", Due7: "warning", Due1: "danger", Expired: "danger" };
const SETTING_TONE = { Enabled: "success", Disabled: "warning", NotConfigured: "neutral" };

// Phase 2c: the branch's OWN compliance setting with its action. Enabling checks the branch is ready; disabling asks for confirmation (and an
// optional reason) and is refused while the branch still has documents on their way to ZATCA.
function BranchSettingCell({ companyId, row }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const setBranch = useSetBranchCompliance(companyId);
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const setting = row.branchSetting || "NotConfigured";
  const enabled = setting === "Enabled";

  const run = async (enable) => {
    setError("");
    try {
      await setBranch.mutateAsync({ branchId: row.branchId, enable, reason: reason.trim() || undefined });
      setConfirming(false);
      setReason("");
    } catch (failure) {
      setError(errorText(failure));
    }
  };

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <StatusBadge tone={SETTING_TONE[setting] || "neutral"}>{t(`compliance.onboarding.branchSetting.${setting}`)}</StatusBadge>
        {!confirming && (
          <button type="button" disabled={setBranch.isPending} onClick={() => (enabled ? setConfirming(true) : run(true))}
            className="rounded-lg border border-line px-2 py-0.5 font-bold text-ink hover:border-accent-line disabled:opacity-40">
            {setBranch.isPending ? <Loader2 size={12} className="animate-spin" /> : enabled ? t("compliance.onboarding.branchSetting.disable") : t("compliance.onboarding.branchSetting.enable")}
          </button>
        )}
      </div>
      {confirming && (
        <div className="space-y-1 rounded-lg border border-warning bg-warning-soft p-2">
          <div className="text-[11px] text-warning">{t("compliance.onboarding.branchSetting.confirmDisable", { branch: row.branchName })}</div>
          <input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500}
            placeholder={t("compliance.onboarding.branchSetting.reason")}
            className="h-7 w-full rounded border border-line bg-canvas px-2 text-[11px] text-ink" />
          <div className="flex gap-1.5">
            <button type="button" disabled={setBranch.isPending} onClick={() => run(false)}
              className="rounded bg-danger px-2 py-0.5 text-[11px] font-bold text-white disabled:opacity-40">{t("compliance.onboarding.branchSetting.disable")}</button>
            <button type="button" onClick={() => { setConfirming(false); setReason(""); setError(""); }}
              className="rounded border border-line px-2 py-0.5 text-[11px] font-bold text-ink">{t("compliance.onboarding.branchSetting.cancel")}</button>
          </div>
        </div>
      )}
      {error && <div className="max-w-[16rem] text-[11px] text-danger">{error}</div>}
    </div>
  );
}

const CHECK_TONE = { Accepted: "success", Rejected: "danger", Unresolved: "warning", Sending: "info", NotStarted: "neutral" };

function useErrorText() {
  const { t } = useI18n();
  return (error) => {
    const code = error?.code;
    if (code) {
      const key = `compliance.onboarding.error.${code}`;
      const text = t(key);
      if (text && text !== key) return text;
    }
    return error?.message || t("compliance.onboarding.error.generic");
  };
}

// Arabic-Indic and Persian digits typed on an Arabic keyboard become their ASCII digit (a character mapping, not a number conversion).
function toAsciiDigits(text) {
  return text
    .replace(/[٠-٩]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0x0660 + 48))
    .replace(/[۰-۹]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0x06f0 + 48));
}

// The OTP stays TEXT end to end: exactly six digits, leading zeros allowed (e.g. 012345). Never converted to a number.
function parseOtp(text) {
  const value = toAsciiDigits(text).trim();
  if (!/^[0-9]{6}$/.test(value)) return { error: "compliance.onboarding.otp.invalid" };
  return { otp: value };
}

function OtpForm({ busy, onSubmit, submitLabel }) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  const submit = async () => {
    const parsed = parseOtp(text);
    if (parsed.error) {
      setError(t(parsed.error));
      return;
    }
    setError("");
    setText("");   // the code is never kept after it is sent
    await onSubmit(parsed.otp);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={text}
          onChange={(event) => setText(toAsciiDigits(event.target.value).replace(/[^0-9]/g, "").slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="000000"
          dir="ltr"
          className="w-32 rounded-lg border border-line bg-canvas px-3 py-2 text-center font-mono text-lg tracking-widest text-ink outline-none"
          disabled={busy}
        />
        <button
          type="button"
          onClick={submit}
          disabled={busy || text.length !== 6}
          className="rounded-lg bg-accent px-3 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          {submitLabel}
        </button>
      </div>
      {error && <div className="text-xs text-danger">{error}</div>}
    </div>
  );
}

function ChecksList({ checks }) {
  const { t } = useI18n();
  if (!checks?.checks?.length) return null;
  return (
    <div className="overflow-hidden rounded-lg border border-line">
      {checks.checks.map((check) => {
        const subtype = SUBTYPES[check.legalSubtype];
        const role = ROLES[check.role];
        return (
          <div key={`${subtype}-${role}`} className="border-b border-line px-3 py-2 last:border-b-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-ink">
                {t(`compliance.onboarding.subtype.${subtype}`)} · {t(`compliance.onboarding.role.${role}`)}
              </span>
              <span className="flex items-center gap-2">
                {check.invoiceNumber && <span className="font-mono text-subtle" dir="ltr">{check.invoiceNumber}</span>}
                <StatusBadge tone={CHECK_TONE[check.status] || "neutral"}>{t(`compliance.onboarding.checkStatus.${check.status}`)}</StatusBadge>
              </span>
            </div>
            {check.messages?.length > 0 && (
              <ul className="mt-1 space-y-0.5 text-[11px]" dir="ltr">
                {check.messages.map((message, index) => (
                  <li key={index} className={message.type === "ERROR" ? "text-danger" : "text-warning"}>
                    {message.code ? `${message.code}: ` : ""}{message.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

function StepLine({ state, label }) {
  const icon = state === "done"
    ? <CheckCircle2 size={16} className="text-success" />
    : state === "current" ? <Circle size={16} className="text-accent" /> : <Circle size={16} className="text-subtle" />;
  return (
    <div className={`flex items-center gap-2 text-sm ${state === "current" ? "font-black text-ink" : state === "done" ? "text-success" : "text-subtle"}`}>
      {icon} {label}
    </div>
  );
}

function BranchWizard({ companyId, overview, row, onClose }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const createUnit = useCreateBranchUnit(companyId);
  const submitOtp = useSubmitOnboardingOtp(companyId);
  const restart = useRestartOnboarding(companyId);
  const runChecks = useRunOnboardingChecks(companyId);
  const issueProduction = useIssueOnboardingProductionCsid(companyId);
  const renew = useRenewProductionCsid(companyId);
  const [notice, setNotice] = useState(null); // { tone, text }

  const busy = [createUnit, submitOtp, restart, runChecks, issueProduction, renew].some((m) => m.isPending);
  const sendingToZatca = submitOtp.isPending || runChecks.isPending || issueProduction.isPending || renew.isPending;
  const unitId = row.unit?.id;

  const run = async (action, onDone) => {
    setNotice(null);
    try {
      const result = await action();
      onDone?.(result);
    } catch (error) {
      setNotice({ tone: "danger", text: errorText(error) });
    }
  };

  const step = row.nextStep;
  const hasCompliance = Boolean(row.complianceCsid && !row.complianceCsid.isExpired);
  const lines = [
    // A branch still on a unit this host cannot onboard (the default Sandbox unit) needs its own unit: "CreateUnit" even though a unit exists.
    { key: "unit", state: step === "CreateUnit" ? "current" : row.unit ? "done" : "todo" },
    { key: "otp", state: hasCompliance && row.onboardingState === "Onboarded" ? "done" : ["EnterOtp", "Restart"].includes(step) ? "current" : "todo" },
    { key: "checks", state: row.checks?.allAccepted ? "done" : step === "RunChecks" ? "current" : "todo" },
    { key: "production", state: row.productionCsid && !row.productionCsid.isExpired ? "done" : step === "IssueProductionCsid" ? "current" : "todo" },
  ];

  return (
    <div className="space-y-4 rounded-xl border border-accent-line bg-surface p-4">
      <div className="flex items-center justify-between">
        <div className="text-sm font-black text-ink">
          {t("compliance.onboarding.wizardTitle")} — {row.branchName} <span className="font-mono text-subtle">({row.branchCode})</span>
        </div>
        <button type="button" onClick={onClose} disabled={busy} className="text-xs font-bold text-subtle underline disabled:opacity-40">
          {t("compliance.onboarding.close")}
        </button>
      </div>

      <div className="grid gap-1 sm:grid-cols-4">
        {lines.map((line) => <StepLine key={line.key} state={line.state} label={t(`compliance.onboarding.step.${line.key}`)} />)}
      </div>

      {sendingToZatca && (
        <div className="flex items-center gap-2 rounded-lg border border-accent-line bg-accent-soft p-3 text-sm font-bold text-accent">
          <Loader2 size={16} className="animate-spin" /> {t("compliance.onboarding.sending")}
        </div>
      )}

      {step === "CreateUnit" && overview.availableEnvironment && (
        <div className="space-y-2">
          <p className="text-xs leading-5 text-subtle">{t("compliance.onboarding.createUnitHelp", { environment: overview.availableEnvironment })}</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => createUnit.mutateAsync({ branchId: row.branchId, name: `EGS-${row.branchCode}`, environment: overview.availableEnvironment === "Core" ? "Production" : overview.availableEnvironment }))}
            className="rounded-lg bg-accent px-3 py-2 text-xs font-bold text-white disabled:opacity-40"
          >
            {t("compliance.onboarding.createUnit")}
          </button>
        </div>
      )}

      {step === "EnterOtp" && unitId && (
        <div className="space-y-2">
          <p className="text-xs leading-5 text-subtle">{t(`compliance.onboarding.otpHelp.${row.unit.environment === "Simulation" ? "Simulation" : "Core"}`)}</p>
          {row.failureCode && <p className="text-xs text-danger" dir="ltr">{t("compliance.onboarding.lastFailure")}: {row.failureCode}</p>}
          <OtpForm
            busy={busy}
            submitLabel={t("compliance.onboarding.submitOtp")}
            onSubmit={(otp) => run(() => submitOtp.mutateAsync({ unitId, otp }), (result) => setNotice(
              result.disposition === "Issued"
                ? { tone: "success", text: t("compliance.onboarding.result.complianceCsidIssued") }
                : { tone: "danger", text: t(`compliance.onboarding.result.otp.${result.disposition}`, { code: result.failureCode || "" }) }))}
          />
        </div>
      )}

      {step === "Restart" && unitId && (
        <div className="space-y-2">
          <p className="text-xs leading-5 text-warning">{t("compliance.onboarding.restartHelp")}</p>
          <button type="button" disabled={busy} onClick={() => run(() => restart.mutateAsync({ unitId }))}
            className="rounded-lg border border-warning px-3 py-2 text-xs font-bold text-warning disabled:opacity-40">
            {t("compliance.onboarding.restart")}
          </button>
        </div>
      )}

      {(step === "RunChecks" || (row.checks?.checks?.length > 0 && step !== "Ready")) && unitId && (
        <div className="space-y-2">
          <p className="text-xs leading-5 text-subtle">{t("compliance.onboarding.checksHelp", { count: row.checks?.checks?.length || 6 })}</p>
          <ChecksList checks={row.checks} />
          {step === "RunChecks" && (
            <button type="button" disabled={busy}
              onClick={() => run(() => runChecks.mutateAsync({ unitId }), (summary) => setNotice(summary.allAccepted
                ? { tone: "success", text: t("compliance.onboarding.result.checksPassed") }
                : { tone: "warning", text: t("compliance.onboarding.result.checksStopped") }))}
              className="rounded-lg bg-accent px-3 py-2 text-xs font-bold text-white disabled:opacity-40">
              {t("compliance.onboarding.runChecks")}
            </button>
          )}
        </div>
      )}

      {step === "IssueProductionCsid" && unitId && (
        <div className="space-y-2">
          <p className="text-xs leading-5 text-subtle">{t("compliance.onboarding.productionHelp")}</p>
          <button type="button" disabled={busy}
            onClick={() => run(() => issueProduction.mutateAsync({ unitId }), (result) => {
              const disposition = PCSID_DISPOSITIONS[result.disposition] || result.disposition;
              setNotice(disposition === "Issued"
                ? { tone: "success", text: t("compliance.onboarding.result.productionIssued") }
                : { tone: "danger", text: t(`compliance.onboarding.result.production.${disposition}`, { code: result.failureCode || "" }) });
            })}
            className="rounded-lg bg-accent px-3 py-2 text-xs font-bold text-white disabled:opacity-40">
            {t("compliance.onboarding.issueProduction")}
          </button>
        </div>
      )}

      {step === "ResolveAttempt" && (
        <div className="rounded-lg border border-warning bg-warning-soft p-3 text-xs leading-5 text-warning">
          {t("compliance.onboarding.resolveAttemptHelp", { status: row.openIssuance?.status || "", code: row.openIssuance?.outcomeCode || "" })}
        </div>
      )}

      {step === "Ready" && row.productionCsid && unitId && (
        <div className="space-y-2">
          <div className="text-xs text-ink">
            {t("compliance.onboarding.productionValidUntil")}: <span className="font-bold">{row.productionCsid.expiresAtUtc ? formatDateTime(row.productionCsid.expiresAtUtc) : "—"}</span>
          </div>
          {row.replacedProductionCsid && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-subtle">
              <StatusBadge tone="neutral">{t(`compliance.onboarding.credentialStatus.${row.replacedProductionCsid.status}`)}</StatusBadge>
              {t("compliance.onboarding.replacedHelp", { date: row.replacedProductionCsid.expiresAtUtc ? formatDateTime(row.replacedProductionCsid.expiresAtUtc) : "—" })}
            </div>
          )}
          {row.unit.environment === "Simulation" ? (
            <>
              <p className="text-xs leading-5 text-subtle">{t("compliance.onboarding.renewHelp")}</p>
              <OtpForm
                busy={busy}
                submitLabel={t("compliance.onboarding.renew")}
                onSubmit={(otp) => run(() => renew.mutateAsync({ unitId, otp }), (result) => setNotice(result.disposition === "Renewed"
                  ? { tone: "success", text: t("compliance.onboarding.result.renewed") }
                  : { tone: "warning", text: t("compliance.onboarding.result.renewUnknown") }))}
              />
            </>
          ) : (
            <p className="text-xs text-subtle">{t("compliance.onboarding.renewNotAvailable")}</p>
          )}
        </div>
      )}

      {notice && (
        <div className={`rounded-lg border p-2 text-xs ${notice.tone === "success" ? "border-success bg-success-soft text-success" : notice.tone === "warning" ? "border-warning bg-warning-soft text-warning" : "border-danger bg-danger-soft text-danger"}`}>
          {notice.text}
        </div>
      )}
    </div>
  );
}

export function ZatcaOnboardingPanel({ companyId, overviewQuery }) {
  const { t } = useI18n();
  const [selectedBranchId, setSelectedBranchId] = useState(null);
  const overview = overviewQuery.data;
  const errorText = useErrorText();

  if (overviewQuery.isLoading) return <div className="rounded-xl border border-line bg-surface p-4 text-sm text-subtle">{t("compliance.onboarding.loading")}</div>;
  if (overviewQuery.isError) return <div className="rounded-xl border border-danger bg-danger-soft p-3 text-xs text-danger">{errorText(overviewQuery.error)}</div>;
  if (!overview) return null;

  const selected = overview.branches.find((b) => b.branchId === selectedBranchId);
  const alerts = overview.branches.filter((b) => b.productionCsid && b.productionCsid.alert !== "None");

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-sm font-black text-ink">{t("compliance.onboarding.title")}</div>
          <div className="text-xs text-subtle">
            {overview.availableEnvironment
              ? t(`compliance.onboarding.environment.${overview.availableEnvironment}`, { map: overview.functionalityMap || "" })
              : t(overview.coreUnlocked ? "compliance.onboarding.environment.coreNotYet" : "compliance.onboarding.environment.none")}
          </div>
        </div>
        <button type="button" onClick={() => overviewQuery.refetch()} disabled={overviewQuery.isFetching}
          className="flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-bold text-ink disabled:opacity-40">
          <RefreshCw size={13} className={overviewQuery.isFetching ? "animate-spin" : ""} /> {t("compliance.onboarding.refresh")}
        </button>
      </div>

      {alerts.map((row) => (
        <div key={row.branchId} className={`flex items-center gap-2 rounded-lg border p-2 text-xs font-bold ${row.productionCsid.alert === "Due30" || row.productionCsid.alert === "Due7" ? "border-warning bg-warning-soft text-warning" : "border-danger bg-danger-soft text-danger"}`}>
          <AlertTriangle size={14} />
          {t(`compliance.onboarding.alert.${row.productionCsid.alert}`, { branch: row.branchName, days: row.productionCsid.daysLeft ?? 0 })}
        </div>
      ))}

      <div className="overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full text-right text-xs">
          <thead className="bg-raised text-subtle">
            <tr>
              <th className="px-3 py-2">{t("compliance.onboarding.col.branch")}</th>
              <th className="px-3 py-2">{t("compliance.onboarding.col.unit")}</th>
              <th className="px-3 py-2">{t("compliance.onboarding.col.complianceCsid")}</th>
              <th className="px-3 py-2">{t("compliance.onboarding.col.productionCsid")}</th>
              <th className="px-3 py-2">{t("compliance.onboarding.col.expiry")}</th>
              <th className="px-3 py-2">{t("compliance.onboarding.col.status")}</th>
              <th className="px-3 py-2">{t("compliance.onboarding.col.branchSetting")}</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {overview.branches.map((row) => (
              <tr key={row.branchId} className={`border-t border-line ${row.branchId === selectedBranchId ? "bg-accent-soft" : ""}`}>
                <td className="px-3 py-2 font-bold text-ink">{row.branchName} <span className="font-mono text-subtle">({row.branchCode})</span></td>
                <td className="px-3 py-2">
                  {row.unit ? (
                    <span className="flex flex-wrap items-center gap-1">
                      <span className="font-mono" dir="ltr">{row.unit.name}</span>
                      <StatusBadge tone={row.unit.environment === "Simulation" ? "info" : row.unit.environment === "Core" ? "success" : "neutral"}>{row.unit.environment}</StatusBadge>
                    </span>
                  ) : "—"}
                </td>
                <td className="px-3 py-2">{row.complianceCsid ? (row.complianceCsid.isExpired ? <XCircle size={15} className="text-danger" /> : <CheckCircle2 size={15} className="text-success" />) : "—"}</td>
                <td className="px-3 py-2">{row.productionCsid ? (row.productionCsid.isExpired ? <XCircle size={15} className="text-danger" /> : <CheckCircle2 size={15} className="text-success" />) : "—"}</td>
                <td className="px-3 py-2">
                  {row.productionCsid?.expiresAtUtc ? (
                    <span className="flex flex-wrap items-center gap-1">
                      {formatDateTime(row.productionCsid.expiresAtUtc)}
                      {row.productionCsid.alert !== "None" && <StatusBadge tone={ALERT_TONE[row.productionCsid.alert]}>{t(`compliance.onboarding.alertShort.${row.productionCsid.alert}`)}</StatusBadge>}
                      {row.replacedProductionCsid && <StatusBadge tone="neutral">{t("compliance.onboarding.credentialStatus.Replaced")}</StatusBadge>}
                    </span>
                  ) : "—"}
                </td>
                <td className="px-3 py-2">
                  <StatusBadge tone={row.isReady ? "success" : row.nextStep === "ResolveAttempt" ? "warning" : "neutral"}>
                    {row.isReady ? t("compliance.onboarding.ready") : t(`compliance.onboarding.next.${row.nextStep}`)}
                  </StatusBadge>
                </td>
                <td className="px-3 py-2"><BranchSettingCell companyId={companyId} row={row} /></td>
                <td className="px-3 py-2 text-left">
                  {row.nextStep !== "NotAvailable" && (
                    <button type="button" onClick={() => setSelectedBranchId(row.branchId === selectedBranchId ? null : row.branchId)}
                      className="rounded-lg border border-line px-2.5 py-1 font-bold text-ink hover:border-accent-line">
                      {row.nextStep === "Ready" ? t("compliance.onboarding.manage") : row.nextStep === "CreateUnit" ? t("compliance.onboarding.start") : t("compliance.onboarding.continue")}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && <BranchWizard companyId={companyId} overview={overview} row={selected} onClose={() => setSelectedBranchId(null)} />}
    </section>
  );
}

// What the company-level switch to KSA Phase 2 still needs, branch by branch (shown while it cannot be enabled).
export function SwitchChecklist({ overview }) {
  const { t } = useI18n();
  if (!overview || overview.integrationEnabled) return null;
  const notReady = overview.branches.filter((b) => !b.isReady);
  return (
    <div className="space-y-1 rounded-xl border border-line bg-raised p-3 text-xs">
      <div className="font-bold text-ink">{t("compliance.onboarding.checklist.title")}</div>
      <div className={overview.billingRegime === "KsaPhase1" ? "text-success" : "text-danger"}>
        {overview.billingRegime === "KsaPhase1" ? "✓" : "✗"} {t("compliance.onboarding.checklist.regime")}
      </div>
      <div className={notReady.length === 0 && overview.branches.length > 0 ? "text-success" : "text-danger"}>
        {notReady.length === 0 && overview.branches.length > 0 ? "✓" : "✗"} {t("compliance.onboarding.checklist.branches")}
      </div>
      {notReady.map((b) => (
        <div key={b.branchId} className="pr-4 text-subtle">• {b.branchName} ({b.branchCode}): {t(`compliance.onboarding.next.${b.nextStep}`)}</div>
      ))}
      {!overview.ownerMayEnable && <div className="text-subtle">{t("compliance.onboarding.checklist.staffOnly")}</div>}
    </div>
  );
}
