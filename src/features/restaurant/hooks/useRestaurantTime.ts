import { useCallback } from "react";
import { useI18n } from "../../../i18n/I18nContext";
import { useCompany } from "../../companies/context/CompanyContext";
import { useMyCompanies } from "../../companies/hooks/useCompanies";
import { DEFAULT_TIME_ZONE, formatRestaurantDateTime, fromDateTimeLocalValue, toDateTimeLocalValue } from "../utils/restaurantDateTime";

/** The current company's time zone (Asia/Riyadh until the company list has loaded), and restaurant time helpers bound to it. */
export function useRestaurantTime() {
  const { lang } = useI18n();
  const { currentCompanyId } = useCompany();
  const companiesQuery = useMyCompanies(Boolean(currentCompanyId));
  const timeZone = companiesQuery.data?.find((company) => company.companyId === currentCompanyId)?.timeZone || DEFAULT_TIME_ZONE;

  const format = useCallback((isoUtc: string | null | undefined) => formatRestaurantDateTime(isoUtc, timeZone, lang), [timeZone, lang]);
  const toInput = useCallback((isoUtc: string) => toDateTimeLocalValue(isoUtc, timeZone), [timeZone]);
  const fromInput = useCallback((value: string) => fromDateTimeLocalValue(value, timeZone), [timeZone]);

  return { timeZone, format, toInput, fromInput };
}
