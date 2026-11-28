import { httpClient } from "../../../shared/api/httpClient";

// The owner of a company NOBO support created sets their own password from the emailed link (valid 7 days, works once, also confirms
// the email). Anonymous: the link's token is the credential.
export type OwnerInvitationPreview = {
  status: "Pending" | "Expired" | "Accepted";
  companyName: string;
  ownerEmail: string;
  expiresAtUtc: string | null;
};

export async function previewOwnerInvitation(token: string) {
  const response = await httpClient.post<OwnerInvitationPreview>("/api/auth/owner-invitations/preview", { token });
  return response.data;
}

export async function acceptOwnerInvitation(token: string, password: string) {
  const response = await httpClient.post<{ companyId: string; ownerEmail: string }>("/api/auth/owner-invitations/accept", { token, password });
  return response.data;
}
