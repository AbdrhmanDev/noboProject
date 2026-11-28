// Mirrors Nobo.Api.Compliance.CompanyComplianceEndpoints EXACTLY (read-only source inspection) --
// CompanyComplianceStatusResponse / CompanyComplianceChangeResponse / the disable request body.
// Nothing here is a ZATCA credential, key, secret, OTP or signing/QR field -- the real endpoints
// never return those, and none is added here.

export type CompanyComplianceState = "Disabled" | "Enabled";

export type CompanyComplianceStatus = {
  companyId: string;
  state: CompanyComplianceState;
  isEnabled: boolean;
  stateChangedAtUtc: string | null;
};

export type CompanyComplianceChangeResult = {
  status: CompanyComplianceStatus;
  changed: boolean;
};

export type DisableCompanyComplianceRequest = {
  reason?: string | null;
};

// ---------------------------------------------------------------- Phase 2c: the onboarding page
// Mirrors Nobo.Application.Compliance.OnboardingFlow (GET /api/companies/{c}/compliance/onboarding). Metadata only: no OTP, key, secret,
// token or certificate is ever returned.

export type OnboardingNextStep =
  | "CreateUnit"
  | "EnterOtp"
  | "Restart"
  | "RunChecks"
  | "IssueProductionCsid"
  | "ResolveAttempt"
  | "Ready"
  | "NotAvailable";

export type ProductionCsidAlert = "None" | "Due30" | "Due7" | "Due1" | "Expired";

export type OnboardingCredentialView = {
  id: string;
  issuedAtUtc: string;
  expiresAtUtc: string | null;
  isExpired: boolean;
  daysLeft: number | null;
  alert: ProductionCsidAlert;
  // What a person sees. A certificate replaced by a renewal is "Replaced" (never "Revoked").
  status: "Active" | "Expired" | "Replaced" | string;
};

export type OnboardingCheckMessage = { type: string; code: string | null; message: string | null };

export type OnboardingCheckProgress = {
  legalSubtype: "Standard" | "Simplified" | number;
  role: "Invoice" | "CreditNote" | "DebitNote" | number;
  status: "NotStarted" | "Sending" | "Accepted" | "Rejected" | "Unresolved";
  invoiceNumber: string | null;
  counter: number | null;
  attempts: number;
  lastOutcome: string | null;
  messages: OnboardingCheckMessage[];
  lastAttemptAtUtc: string | null;
};

export type OnboardingChecksSummary = {
  credentialId: string | null;
  functionalityMap: string | null;
  allAccepted: boolean;
  checks: OnboardingCheckProgress[];
};

export type ComplianceIssue = { code: string; message: string; detail?: string | null };

export type OnboardingBranchRow = {
  branchId: string;
  branchCode: string;
  branchName: string;
  unit: { id: string; name: string; environment: string; status: string } | null;
  onboardingState: string;
  failureCode: string | null;
  complianceCsid: OnboardingCredentialView | null;
  productionCsid: OnboardingCredentialView | null;
  checks: OnboardingChecksSummary;
  openIssuance: { id: string; status: string; outcomeCode: string | null; startedAtUtc: string } | null;
  isReady: boolean;
  readinessIssues: ComplianceIssue[];
  nextStep: OnboardingNextStep;
  // The Production CSID the current one replaced, while unexpired: invoices it signed are still sent with it.
  replacedProductionCsid?: OnboardingCredentialView | null;
};

export type OnboardingOverview = {
  companyId: string;
  availableEnvironment: "Simulation" | "Core" | null;
  coreEnabled: boolean;
  coreUnlocked: boolean;
  functionalityMap: string | null;
  billingRegime: string | null;
  integrationEnabled: boolean;
  allBranchesReady: boolean;
  ownerMayEnable: boolean;
  branches: OnboardingBranchRow[];
};

export type SubmitOnboardingOtpResult = { disposition: string; failureCode: string | null; requestId: string | null };

export type IssueProductionCsidResult = { disposition: string | number; credentialId: string | null; failureCode: string | null };

export type RenewProductionCsidResult = { disposition: string; credentialId: string | null; expiresAtUtc: string | null; failureCode: string | null };
