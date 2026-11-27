import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useI18n } from "../../../i18n/I18nContext";
import { ROUTES, platformCompanyDetailsPath } from "../../../utils/routes";
import { CrmBadge, CrmButton, CrmCell, CrmChips, CrmKpis, CrmNameCell, CrmPage, CrmPanel, CrmQueryState, CrmRow, CrmTable } from "../components/CrmUi";
import { HEALTH_TONES, formatCrmNumber, useCrmDurations } from "../utils/crmFormat";
import { useAllPlatformCompanies } from "../hooks/useCrmData";
import { DECLINING_AFTER_DAYS, RISK_AFTER_DAYS, daysSince, getCompanyHealth } from "../utils/crmHealth";

const STATES = ["healthy", "declining", "risk", "suspended"];
const SEGMENT_COLORS = { healthy: "bg-success", declining: "bg-warning", risk: "bg-danger", suspended: "bg-subtle" };
// Worst first, so the table opens on the customers who need a call.
const STATE_ORDER = ["risk", "declining", "healthy", "suspended"];

function CrmHealthContent() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { duration, ago } = useCrmDurations();
  const companiesQuery = useAllPlatformCompanies();
  const [filter, setFilter] = useState("all");

  const rows = useMemo(
    () =>
      (companiesQuery.data ?? [])
        .map((company) => ({ company, health: getCompanyHealth(company) }))
        .sort(
          (a, b) =>
            STATE_ORDER.indexOf(a.health.state) - STATE_ORDER.indexOf(b.health.state) ||
            (b.health.days ?? 0) - (a.health.days ?? 0),
        ),
    [companiesQuery.data],
  );

  const countOf = (state) => rows.filter((row) => row.health.state === state).length;
  const visibleRows = filter === "all" ? rows : rows.filter((row) => row.health.state === filter);
  const stateLabel = (state) => t(`crm.health.state.${state}`);

  return (
    <CrmQueryState query={companiesQuery} isEmpty={rows.length === 0}>
      <CrmKpis
        items={[
          { label: t("crm.health.total"), value: rows.length, hint: t("crm.health.running", { count: rows.length - countOf("suspended") }) },
          { label: stateLabel("healthy"), value: countOf("healthy"), hint: t("crm.health.hint.healthy") },
          { label: t("crm.health.followUp"), value: countOf("declining"), hint: t("crm.health.hint.declining", { days: DECLINING_AFTER_DAYS }) },
          { label: stateLabel("risk"), value: countOf("risk"), hint: t("crm.health.hint.risk", { days: RISK_AFTER_DAYS }) },
        ]}
      />
      <CrmPanel className="p-4">
        <b className="text-ink">{t("crm.health.distribution")}</b>
        <div className="mt-3 flex h-3.5 gap-0.5">
          {STATES.filter((state) => countOf(state) > 0).map((state) => (
            <div
              key={state}
              className={`rounded ${SEGMENT_COLORS[state]}`}
              style={{ flex: countOf(state) }}
              title={`${stateLabel(state)}: ${countOf(state)}`}
            />
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
          {STATES.map((state) => (
            <CrmBadge key={state} tone={HEALTH_TONES[state]} label={`${stateLabel(state)} ${countOf(state)}`} />
          ))}
        </div>
      </CrmPanel>
      <CrmChips
        value={filter}
        onChange={setFilter}
        options={[{ value: "all", label: t("crm.all") }, ...STATES.map((state) => ({ value: state, label: stateLabel(state) }))]}
      />
      <CrmTable
        columns={[
          t("crm.company"),
          t("crm.health.col.state"),
          t("crm.health.col.reason"),
          t("crm.health.col.lastOrder"),
          t("crm.health.col.users"),
          t("crm.health.col.orders"),
          t("crm.health.col.sales"),
          "",
        ]}
      >
        {visibleRows.map(({ company, health }) => (
          <CrmRow key={company.companyId}>
            <CrmNameCell
              name={company.tradeName || company.legalName}
              detail={`${company.businessSectorName ?? ""} · ${t("crm.branches", { count: company.branchCount })}`}
            />
            <CrmCell><CrmBadge tone={HEALTH_TONES[health.state]} label={stateLabel(health.state)} /></CrmCell>
            <CrmCell className="text-muted">
              {t(health.reasonKey, { duration: health.days === null ? "" : duration(health.days) })}
            </CrmCell>
            <CrmCell>{company.lastActivityAtUtc ? ago(daysSince(company.lastActivityAtUtc)) : "-"}</CrmCell>
            <CrmCell className="tabular-nums">{t("crm.ofTotal", { done: company.activeUserCount, total: company.userCount })}</CrmCell>
            <CrmCell className="tabular-nums">{formatCrmNumber(company.ordersCount)}</CrmCell>
            <CrmCell className="whitespace-nowrap tabular-nums">{formatCrmNumber(company.salesAmount)} {company.currencyCode}</CrmCell>
            <CrmCell className="text-end">
              <CrmButton onClick={() => navigate(platformCompanyDetailsPath(company.companyId))}>{t("crm.openFile")}</CrmButton>
            </CrmCell>
          </CrmRow>
        ))}
      </CrmTable>
    </CrmQueryState>
  );
}

export default function CrmHealthPage() {
  const { t } = useI18n();
  return (
    <CrmPage activePath={ROUTES.CRM_HEALTH} title={t("nav.crmHealth")}>
      <CrmHealthContent />
    </CrmPage>
  );
}
