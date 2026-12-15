import { useQuery } from "@tanstack/react-query";
import { env } from "../../app/config/env";
import { useAuth } from "../../features/auth/hooks/useAuth";
import { useCurrentUserProfile } from "../../features/auth/hooks/useCurrentUserProfile";
import { useBranch } from "../../features/branches/context/BranchContext";
import { isBranchEnterable, useMyBranches } from "../../features/branches/hooks/useBranches";
import { useCurrentBranch } from "../../features/branches/hooks/useCurrentBranch";
import { getCompanyDisplayName, isCompanyEnterable, useCompany } from "../../features/companies/context/CompanyContext";
import { useMyCompanies } from "../../features/companies/hooks/useCompanies";
import { useRegistrationAvailability } from "../../features/my-registration/hooks/useMyRegistration";
import { getApprovalRequests } from "../../features/approvals/api/approvalsApi";
import { approvalQueryKeys } from "../../features/approvals/hooks/useApprovals";
import { ENTITLEMENT_POS } from "../../features/companies/constants/entitlementCodes";
import { PAYMENTS_REFUND_PERMISSION, SALES_ORDERS_APPLY_DISCOUNT_PERMISSION } from "../../features/authorization/constants/applicationPermissions";
import { useShortcutContext } from "../../features/shortcuts/useShortcuts";
import { ShortcutHint } from "../../features/shortcuts/components/ShortcutHint";
import { useNavAccess } from "./navAccess";

const PENDING = "Pending";
const REFRESH_MS = 60 * 1000;

// How many approval requests wait for this user: the existing list endpoint asked for one row per action, read
// for its totalCount. Each action is counted only when the Approvals page would show its tab to this user
// (Refund: Payments.Refund + POS.REFUNDS; Discount: SalesOrders.ApplyDiscount + POS). Refreshed every minute
// and when the window gets the focus back; approving / rejecting already invalidates ["approvals", company].
export function usePendingApprovalsCount(access) {
  const companyId = access.companyId;
  const canRefund = access.hasCompany && access.hasPermission(PAYMENTS_REFUND_PERMISSION) && access.hasEntitlement("POS.REFUNDS");
  const canDiscount = access.hasCompany && access.hasPermission(SALES_ORDERS_APPLY_DISCOUNT_PERMISSION) && access.hasEntitlement(ENTITLEMENT_POS);
  const countQuery = (actionCode, enabled) => ({
    queryKey: [...approvalQueryKeys.list(companyId || "", actionCode, PENDING), "count"],
    queryFn: async () => (await getApprovalRequests(companyId, { actionCode, status: PENDING, page: 1, pageSize: 1 })).totalCount,
    enabled,
    refetchInterval: REFRESH_MS,
    refetchOnWindowFocus: true,
    staleTime: REFRESH_MS / 2,
  });
  const refund = useQuery(countQuery(PAYMENTS_REFUND_PERMISSION, canRefund));
  const discount = useQuery(countQuery(SALES_ORDERS_APPLY_DISCOUNT_PERMISSION, canDiscount));
  return (canRefund ? refund.data || 0 : 0) + (canDiscount ? discount.data || 0 : 0);
}

// Everything the sidebar shows that comes from the session or the server, gathered in one object so the
// sidebar itself (SidebarView) only draws what it is given.
export function useSidebarData() {
  const access = useNavAccess();
  const { session, logout } = useAuth();
  const profileQuery = useCurrentUserProfile();
  const { currentCompanyId, clearCompany } = useCompany();
  const { clearBranch } = useBranch();
  const { data: companies = [] } = useMyCompanies();
  const { data: branches = [] } = useMyBranches(currentCompanyId);
  const currentBranch = useCurrentBranch();
  const registrationAvailability = useRegistrationAvailability(env.deploymentMode !== "SelfHosted");
  const { openHelp } = useShortcutContext();
  const pendingApprovals = usePendingApprovalsCount(access);

  const currentCompany = companies.find((company) => company.companyId === currentCompanyId);
  // Real identity only: the display name once the profile resolves, the session's own email until then.
  const displayName = profileQuery.data?.displayName || session?.email || "";

  return {
    access,
    // Customers do not self-register: the entry exists only while public registration is on for this
    // environment (never on SelfHosted), for a user with no company yet or for the current company's owner.
    showRegistration:
      env.deploymentMode !== "SelfHosted" &&
      Boolean(registrationAvailability.data?.publicRegistrationEnabled) &&
      (companies.length === 0 || access.isOwner),
    badges: { approvals: pendingApprovals },
    user: { email: session?.email || "", initial: (displayName || "?").trim().charAt(0).toUpperCase() },
    companyName: currentCompany ? getCompanyDisplayName(currentCompany) : "",
    branchName: currentBranch ? currentBranch.name : "",
    // Offered only when there is somewhere else to go.
    onSwitchCompany: companies.filter(isCompanyEnterable).length > 1 ? clearCompany : undefined,
    onSwitchBranch: branches.filter(isBranchEnterable).length > 1 ? clearBranch : undefined,
    onLogout: logout,
    onOpenShortcuts: openHelp,
    ShortcutHint,
  };
}
