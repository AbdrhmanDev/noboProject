import { httpClient } from "../../../shared/api/httpClient";
import type {
  Branch,
  ChangeBranchStatusRequest,
  CreateBranchRequest,
  CreateBranchResponse,
  UpdateBranchRequest,
} from "../types/branch.types";

export async function getBranches(companyId: string) {
  const response = await httpClient.get<Branch[]>(
    `/api/companies/${companyId}/branches`,
  );

  return response.data;
}

// Self-scoped to the caller's own membership branch access -- no Branches.View required. Use this
// (not getBranches) anywhere a member just needs to resolve/select their own working branch (e.g.
// POS), so a cashier-only role never needs Branches.View just to pick a branch.
export async function getMyBranches(companyId: string) {
  const response = await httpClient.get<Branch[]>(
    `/api/companies/${companyId}/branches/mine`,
  );

  return response.data;
}

// GET .../branches/{branchId}: same BranchResponse shape as a list row (Branch type covers both --
// there is no separate, richer "details" DTO on the backend).
export async function getBranchDetails(companyId: string, branchId: string) {
  const response = await httpClient.get<Branch>(`/api/companies/${companyId}/branches/${branchId}`);
  return response.data;
}

export async function createBranch(companyId: string, payload: CreateBranchRequest) {
  const response = await httpClient.post<CreateBranchResponse>(
    `/api/companies/${companyId}/branches`,
    payload,
  );

  return response.data;
}

// Receipt copies per branch (owner decision 2026-12-22): 1 (the default) or 2, each with an editable label.
export type BranchReceiptPrintSettings = {
  branchId: string;
  copies: number;
  firstCopyLabel: string | null;
  secondCopyLabel: string | null;
  defaultFirstCopyLabel: string;
  defaultSecondCopyLabel: string;
  duplicateLabel: string;
  updatedAtUtc: string | null;
};

export type SaveBranchReceiptPrintSettingsRequest = { copies: number; firstCopyLabel: string | null; secondCopyLabel: string | null };

export async function getBranchReceiptPrintSettings(companyId: string, branchId: string) {
  const response = await httpClient.get<BranchReceiptPrintSettings>(`/api/companies/${companyId}/branches/${branchId}/receipt-print-settings`);
  return response.data;
}

export async function saveBranchReceiptPrintSettings(companyId: string, branchId: string, payload: SaveBranchReceiptPrintSettingsRequest) {
  const response = await httpClient.put<BranchReceiptPrintSettings>(`/api/companies/${companyId}/branches/${branchId}/receipt-print-settings`, payload);
  return response.data;
}

// When the branch's business day starts (short daily order number, 2026-12-23): minutes after local midnight, default 05:00 (300).
export type BranchBusinessDaySettings = {
  branchId: string;
  startMinuteOfDay: number;
  defaultStartMinuteOfDay: number;
  updatedAtUtc: string | null;
};

export async function getBranchBusinessDaySettings(companyId: string, branchId: string) {
  const response = await httpClient.get<BranchBusinessDaySettings>(`/api/companies/${companyId}/branches/${branchId}/business-day-settings`);
  return response.data;
}

export async function saveBranchBusinessDaySettings(companyId: string, branchId: string, startMinuteOfDay: number) {
  const response = await httpClient.put<BranchBusinessDaySettings>(`/api/companies/${companyId}/branches/${branchId}/business-day-settings`, { startMinuteOfDay });
  return response.data;
}

export async function updateBranch(companyId: string, branchId: string, payload: UpdateBranchRequest) {
  const response = await httpClient.put<Branch>(`/api/companies/${companyId}/branches/${branchId}`, payload);
  return response.data;
}

export async function changeBranchStatus(companyId: string, branchId: string, payload: ChangeBranchStatusRequest) {
  const response = await httpClient.put<Branch>(`/api/companies/${companyId}/branches/${branchId}/status`, payload);
  return response.data;
}
