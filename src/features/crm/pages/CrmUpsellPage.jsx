import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useI18n } from "../../../i18n/I18nContext";
import { ROUTES, platformCompanyDetailsPath } from "../../../utils/routes";
import { CrmButton, CrmChips, CrmPage, CrmPanel, CrmQueryState } from "../components/CrmUi";
import { formatCrmNumber } from "../utils/crmFormat";
import { useAllPlatformCompanies } from "../hooks/useCrmData";
import { getUpsellOpportunities } from "../utils/crmHealth";

const TYPES = ["RESTAURANT", "INVENTORY", "PROCUREMENT", "BRANCH"];

function CrmUpsellContent() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const companiesQuery = useAllPlatformCompanies();
  const [filter, setFilter] = useState("all");

  const rows = useMemo(
    () =>
      (companiesQuery.data ?? [])
        .map((company) => ({ company, opportunities: getUpsellOpportunities(company) }))
        .filter((row) => row.opportunities.length > 0)
        .sort((a, b) => b.company.ordersCount - a.company.ordersCount),
    [companiesQuery.data],
  );

  const total = rows.reduce((sum, row) => sum + row.opportunities.length, 0);
  const visibleRows = filter === "all" ? rows : rows.filter((row) => row.opportunities.includes(filter));

  return (
    <CrmQueryState query={companiesQuery} isEmpty={rows.length === 0}>
      <CrmChips
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: `${t("crm.all")} (${total})` },
          ...TYPES.map((type) => ({ value: type, label: t(`crm.upsell.filter.${type}`) })),
        ]}
      />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {visibleRows.map(({ company, opportunities }) => (
          <CrmPanel key={company.companyId} className="grid content-start gap-2.5 p-4 text-ink">
            <div>
              <div className="text-lg font-extrabold">{company.tradeName || company.legalName}</div>
              <div className="text-xs text-muted">
                {company.businessSectorName ?? ""} · {t("crm.upsell.orders", { count: formatCrmNumber(company.ordersCount) })}
              </div>
            </div>
            <div className="flex flex-wrap gap-1">
              {(company.enabledAppCodes ?? []).map((code) => (
                <span key={code} className="rounded-md bg-inset px-2 py-0.5 text-[11px] font-bold">{code}</span>
              ))}
            </div>
            {opportunities.map((type) => (
              <div key={type}>
                <b className="text-sm">{t(`crm.upsell.title.${type}`)}</b>
                <div className="text-xs text-muted">{t(`crm.upsell.why.${type}`)}</div>
              </div>
            ))}
            <CrmButton className="justify-self-end" onClick={() => navigate(platformCompanyDetailsPath(company.companyId))}>
              {t("crm.openFile")}
            </CrmButton>
          </CrmPanel>
        ))}
      </div>
    </CrmQueryState>
  );
}

export default function CrmUpsellPage() {
  const { t } = useI18n();
  return (
    <CrmPage activePath={ROUTES.CRM_UPSELL} title={t("nav.crmUpsell")}>
      <CrmUpsellContent />
    </CrmPage>
  );
}
