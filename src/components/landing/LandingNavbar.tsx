"use client";

import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import { BrandMark } from "@/components/layout/BrandMark";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { TOUCH_BRAND_LINK } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";

/**
 * Landing navigation: the brand, the theme and the way in. A visitor gets
 * "Sign in" beside the guest deck; a signed-in player gets their decks.
 *
 * With the cover viewport the bar pads by the top safe-area inset (I-40
 * requirement 2.1); it is in the flow, so the body's padding keeps it clear of
 * the side insets.
 *
 * @returns the landing bar
 */
export function LandingNavbar() {
  const t = useTranslations("landing");
  const { status } = useSession();
  const isLoggedIn = status === "authenticated";

  return (
    <nav
      className="mx-auto flex max-w-[82rem] items-center justify-between gap-3 px-4 safe-pt-3 pb-3 md:px-8"
      aria-label={t("navbar.ariaLabel")}
    >
      <Link
        href="#top"
        aria-label="MagicAIBuilder"
        className={cn(
          "flex items-center gap-2.5 rounded-[var(--lumen-radius-sm)] text-[var(--text-primary)]",
          TOUCH_BRAND_LINK
        )}
      >
        <BrandMark className="h-6 w-6" />
        {/* Below `sm` the wordmark is not drawn, so the bar keeps one row at
            360 px (I-117 requirement 2.3); the link's label names the site. */}
        <span className="hidden text-[0.9375rem] font-semibold tracking-tight sm:inline">
          MagicAIBuilder
        </span>
      </Link>
      <ul className="flex items-center gap-1 sm:gap-2">
        <li>
          <ThemeToggle />
        </li>
        {isLoggedIn ? (
          <li>
            <ButtonLink href="/decks">{t("navbar.myDecks")}</ButtonLink>
          </li>
        ) : (
          <>
            <li>
              <ButtonLink href="/auth/signin" variant="ghost">
                {t("navbar.signIn")}
              </ButtonLink>
            </li>
            {/* On a phone the page's first section, just below, starts it. */}
            <li className="max-sm:hidden">
              <ButtonLink href="/builder/guest">
                {t("navbar.guestDeck")}
              </ButtonLink>
            </li>
          </>
        )}
      </ul>
    </nav>
  );
}
