import { useQuery } from "@tanstack/react-query";
import { getPlatformCompanies, PLATFORM_COMPANY_LIST_MAX_PAGE_SIZE } from "../../platform/api/platformApi";
import type { PlatformCompanyListItem } from "../../platform/types/platform.types";
import { listRegistrations } from "../../registrations/api/registrationsApi";
import type { RegistrationSummary } from "../../registrations/types/registration.types";
import { REGISTRATION_LIST_MAX_PAGE_SIZE } from "../../registrations/types/registration.types";

// The list endpoint has no total count, so this stops at the first short page; the cap only guards
// against a server that keeps returning full pages.
const MAX_REGISTRATION_PAGES = 50;

// Every company, for the pages that classify the whole customer base in the browser. No date filters:
// orders and sales use the backend's default 30-day window.
export function useAllPlatformCompanies() {
  return useQuery({
    queryKey: ["platform", "companies", "all"],
    queryFn: async () => {
      const companies: PlatformCompanyListItem[] = [];
      let pageNumber = 1;
      let totalPages = 1;
      do {
        const response = await getPlatformCompanies({ pageNumber, pageSize: PLATFORM_COMPANY_LIST_MAX_PAGE_SIZE });
        companies.push(...response.items);
        totalPages = response.totalPages;
        pageNumber += 1;
      } while (pageNumber <= totalPages);
      return companies;
    },
  });
}

// Initial registrations only: an Amendment comes from an existing customer, so it is not a sale.
export function useAllInitialRegistrations(enabled = true) {
  return useQuery({
    queryKey: ["registrations", "list", "all-initial"],
    enabled,
    queryFn: async () => {
      const registrations: RegistrationSummary[] = [];
      for (let page = 1; page <= MAX_REGISTRATION_PAGES; page += 1) {
        const rows = await listRegistrations({ kind: "Initial", page, pageSize: REGISTRATION_LIST_MAX_PAGE_SIZE });
        registrations.push(...rows);
        if (rows.length < REGISTRATION_LIST_MAX_PAGE_SIZE) break;
      }
      return registrations;
    },
  });
}
