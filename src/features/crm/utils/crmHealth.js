// Customer health and upsell rules for the CRM pages. Everything here is derived in the browser from
// the Platform company list, so the thresholds are product decisions that can change freely.
//
// lastActivityAtUtc is the company's last confirmed order ever (see platform.lastActivityNote), so
// "activity" below always means orders. activeUserCount is deliberately NOT a health signal: the
// backend's definition of "active" is not known to be recent usage rather than an active membership.
export const DECLINING_AFTER_DAYS = 3;
export const RISK_AFTER_DAYS = 7;
export const NEW_COMPANY_GRACE_DAYS = 14;
const NEW_BRANCH_MIN_ORDERS = 500;
const FOOD_SECTOR_PATTERN = /restaurant|cafe|café|coffee|food|مطعم|مطاعم|كافيه|كافي|مقهى|مقاهي/i;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function daysSince(isoDate, now = Date.now()) {
  return Math.max(0, Math.floor((now - new Date(isoDate).getTime()) / MS_PER_DAY));
}

// Returns { state, reasonKey, days }; `days` is the idle time the reason talks about, when there is one.
export function getCompanyHealth(company) {
  if (company.status === "Suspended") {
    return { state: "suspended", reasonKey: "crm.health.reason.suspended", days: null };
  }
  if (!company.lastActivityAtUtc) {
    return daysSince(company.createdAtUtc) < NEW_COMPANY_GRACE_DAYS
      ? { state: "declining", reasonKey: "crm.health.reason.noFirstOrder", days: null }
      : { state: "risk", reasonKey: "crm.health.reason.neverOrdered", days: null };
  }
  const days = daysSince(company.lastActivityAtUtc);
  if (days >= RISK_AFTER_DAYS) return { state: "risk", reasonKey: "crm.health.reason.idle", days };
  if (days >= DECLINING_AFTER_DAYS) return { state: "declining", reasonKey: "crm.health.reason.slowing", days };
  return { state: "healthy", reasonKey: "crm.health.reason.regular", days };
}

function isFoodSector(company) {
  return FOOD_SECTOR_PATTERN.test(`${company.businessSectorCode ?? ""} ${company.businessSectorName ?? ""}`);
}

// What could be sold to this company next, as upsell type codes. Nothing for suspended or at-risk
// companies: those need a retention call, not a sales pitch.
export function getUpsellOpportunities(company) {
  const { state } = getCompanyHealth(company);
  if (state === "suspended" || state === "risk") return [];

  const apps = company.enabledAppCodes ?? [];
  const opportunities = [];
  if (isFoodSector(company) && !apps.includes("RESTAURANT")) opportunities.push("RESTAURANT");
  if (apps.includes("POS") && !apps.includes("INVENTORY")) opportunities.push("INVENTORY");
  if (apps.includes("INVENTORY") && !apps.includes("PROCUREMENT")) opportunities.push("PROCUREMENT");
  if (company.branchCount === 1 && company.ordersCount >= NEW_BRANCH_MIN_ORDERS) opportunities.push("BRANCH");
  return opportunities;
}
