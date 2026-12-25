import { useQuery } from "@tanstack/react-query";
import { PrinterX } from "lucide-react";
import { getPosPrintingStatus } from "../api/posApi";
import { useI18n } from "../../../i18n/I18nContext";

export const PRINTING_STATUS_POLL_MS = 60_000;

// Printing outage fix (2026-12-25): the cashier sees at once that nothing will print, instead of finding out from the kitchen.
// Shown when an Active agent of the branch that has a printer sent no heartbeat for more than 2 minutes (owner decision: agents
// without printers never raise it); it names that agent and when it was last seen. Polls once a minute; a failed poll shows nothing
// (the POS may itself be offline, and its own banner says so).
export function PrintingStatusBanner({ companyId, branchId, enabled = true }) {
  const { t } = useI18n();
  const query = useQuery({
    queryKey: ["pos", "printing-status", companyId, branchId],
    queryFn: () => getPosPrintingStatus(companyId, branchId),
    enabled: Boolean(companyId && branchId) && enabled,
    refetchInterval: PRINTING_STATUS_POLL_MS,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const status = query.data;
  if (!status?.printingDown) return null;

  const checkedAt = new Date(status.checkedAtUtc).getTime();
  const offline = (status.agents ?? []).filter((agent) => !agent.isOnline);
  const describe = (agent) => {
    if (!agent.lastHeartbeatAtUtc) return t("pos.printing.neverSeen", { name: agent.name });
    const minutes = Math.max(1, Math.floor((checkedAt - new Date(agent.lastHeartbeatAtUtc).getTime()) / 60_000));
    return t("pos.printing.lastSeen", { name: agent.name, minutes });
  };

  return (
    <div role="alert" data-testid="pos-printing-down"
      className="flex items-start gap-2 rounded-pos-lg border-2 border-pos-danger/60 bg-pos-card px-3 py-2 text-sm text-pos-text">
      <PrinterX size={18} className="mt-0.5 shrink-0 text-pos-danger-text" />
      <div className="min-w-0">
        <div className="font-extrabold">{t("pos.printing.down")}</div>
        <div className="text-xs text-pos-muted">
          {offline.map(describe).join(" · ")} — {t("pos.printing.hint")}
        </div>
      </div>
    </div>
  );
}
