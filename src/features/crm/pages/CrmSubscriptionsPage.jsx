import { useState } from "react";
import { useI18n } from "../../../i18n/I18nContext";
import { ROUTES } from "../../../utils/routes";
import { CrmBadge, CrmCell, CrmChips, CrmKpis, CrmNameCell, CrmPage, CrmRow, CrmTable } from "../components/CrmUi";
import { HEALTH_TONES, formatCrmNumber, useCrmDurations } from "../utils/crmFormat";
import { SAMPLE_SUBSCRIPTIONS } from "../data/sampleCrm";

const RENEWAL_WINDOW_DAYS = 30;
const PAYMENT_TONES = { paid: "success", due: "alert", overdue: "danger" };

const isRunning = (subscription) => subscription.usage !== "suspended";
const renewsSoon = (subscription) => subscription.renew >= 0 && subscription.renew <= RENEWAL_WINDOW_DAYS;
const isAtRisk = (subscription) => renewsSoon(subscription) && ["risk", "declining"].includes(subscription.usage);
const sumMonthly = (list) => list.reduce((total, subscription) => total + subscription.monthly, 0);

const FILTERS = {
  soon: renewsSoon,
  atRisk: isAtRisk,
  unpaid: (subscription) => subscription.payment !== "paid",
  annual: (subscription) => subscription.cycle === "annual",
  monthly: (subscription) => subscription.cycle === "monthly",
};

export default function CrmSubscriptionsPage() {
  const { t } = useI18n();
  const { duration } = useCrmDurations();
  const [filter, setFilter] = useState("all");

  const running = SAMPLE_SUBSCRIPTIONS.filter(isRunning);
  const soon = running.filter(renewsSoon);
  const atRisk = running.filter(isAtRisk);
  const visible = filter === "all" ? SAMPLE_SUBSCRIPTIONS : SAMPLE_SUBSCRIPTIONS.filter(FILTERS[filter]);

  const renewal = (subscription) => {
    if (subscription.renew < 0) return <CrmBadge tone="danger" label={t("crm.subscriptions.expired", { duration: duration(-subscription.renew) })} />;
    const label = t("crm.in", { duration: duration(subscription.renew) });
    return isAtRisk(subscription) ? <CrmBadge tone="alert" label={label} /> : label;
  };

  return (
    <CrmPage activePath={ROUTES.CRM_SUBSCRIPTIONS} title={t("nav.crmSubscriptions")} sample>
      <CrmKpis
        items={[
          { label: t("crm.subscriptions.revenue"), value: formatCrmNumber(sumMonthly(running)), hint: t("crm.perMonth") },
          { label: t("crm.subscriptions.renewals", { days: RENEWAL_WINDOW_DAYS }), value: soon.length, hint: `${formatCrmNumber(sumMonthly(soon))} ${t("crm.perMonth")}` },
          { label: t("crm.subscriptions.atRisk"), value: atRisk.length, hint: `${formatCrmNumber(sumMonthly(atRisk))} ${t("crm.perMonth")}` },
          { label: t("crm.subscriptions.unpaid"), value: SAMPLE_SUBSCRIPTIONS.filter(FILTERS.unpaid).length, hint: t("crm.subscriptions.unpaidHint") },
        ]}
      />
      <CrmChips
        value={filter}
        onChange={setFilter}
        options={[{ value: "all", label: t("crm.all") }, ...Object.keys(FILTERS).map((key) => ({ value: key, label: t(`crm.subscriptions.filter.${key}`) }))]}
      />
      <CrmTable
        columns={[
          t("crm.company"),
          t("crm.subscriptions.col.plan"),
          t("crm.subscriptions.col.branches"),
          t("crm.subscriptions.col.amount"),
          t("crm.subscriptions.col.renewal"),
          t("crm.subscriptions.col.payment"),
          t("crm.subscriptions.col.usage"),
        ]}
      >
        {visible.map((subscription) => (
          <CrmRow key={subscription.id}>
            <CrmNameCell name={subscription.name} detail={subscription.sector} />
            <CrmNameCell name={t(`crm.subscriptions.plan.${subscription.plan}`)} detail={t(`crm.subscriptions.filter.${subscription.cycle}`)} />
            <CrmCell className="tabular-nums">{subscription.branches}</CrmCell>
            <CrmCell className="tabular-nums">{formatCrmNumber(subscription.monthly)}</CrmCell>
            <CrmCell className="whitespace-nowrap">{renewal(subscription)}</CrmCell>
            <CrmCell><CrmBadge tone={PAYMENT_TONES[subscription.payment]} label={t(`crm.subscriptions.payment.${subscription.payment}`)} /></CrmCell>
            <CrmCell><CrmBadge tone={HEALTH_TONES[subscription.usage]} label={t(`crm.health.state.${subscription.usage}`)} /></CrmCell>
          </CrmRow>
        ))}
      </CrmTable>
    </CrmPage>
  );
}
