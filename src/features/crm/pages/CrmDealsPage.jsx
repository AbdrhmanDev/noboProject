import { useI18n } from "../../../i18n/I18nContext";
import { ROUTES } from "../../../utils/routes";
import { CrmBadge, CrmKpis, CrmPage } from "../components/CrmUi";
import { formatCrmNumber, useCrmDurations } from "../utils/crmFormat";
import { SAMPLE_DEALS, SAMPLE_DEAL_STAGES, SAMPLE_OPEN_DEAL_STAGES } from "../data/sampleCrm";

const sumValue = (deals) => deals.reduce((total, deal) => total + deal.value, 0);

export default function CrmDealsPage() {
  const { t } = useI18n();
  const { duration } = useCrmDurations();
  const open = SAMPLE_OPEN_DEAL_STAGES.flatMap((stage) => SAMPLE_DEALS[stage]);
  const won = SAMPLE_DEALS.won.length;
  const lost = SAMPLE_DEALS.lost.length;

  return (
    <CrmPage activePath={ROUTES.CRM_DEALS} title={t("nav.crmDeals")} sample>
      <CrmKpis
        items={[
          { label: t("crm.deals.open"), value: open.length, hint: t("crm.deals.openHint") },
          { label: t("crm.deals.value"), value: formatCrmNumber(sumValue(open)), hint: t("crm.perMonth") },
          { label: t("crm.deals.late"), value: open.filter((deal) => deal.late > 0).length, hint: t("crm.lateHint") },
          { label: t("crm.deals.winRate"), value: `${Math.round((won / (won + lost)) * 100)}%`, hint: t("crm.deals.winRateHint", { won, lost }) },
        ]}
      />
      <div className="grid auto-cols-[minmax(10rem,1fr)] grid-flow-col items-start gap-2.5 overflow-x-auto pb-2">
        {SAMPLE_DEAL_STAGES.map((stage) => (
          <section key={stage} className="flex flex-col gap-2 rounded-2xl bg-inset p-2">
            <h3 className="grid gap-0.5 p-1.5 text-sm font-extrabold text-ink">
              <span>{t(`crm.deals.stage.${stage}`)} ({SAMPLE_DEALS[stage].length})</span>
              <small className="text-[11px] font-semibold text-muted">{formatCrmNumber(sumValue(SAMPLE_DEALS[stage]))} {t("crm.perMonth")}</small>
            </h3>
            {SAMPLE_DEALS[stage].map((deal) => (
              <article key={deal.id} className="grid gap-1 rounded-2xl bg-surface p-3 text-ink shadow-[var(--shadow-surface)]">
                <b className="text-sm">{deal.shop}</b>
                <span className="text-xs text-muted">{deal.detail}</span>
                <span className="text-sm font-extrabold tabular-nums">{formatCrmNumber(deal.value)} {t("crm.currency")}</span>
                <span className="text-xs text-muted">{t("crm.owner")}: {deal.owner}</span>
                {deal.late > 0 ? (
                  <CrmBadge tone="danger" label={t("crm.late", { duration: duration(deal.late) })} />
                ) : (
                  <span className="text-xs text-muted">{deal.next}</span>
                )}
              </article>
            ))}
          </section>
        ))}
      </div>
    </CrmPage>
  );
}
