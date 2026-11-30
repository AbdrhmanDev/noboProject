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
