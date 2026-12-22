import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Info } from "lucide-react";
import { useI18n } from "../../../i18n/I18nContext";
import { ChartCard } from "../../../shared/components/kit";
import { useBranch } from "../../branches/context/BranchContext";
import { useComplianceAlerts } from "../../compliance-monitoring/hooks/useComplianceMonitoring";
import { ROUTES } from "../../../utils/routes";
import { useBranchAttention } from "../hooks/useBranchAttention";
import { complianceProblems, draftOrders } from "../utils/attention";

const TONES = {
  danger: { icon: AlertTriangle, className: "text-danger" },
  warning: { icon: AlertTriangle, className: "text-warning" },
  info: { icon: Info, className: "text-subtle" },
};

function AttentionRow({ item, branchName, onOpen, small = false }) {
  const { t, lang } = useI18n();
  const tone = TONES[item.tone] ?? TONES.info;
  const Icon = tone.icon;
  const Chevron = lang === "ar" ? ChevronLeft : ChevronRight;
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(item)}
        data-attention={item.key}
        className={`flex w-full items-center gap-2 rounded px-1 py-1.5 text-start hover:bg-hover ${small ? "text-xs text-muted" : "text-sm text-ink"}`}
      >
        <Icon size={small ? 13 : 15} className={`shrink-0 ${tone.className}`} aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">
          {t(`dash.attn.${item.key}`, { count: item.count, hours: item.hours, percent: item.percent })}
          {branchName && <span className="text-subtle"> · <bdi>{branchName}</bdi></span>}
        </span>
        <Chevron size={14} className="shrink-0 text-subtle" aria-hidden="true" />
      </button>
    </li>
  );
}

// One branch's lines. Hooks run per branch, so each branch is its own component; it tells the block how many
// lines it has and whether it is still checking, so the block knows when to say "all clear".
function BranchAttention({ companyId, branch, blocks, nowMs, showName, onOpen, onReport }) {
  const { items, status } = useBranchAttention(companyId, branch.branchId, blocks, nowMs);
  useEffect(() => {
    onReport(branch.branchId, { count: items.length, status });
  }, [branch.branchId, items.length, status, onReport]);
  return items.map((item) => (
    <AttentionRow key={`${branch.branchId}:${item.key}`} item={{ ...item, branchId: branch.branchId }} branchName={showName ? branch.name : null} onOpen={onOpen} />
  ));
}

/**
 * What needs the user now: approvals waiting for them and ZATCA documents with a problem (company-wide), and per
 * branch in scope: Edge Agents offline, kitchen tickets late now, shifts open over 12 hours, items out of stock,
 * purchase orders awaiting receipt; open draft orders as one small line at the end. Each line opens its page
 * (switching the app to that branch first when it is another one).
 */
export function NeedsAttention({ companyId, branches, blocks, approvals, perBranch, nowMs, height = "fill" }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { currentBranchId, selectBranch } = useBranch();
  const compliance = useComplianceAlerts(companyId, null, blocks.compliance);
  const [reports, setReports] = useState({});
  const onReport = useCallback((branchId, report) => {
    setReports((current) =>
      current[branchId]?.count === report.count && current[branchId]?.status === report.status ? current : { ...current, [branchId]: report },
    );
  }, []);

  const open = (item) => {
    if (item.branchId && item.branchId !== currentBranchId) selectBranch(item.branchId);
    navigate(item.to);
  };

  const showName = branches.length > 1;
  const zatca = blocks.compliance ? complianceProblems(compliance.data) : 0;
  const companyItems = [
    approvals > 0 && { key: "approvals", count: approvals, to: ROUTES.APPROVALS, tone: "warning" },
    zatca > 0 && { key: "zatca", count: zatca, to: ROUTES.COMPLIANCE_MONITORING, tone: "danger" },
  ].filter(Boolean);
  const drafts = blocks.sales
    ? perBranch
        .map((entry) => ({ branchId: entry.branchId, count: draftOrders(entry.current) }))
        .filter((entry) => entry.count > 0)
    : [];

  const branchReports = branches.map((branch) => reports[branch.branchId]);
  const checking = branchReports.some((report) => !report || report.status === "loading") || (blocks.compliance && compliance.isLoading);
  const failed = branchReports.some((report) => report?.status === "error") || (blocks.compliance && compliance.isError);
  const branchLines = branchReports.reduce((total, report) => total + (report?.count ?? 0), 0);
  const nothing = companyItems.length + branchLines + drafts.length === 0;

  return (
    <ChartCard title={t("dash.needsAttention")} height={height}>
      <ul className="space-y-0.5" data-testid="dash-attention">
        {companyItems.map((item) => <AttentionRow key={item.key} item={item} onOpen={open} />)}
        {branches.map((branch) => (
          <BranchAttention key={branch.branchId} companyId={companyId} branch={branch} blocks={blocks} nowMs={nowMs} showName={showName} onOpen={open} onReport={onReport} />
        ))}
        {drafts.map((entry) => (
          <AttentionRow
            key={`drafts:${entry.branchId}`}
            small
            item={{ key: "drafts", count: entry.count, to: `${ROUTES.SALES}?tab=orders`, tone: "info", branchId: entry.branchId }}
            branchName={showName ? branches.find((branch) => branch.branchId === entry.branchId)?.name : null}
            onOpen={open}
          />
        ))}
      </ul>
      {nothing && checking && <p className="py-2 text-xs text-subtle" role="status">{t("dash.attn.checking")}</p>}
      {nothing && !checking && !failed && (
        <p className="flex items-center gap-2 py-3 text-sm text-subtle" data-testid="dash-all-clear">
          <CheckCircle2 size={16} className="text-success" aria-hidden="true" />
          {t("dash.attn.allClear")}
        </p>
      )}
      {failed && <p className="pt-1 text-xs text-danger" role="alert">{t("dash.attn.partial")}</p>}
    </ChartCard>
  );
}
