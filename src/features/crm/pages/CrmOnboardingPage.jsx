import { Check } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { ROUTES } from "../../../utils/routes";
import { CrmBadge, CrmCell, CrmKpis, CrmNameCell, CrmPage, CrmRow, CrmTable } from "../components/CrmUi";
import { useCrmDurations } from "../utils/crmFormat";
import { SAMPLE_ONBOARDING, SAMPLE_ONBOARDING_LATE_AFTER_DAYS, SAMPLE_ONBOARDING_STEPS } from "../data/sampleCrm";

const DEVICES_STEP = SAMPLE_ONBOARDING_STEPS.indexOf("devices");
const doneCount = (customer) => customer.steps.filter(Boolean).length;
const isFinished = (customer) => doneCount(customer) === customer.steps.length;
const isLate = (customer) => !isFinished(customer) && customer.since >= SAMPLE_ONBOARDING_LATE_AFTER_DAYS;

export default function CrmOnboardingPage() {
  const { t } = useI18n();
  const { duration } = useCrmDurations();
  const inProgress = SAMPLE_ONBOARDING.filter((customer) => !isFinished(customer));

  return (
    <CrmPage activePath={ROUTES.CRM_ONBOARDING} title={t("nav.crmOnboarding")} sample>
      <CrmKpis
        items={[
          { label: t("crm.onboarding.active"), value: inProgress.length, hint: t("crm.onboarding.activeHint") },
          { label: t("crm.onboarding.late"), value: SAMPLE_ONBOARDING.filter(isLate).length, hint: t("crm.onboarding.lateHint", { days: SAMPLE_ONBOARDING_LATE_AFTER_DAYS }) },
          { label: t("crm.onboarding.waitingDevices"), value: inProgress.filter((customer) => !customer.steps[DEVICES_STEP]).length, hint: "" },
          { label: t("crm.onboarding.done"), value: SAMPLE_ONBOARDING.filter(isFinished).length, hint: t("crm.onboarding.doneHint") },
        ]}
      />
      <CrmTable
        columns={[
          t("crm.company"),
          ...SAMPLE_ONBOARDING_STEPS.map((step) => t(`crm.onboarding.step.${step}`)),
          t("crm.onboarding.progress"),
          t("crm.owner"),
          t("crm.onboarding.started"),
        ]}
      >
        {SAMPLE_ONBOARDING.map((customer) => (
          <CrmRow key={customer.id}>
            <CrmNameCell name={customer.shop} detail={customer.detail} />
            {customer.steps.map((done, index) => (
              <CrmCell key={SAMPLE_ONBOARDING_STEPS[index]}>
                {done ? (
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-success text-surface" title={t("crm.onboarding.stepDone")}>
                    <Check size={15} strokeWidth={3} />
                  </span>
                ) : (
                  <span className="block h-7 w-7 rounded-full border-2 border-dashed border-subtle" title={t("crm.onboarding.stepTodo")} />
                )}
              </CrmCell>
            ))}
            <CrmCell className="whitespace-nowrap text-xs text-muted">
              {t("crm.ofTotal", { done: doneCount(customer), total: customer.steps.length })}
            </CrmCell>
            <CrmCell>{customer.owner}</CrmCell>
            <CrmCell className="whitespace-nowrap">
              {isLate(customer) ? <CrmBadge tone="danger" label={duration(customer.since)} /> : duration(customer.since)}
            </CrmCell>
          </CrmRow>
        ))}
      </CrmTable>
      <p className="text-sm text-muted">{t("crm.onboarding.note")}</p>
    </CrmPage>
  );
}
