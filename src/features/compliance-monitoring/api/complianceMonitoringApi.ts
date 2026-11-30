import { httpClient } from "../../../shared/api/httpClient";

// ZATCA monitoring (M1). Mirrors Nobo.Application.Compliance.Monitoring.ComplianceDocumentSummary (read from invoice_compliance_states only).
export type ComplianceBadge =
  | "NotRequired" | "Pending" | "PreparationFailed" | "Reported" | "Cleared" | "AcceptedWithWarnings" | "Rejected" | "Unresolved";

export type ComplianceDocumentSummary = {
  badge: ComplianceBadge | string;
  status: string;
  process: "Clearance" | "Reporting" | string;
  isLate: boolean;
  isSimulation: boolean;
  deadlineUtc: string | null;
  preparedAtUtc: string | null;
  firstSubmittedAtUtc: string | null;
  lastAttemptAtUtc: string | null;
  completedAtUtc: string | null;
  nextAttemptAtUtc: string | null;
  preparationAttempts: number;
  submissionAttempts: number;
  lastPreparationErrorCode: string | null;
  lastPreparationErrorMessage: string | null;
  lastZatcaStatus: string | null;
  lastZatcaCode: string | null;
  lastZatcaMessage: string | null;
  warnings: string[];
  canRePrepare: boolean;
  canRetryClearance: boolean;
};

export type OrderDocumentCompliance = { invoiceId: string; invoiceNumber: string; invoiceType: string; compliance: ComplianceDocumentSummary };

// tracked = false (and no documents) for a company not on KSA Phase 2 or with zatca.phase2 off: the page shows nothing new.
export type OrderDocumentsCompliance = { tracked: boolean; documents: OrderDocumentCompliance[] };

export async function getOrderDocumentsCompliance(companyId: string, branchId: string, salesOrderId: string) {
  const response = await httpClient.get<OrderDocumentsCompliance>(
    `/api/companies/${companyId}/branches/${branchId}/sales-orders/${salesOrderId}/compliance`,
  );
  return response.data;
}

// ---- M2: the company ZATCA page and the banners

export type ComplianceListItem = {
  invoiceId: string;
  invoiceNumber: string;
  invoiceType: string;
  salesOrderId: string;
  branchId: string;
  branchName: string;
  badge: ComplianceBadge | string;
  status: string;
  issuedAtUtc: string;
  deadlineUtc: string | null;
  isLate: boolean;
  isSimulation: boolean;
  submissionAttempts: number;
  code: string | null;
  message: string | null;
  warnings: string[];
  // "Mark as handled" (Rejected documents)
  canMarkHandled: boolean;
  handledAtUtc: string | null;
  handledBy: string | null;
  handledNote: string | null;
};

export type CompanyComplianceMonitoring = {
  tracked: boolean;
  fromUtc: string;
  toUtc: string;
  total: number;
  counts: { badge: string; count: number }[];
  lateCount: number;
  late: ComplianceListItem[];
};

export type ComplianceListCursor = { issuedAtUtc: string; invoiceId: string };

export type ComplianceProblemPage = { items: ComplianceListItem[]; next: ComplianceListCursor | null };

export type ComplianceAlertSummary = {
  tracked: boolean;
  rejected: number;
  unresolved: number;
  preparationFailed: number;
  late: number;
  retryingLong: number;
  certificateExpiresAtUtc: string | null;
  certificateDaysLeft: number | null;
  certificateAlert: "None" | "Due30" | "Due7" | "Due1" | "Expired" | string;
  canManage: boolean;
};

export type MonitoringFilters = { branchId?: string | null; fromUtc: string; toUtc: string };

const monitoringUrl = (companyId: string) => `/api/companies/${companyId}/compliance/monitoring`;

export async function getCompanyComplianceMonitoring(companyId: string, filters: MonitoringFilters) {
  const response = await httpClient.get<CompanyComplianceMonitoring>(monitoringUrl(companyId), {
    params: { branchId: filters.branchId || undefined, from: filters.fromUtc, to: filters.toUtc },
  });
  return response.data;
}

export async function listCompanyComplianceProblems(companyId: string, filters: MonitoringFilters & { badge?: string | null }, after?: ComplianceListCursor | null) {
  const response = await httpClient.get<ComplianceProblemPage>(`${monitoringUrl(companyId)}/problems`, {
    params: {
      branchId: filters.branchId || undefined, from: filters.fromUtc, to: filters.toUtc, badge: filters.badge || undefined,
      afterIssuedAt: after?.issuedAtUtc, afterInvoiceId: after?.invoiceId, take: 50,
    },
  });
  return response.data;
}

// Compliance.Manage closes a rejected document's alert with a note (audited); the document stays rejected.
export async function markComplianceDocumentHandled(companyId: string, invoiceId: string, note: string) {
  const response = await httpClient.post<{ closedAtUtc: string; closedBy: string; note: string }>(
    `${monitoringUrl(companyId)}/documents/${invoiceId}/handled`, { note },
  );
  return response.data;
}

export async function getComplianceAlertSummary(companyId: string, branchId?: string | null) {
  const response = await httpClient.get<ComplianceAlertSummary>(`${monitoringUrl(companyId)}/alerts`, { params: { branchId: branchId || undefined } });
  return response.data;
}

// ---- M3: the platform overview (Platform.Companies.View)

export type PlatformComplianceCompany = {
  companyId: string;
  companyName: string;
  billingRegime: string | null;
  activeBranches: number;
  onboardedBranches: number;
  environments: string[];
  certificateExpiresAtUtc: string | null;
  certificateDaysLeft: number | null;
  certificateAlert: string;
  total: number;
  counts: { badge: string; count: number }[];
  late: number;
};

export type PlatformCompanyCursor = { companyName: string; companyId: string };
export type PlatformComplianceCompanyPage = { fromUtc: string; toUtc: string; items: PlatformComplianceCompany[]; next: PlatformCompanyCursor | null };
export type PlatformComplianceDocumentPage = { items: { companyId: string; companyName: string; document: ComplianceListItem }[]; next: ComplianceListCursor | null };

export async function listPlatformComplianceCompanies(filters: { fromUtc: string; toUtc: string; search?: string }, after?: PlatformCompanyCursor | null) {
  const response = await httpClient.get<PlatformComplianceCompanyPage>("/api/platform/compliance/monitoring/companies", {
    params: { from: filters.fromUtc, to: filters.toUtc, search: filters.search || undefined, afterName: after?.companyName, afterCompanyId: after?.companyId, take: 50 },
  });
  return response.data;
}

export async function listPlatformComplianceDocuments(
  filters: { fromUtc: string; toUtc: string; companyId?: string | null; badge?: string | null },
  after?: ComplianceListCursor | null,
) {
  const response = await httpClient.get<PlatformComplianceDocumentPage>("/api/platform/compliance/monitoring/documents", {
    params: {
      from: filters.fromUtc, to: filters.toUtc, companyId: filters.companyId || undefined, badge: filters.badge || undefined,
      afterIssuedAt: after?.issuedAtUtc, afterInvoiceId: after?.invoiceId, take: 50,
    },
  });
  return response.data;
}
