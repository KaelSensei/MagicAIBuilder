"use client";

import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { OutboundLink } from "@/components/ui/OutboundLink";

/** The footer's text links: the Scryfall credit and the install help. */
const FOOTER_LINK_CLASS =
  "font-medium text-[var(--accent-text)] underline decoration-[var(--accent-soft)] underline-offset-4";

const DISCLAIMER_TAGS = {
  scryfall: (chunks: ReactNode) => (
    <OutboundLink href="https://scryfall.com" className={FOOTER_LINK_CLASS}>
      {chunks}
    </OutboundLink>
  ),
};

/**
 * Legal attribution for the public landing page, and the link to the install
 * help: the landing page is the one place every visitor reaches without a
 * session (I-40 requirement 2.5). At the end of a scroll the footer is the
 * screen's bottom edge, so it pads by the bottom safe-area inset (requirement
 * 2.1).
 *
 * @returns the landing footer
 */
export function LandingFooter() {
  const t = useTranslations("landing");

  return (
    <footer className="border-t border-[var(--border)] px-4 pt-8 safe-pb-8 text-sm text-[var(--text-secondary)] md:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <Link
          href="#top"
          className="font-semibold text-[var(--text-primary)]"
        >
          MagicAIBuilder
        </Link>
        <Link href="/install" className={FOOTER_LINK_CLASS}>
          {t("footer.installApp")}
        </Link>
        <p>{t("footer.copyright")}</p>
      </div>
      <p className="mx-auto mt-4 max-w-6xl leading-7">{t.rich("footer.disclaimer", DISCLAIMER_TAGS)}</p>
    </footer>
  );
}
