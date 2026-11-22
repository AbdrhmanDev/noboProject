import { useState } from "react";
import { useI18n } from "../../../i18n/I18nContext";
import { ROUTES } from "../../../utils/routes";
import { CrmBadge, CrmChips, CrmKpis, CrmPage, CrmPanel, CrmSampleButton } from "../components/CrmUi";
import { SAMPLE_TICKETS } from "../data/sampleCrm";

const PRIORITY_TONES = { urgent: "danger", high: "up", normal: "muted" };
const isOpen = (ticket) => ticket.state !== "resolved";

const FILTERS = {
  urgent: (ticket) => ticket.priority === "urgent",
  unassigned: (ticket) => !ticket.owner && isOpen(ticket),
  resolved: (ticket) => ticket.state === "resolved",
};

export default function CrmSupportPage() {
  const { t } = useI18n();
  const [filter, setFilter] = useState("all");
  const [selectedId, setSelectedId] = useState(SAMPLE_TICKETS[0].id);

  const open = SAMPLE_TICKETS.filter(isOpen);
  const visible = filter === "all" ? SAMPLE_TICKETS : SAMPLE_TICKETS.filter(FILTERS[filter]);
  const selected = SAMPLE_TICKETS.find((ticket) => ticket.id === selectedId);
  const ownerLine = (ticket) => (ticket.owner ? `${t("crm.owner")}: ${ticket.owner}` : t("crm.noOwner"));

  return (
    <CrmPage activePath={ROUTES.CRM_SUPPORT} title={t("nav.crmSupport")} sample>
      <CrmKpis
        items={[
          { label: t("crm.support.open"), value: open.length, hint: t("crm.support.openHint") },
          { label: t("crm.support.priority.urgent"), value: open.filter(FILTERS.urgent).length, hint: t("crm.support.urgentHint") },
          { label: t("crm.support.overdue"), value: open.filter((ticket) => ticket.overdue).length, hint: t("crm.support.overdueHint") },
          { label: t("crm.noOwner"), value: open.filter(FILTERS.unassigned).length, hint: t("crm.support.unassignedHint") },
        ]}
      />
      <CrmChips
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: t("crm.all") },
          { value: "urgent", label: t("crm.support.priority.urgent") },
          { value: "unassigned", label: t("crm.noOwner") },
          { value: "resolved", label: t("crm.support.state.resolved") },
        ]}
      />
      <div className="grid items-start gap-3 lg:grid-cols-[5fr_6fr]">
        <CrmPanel className="grid gap-1 p-2">
          {visible.map((ticket) => (
            <button
              key={ticket.id}
              type="button"
              onClick={() => setSelectedId(ticket.id)}
              className={`grid gap-1 rounded-xl p-3 text-start text-ink ${ticket.id === selectedId ? "bg-inset" : ""}`}
            >
              <span className="flex items-center justify-between gap-2">
                <b className="text-sm">{ticket.subject}</b>
                <CrmBadge tone={PRIORITY_TONES[ticket.priority]} label={t(`crm.support.priority.${ticket.priority}`)} />
              </span>
              <span className="text-xs text-muted">{ticket.id} · {ticket.company} · {ticket.category} · {ticket.age}</span>
              <span className="text-xs text-muted">
                {t(`crm.support.state.${ticket.state}`)} · {ownerLine(ticket)}
                {ticket.overdue ? ` · ${t("crm.support.overdue")}` : ""}
              </span>
            </button>
          ))}
        </CrmPanel>
        <CrmPanel className="grid gap-3.5 p-4 text-ink">
          <div>
            <span className="text-xs text-muted">{selected.id} · {selected.category}</span>
            <h2 className="text-lg font-extrabold">{selected.subject}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <CrmBadge tone={PRIORITY_TONES[selected.priority]} label={t(`crm.support.priority.${selected.priority}`)} />
            <span>{selected.company}</span>
            <span className="text-muted">{ownerLine(selected)}</span>
          </div>
          {selected.messages.map((message) => (
            <div key={message.from} className={`rounded-xl p-3 text-sm leading-7 ${message.ours ? "ring-1 ring-line" : "bg-inset"}`}>
              <small className="block text-xs text-muted">{message.from}</small>
              {message.text}
            </div>
          ))}
          <textarea
            rows={3}
            placeholder={t("crm.support.replyPlaceholder")}
            className="rounded-xl bg-inset p-3 text-sm text-ink outline-none focus:ring-2 focus:ring-accent-line"
          />
          <div className="flex flex-wrap justify-end gap-2">
            <CrmSampleButton>{t("crm.support.changeOwner")}</CrmSampleButton>
            <CrmSampleButton primary>{t("crm.support.send")}</CrmSampleButton>
          </div>
        </CrmPanel>
      </div>
    </CrmPage>
  );
}
