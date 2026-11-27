import { useNavigate } from "react-router-dom";
import { useI18n } from "../../../i18n/I18nContext";
import { ROUTES, platformRegistrationDetailsPath } from "../../../utils/routes";
import { PLATFORM_REGISTRATIONS_VIEW } from "../../platform/constants/platformPermissions";
import { CrmBadge, CrmKpis, CrmPage, CrmPanel, CrmQueryState } from "../components/CrmUi";
import { useCrmDurations } from "../utils/crmFormat";
import { useAllInitialRegistrations } from "../hooks/useCrmData";
import { daysSince } from "../utils/crmHealth";

const COLUMNS = ["Draft", "Submitted", "UnderReview", "NeedsMoreInformation", "Approved"];
// Days without an update before a registration needs chasing. Finished stages have no limit.
const FOLLOW_UP_DAYS = { Draft: 7, Submitted: 2, UnderReview: 5, NeedsMoreInformation: 5 };
const RECENT_APPROVAL_DAYS = 30;

const isLate = (registration) => {
  const limit = FOLLOW_UP_DAYS[registration.status];
  return limit !== undefined && daysSince(registration.updatedAtUtc) >= limit;
};

function PipelineContent() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { duration, ago } = useCrmDurations();
  const registrationsQuery = useAllInitialRegistrations();
  const registrations = registrationsQuery.data ?? [];

  const byStatus = (status) => registrations.filter((registration) => registration.status === status);
  const open = registrations.filter((registration) => FOLLOW_UP_DAYS[registration.status] !== undefined);
  const staleDrafts = byStatus("Draft").filter(isLate).length;
  const approved = byStatus("Approved").length;
  const rejected = byStatus("Rejected").length;
  const cancelled = byStatus("Cancelled").length;
  const decided = approved + rejected + cancelled;

  return (
    <CrmQueryState query={registrationsQuery} isEmpty={registrations.length === 0}>
      <CrmKpis
        items={[
          { label: t("crm.pipeline.open"), value: open.length, hint: t("crm.pipeline.openHint") },
          { label: t("crm.pipeline.late"), value: open.filter(isLate).length, hint: t("crm.pipeline.lateHint") },
          {
            label: t("crm.pipeline.approved"),
            value: byStatus("Approved").filter((registration) => daysSince(registration.updatedAtUtc) < RECENT_APPROVAL_DAYS).length,
            hint: t("crm.pipeline.approvedHint", { days: RECENT_APPROVAL_DAYS }),
          },
          {
            label: t("crm.pipeline.rate"),
            value: decided ? `${Math.round((approved / decided) * 100)}%` : "-",
            hint: t("crm.pipeline.rateHint", { rejected, cancelled }),
          },
        ]}
      />
      {staleDrafts > 0 && (
        <CrmPanel className="p-4">
          <CrmBadge tone="alert" label={t("crm.pipeline.staleDrafts", { count: staleDrafts, days: FOLLOW_UP_DAYS.Draft })} />
        </CrmPanel>
      )}
      <div className="grid auto-cols-[minmax(13rem,1fr)] grid-flow-col items-start gap-3 overflow-x-auto pb-2">
        {COLUMNS.map((status) => {
          const cards = byStatus(status).sort((a, b) => new Date(b.updatedAtUtc) - new Date(a.updatedAtUtc));
          return (
            <section key={status} className="flex max-h-[70vh] flex-col gap-2 overflow-y-auto rounded-2xl bg-inset p-2.5">
              <h3 className="flex justify-between px-1.5 py-1 text-sm font-extrabold text-ink">
                <span>{t(`crm.pipeline.status.${status}`)}</span>
                <span className="tabular-nums">{cards.length}</span>
              </h3>
              {cards.map((registration) => (
                <button
                  key={registration.id}
                  type="button"
                  onClick={() => navigate(platformRegistrationDetailsPath(registration.id))}
                  className="grid gap-1.5 rounded-2xl bg-surface p-3 text-start shadow-[var(--shadow-surface)]"
                >
                  <b className="text-sm text-ink">{registration.legalName || t("crm.pipeline.noName")}</b>
                  <span className="text-xs text-muted">
                    {registration.reference} · {t(registration.assignedReviewerUserId ? "crm.pipeline.reviewerAssigned" : "crm.pipeline.noReviewer")}
                  </span>
                  {isLate(registration) ? (
                    <CrmBadge tone="alert" label={t("crm.late", { duration: duration(daysSince(registration.updatedAtUtc)) })} />
                  ) : (
                    <span className="text-xs text-muted">{t("crm.pipeline.updated", { when: ago(daysSince(registration.updatedAtUtc)) })}</span>
                  )}
                </button>
              ))}
            </section>
          );
        })}
      </div>
    </CrmQueryState>
  );
}

export default function CrmRegistrationPipelinePage() {
  const { t } = useI18n();
  return (
    <CrmPage activePath={ROUTES.CRM_REGISTRATION_PIPELINE} title={t("nav.crmRegistrationPipeline")} requiredPermission={PLATFORM_REGISTRATIONS_VIEW}>
      <PipelineContent />
    </CrmPage>
  );
}
