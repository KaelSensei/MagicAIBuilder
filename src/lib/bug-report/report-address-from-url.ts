/**
 * The report form's address from the browser's own, for the page shown when
 * the whole layout fails: it has no router and no locale to ask.
 *
 * @module bug-report/report-address-from-url
 */
import { routing, SUPPORTED_LOCALES } from "@/i18n/routing";
import { stripLocalePrefix } from "@/lib/auth/public-paths";
import { localePath } from "@/lib/seo/alternates";
import { reportAddress, type ReportOrigin } from "./report-address";

/**
 * The form in the language of the address, about the page the address names.
 *
 * @param pathname - `window.location.pathname`, with its locale
 */
export function reportAddressFromUrl(
  pathname: string,
  codes: Omit<ReportOrigin, "path">
): string {
  const prefix = pathname.split("/")[1];
  const locale =
    SUPPORTED_LOCALES.find((served) => served === prefix) ??
    routing.defaultLocale;
  return localePath(
    locale,
    reportAddress({ path: stripLocalePrefix(pathname), ...codes })
  );
}
