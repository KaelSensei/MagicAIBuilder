"use client";
/**
 * The ways from the offline page to the live site (I-19 requirement 2.3), each
 * said to need a connection. The worker sends a player here in place of the
 * page they asked for, and names that page in `from`.
 *
 * @module components/offline/OfflineLinks
 */
import { useLocale, useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useHasHydrated } from "@/hooks/useHasHydrated";
import { sanitizeCallbackUrl } from "@/lib/auth/callback-url";
import { localePath, servedLocaleFor } from "@/lib/seo/alternates";

/**
 * The page the player asked for, or null when they opened this one. It is a
 * path of this site whatever the address holds (`sanitizeCallbackUrl`).
 */
function useAskedPage(): string | null {
  // The page is rendered once for everyone: only the browser knows its address.
  const hasHydrated = useHasHydrated();
  if (!hasHydrated) return null;
  const from = new URLSearchParams(window.location.search).get("from");
  return from === null ? null : sanitizeCallbackUrl(from);
}

/** The links: the page asked for, if any, then the site. */
export function OfflineLinks() {
  const t = useTranslations("offline.page");
  const locale = servedLocaleFor(useLocale());
  const asked = useAskedPage();
  const look = cn(buttonVariants({ variant: "secondary" }), TOUCH_MIN_HEIGHT);

  return (
    <nav className="mt-4 flex flex-wrap items-center gap-2">
      {asked === null ? null : (
        <a href={asked} className={look}>
          {t("retryPage")}
        </a>
      )}
      <a href={localePath(locale, "/decks")} className={look}>
        {t("openSite")}
      </a>
    </nav>
  );
}

/** Says that the page asked for could not be opened; nothing otherwise. */
export function AskedPageNotice() {
  const t = useTranslations("offline.page");
  return useAskedPage() === null ? null : (
    <p className="mb-4 text-[var(--text-secondary)]">{t("asked")}</p>
  );
}
