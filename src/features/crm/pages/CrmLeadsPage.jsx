import { useState } from "react";
import { useI18n } from "../../../i18n/I18nContext";
import { ROUTES } from "../../../utils/routes";
import { CrmBadge, CrmButton, CrmCell, CrmChips, CrmKpis, CrmNameCell, CrmPage, CrmPanel, CrmRow, CrmSampleButton, CrmTable } from "../components/CrmUi";
import { useCrmDurations } from "../utils/crmFormat";
import { SAMPLE_LEADS } from "../data/sampleCrm";

const STATE_TONES = { new: "alert", contacted: "muted", qualified: "success", lost: "muted" };
const FORM_FIELDS = ["shop", "contact", "phone", "sector", "branches", "source", "owner", "next"];

function NewLeadDialog({ onClose }) {
  const { t } = useI18n();
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/45 p-4" role="dialog" aria-modal="true">
      <CrmPanel className="grid w-full max-w-xl gap-3.5 p-5 text-ink">
        <h2 className="text-xl font-extrabold">{t("crm.leads.add")}</h2>
        <p className="text-xs text-muted">{t("crm.sampleNotice")}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {FORM_FIELDS.map((field) => (
            <label key={field} className="grid gap-1 text-sm font-bold">
              {t(`crm.leads.field.${field}`)}
              <input className="min-h-12 rounded-xl bg-inset px-3 font-normal text-ink outline-none focus:ring-2 focus:ring-accent-line" />
            </label>
          ))}
          <label className="grid gap-1 text-sm font-bold sm:col-span-2">
            {t("crm.leads.field.notes")}
            <input className="min-h-12 rounded-xl bg-inset px-3 font-normal text-ink outline-none focus:ring-2 focus:ring-accent-line" />
          </label>
        </div>
        <div className="flex justify-end gap-2">
          <CrmButton onClick={onClose}>{t("crm.cancel")}</CrmButton>
          <CrmSampleButton primary>{t("crm.save")}</CrmSampleButton>
        </div>
      </CrmPanel>
    </div>
  );
}

export default function CrmLeadsPage() {
  const { t } = useI18n();
  const { duration } = useCrmDurations();
  const [filter, setFilter] = useState("all");
  const [adding, setAdding] = useState(false);

  const active = SAMPLE_LEADS.filter((lead) => lead.state !== "lost");
  const visible = SAMPLE_LEADS.filter((lead) => {
    if (filter === "all") return true;
    return filter === "unassigned" ? !lead.owner : lead.state === filter;
  });

  const dueLabel = (due) => {
    if (due === null) return null;
    if (due < 0) return <CrmBadge tone="danger" label={t("crm.late", { duration: duration(-due) })} />;
    if (due === 0) return t("crm.today");
    return due === 1 ? t("crm.tomorrow") : t("crm.in", { duration: duration(due) });
  };

  return (
    <CrmPage
      activePath={ROUTES.CRM_LEADS}
      title={t("nav.crmLeads")}
      sample
      actions={<CrmButton primary onClick={() => setAdding(true)}>+ {t("crm.leads.add")}</CrmButton>}
    >
      <CrmKpis
        items={[
          { label: t("nav.crmLeads"), value: active.length, hint: t("crm.leads.activeHint") },
          { label: t("crm.leads.new"), value: SAMPLE_LEADS.filter((lead) => lead.state === "new").length, hint: t("crm.leads.newHint") },
          { label: t("crm.leads.todayFollowUps"), value: active.filter((lead) => lead.due === 0).length, hint: t("crm.leads.todayHint") },
          { label: t("crm.leads.late"), value: active.filter((lead) => lead.due < 0).length, hint: t("crm.lateHint") },
        ]}
      />
      <CrmChips
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: t("crm.all") },
          { value: "new", label: t("crm.leads.state.new") },
          { value: "qualified", label: t("crm.leads.state.qualified") },
          { value: "unassigned", label: t("crm.noOwner") },
        ]}
      />
      <CrmTable columns={[t("crm.leads.field.shop"), t("crm.leads.field.sector"), t("crm.leads.field.source"), t("crm.owner"), t("crm.leads.col.state"), t("crm.leads.field.next"), ""]}>
        {visible.map((lead) => (
          <CrmRow key={lead.id}>
            <CrmNameCell name={lead.shop} detail={`${lead.contact} · ${lead.phone}`} />
            <CrmNameCell name={lead.sector} detail={t("crm.branches", { count: lead.branches })} />
            <CrmCell>{lead.source}</CrmCell>
            <CrmCell>{lead.owner || <span className="text-muted">{t("crm.noOwner")}</span>}</CrmCell>
            <CrmCell><CrmBadge tone={STATE_TONES[lead.state]} label={t(`crm.leads.state.${lead.state}`)} /></CrmCell>
            <CrmCell>
              <div>{lead.next}</div>
              <div className="text-xs text-muted">{dueLabel(lead.due)}</div>
            </CrmCell>
            <CrmCell className="text-end">
              {lead.state !== "lost" && (
                <CrmSampleButton primary={lead.state === "qualified"}>
                  {t(lead.state === "qualified" ? "crm.leads.convert" : "crm.leads.call")}
                </CrmSampleButton>
              )}
            </CrmCell>
          </CrmRow>
        ))}
      </CrmTable>
      {adding && <NewLeadDialog onClose={() => setAdding(false)} />}
    </CrmPage>
  );
}
