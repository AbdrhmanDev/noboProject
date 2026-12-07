// One place that says which colour a status gets, so every list and form agrees. Used with the existing
// StatusBadge (shared/components/ui), which already is the pill: <StatusBadge tone={statusTone(order.status)}>.

export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";

const TONES: Record<string, StatusTone> = {
  draft: "neutral", new: "neutral", archived: "neutral", inactive: "neutral", closed: "neutral", notrequired: "neutral",
  confirmed: "info", open: "info", inprogress: "info", started: "info", accepted: "info", sent: "info", submitted: "info",
  paid: "success", completed: "success", done: "success", active: "success", approved: "success", succeeded: "success",
  ready: "success", served: "success", received: "success", reported: "success", cleared: "success",
  pending: "warning", partial: "warning", partiallypaid: "warning", partiallyrefunded: "warning", onhold: "warning",
  awaitingapproval: "warning", suspended: "warning", overdue: "warning", waiting: "warning",
  cancelled: "danger", canceled: "danger", failed: "danger", rejected: "danger", void: "danger", voided: "danger",
  refunded: "danger", expired: "danger", error: "danger",
};

/** Tone of a status code ("PartiallyPaid", "partially_paid", "Partially paid" are the same). Unknown -> neutral.
    `overrides` lets one screen decide differently without touching the shared table. */
export function statusTone(status: string | null | undefined, overrides?: Record<string, StatusTone>): StatusTone {
  if (!status) return "neutral";
  if (overrides && status in overrides) return overrides[status];
  return TONES[status.toLowerCase().replace(/[\s_-]/g, "")] ?? "neutral";
}
