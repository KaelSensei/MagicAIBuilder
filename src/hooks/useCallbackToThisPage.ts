"use client";
/**
 * The address a sign-in or sign-up brings the reader back to: the page they
 * are on, in its language.
 *
 * @module hooks/useCallbackToThisPage
 */
import { useLocale } from "next-intl";
import { getPathname, usePathname } from "@/i18n/navigation";
import { sanitizeCallbackUrl } from "@/lib/auth/callback-url";

/**
 * Returns the current page as a `callbackUrl` for `authPageHref`.
 *
 * The auth forms open the callback as a raw address, so it carries the
 * locale's prefix, which `usePathname` leaves out.
 */
export function useCallbackToThisPage(): string {
  return sanitizeCallbackUrl(
    getPathname({ href: usePathname(), locale: useLocale() })
  );
}
