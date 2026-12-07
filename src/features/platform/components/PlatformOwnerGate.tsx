import type { ReactNode } from "react";
import NotFound from "../../../Pages/NotFound/notFound";
import { PageLoader } from "../../../shared/components/ui";
import { useCurrentPlatformAccess } from "../hooks/usePlatform";

export const PLATFORM_OWNER_ROLE = "PLATFORM_OWNER";

// Internal pages for NOBO's own platform owner (e.g. the UI kit preview). Anyone else -- company users,
// company owners, other platform staff -- gets the same "page not found" as an unknown address, so the
// page does not show that it exists. UX only: such a page must not read or change any data by itself.
export function PlatformOwnerGate({ children }: { children: ReactNode }) {
  const accessQuery = useCurrentPlatformAccess();

  if (accessQuery.isLoading) return <PageLoader />;
  const isOwner = (accessQuery.data?.roles ?? []).some((role) => role.code === PLATFORM_OWNER_ROLE);
  return isOwner ? <>{children}</> : <NotFound />;
}
