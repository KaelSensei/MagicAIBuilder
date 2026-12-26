import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { ReportProblemLink } from "@/components/bug-report/ReportProblemLink";
import { OutboundLink } from "@/components/ui/OutboundLink";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { GLOSSARY_PATH } from "@/lib/glossary/term";
import { METHODS_PATH } from "@/lib/methods/method";

/** The footer's text links: the Scryfall credit, the release notes, the glossary, the methods, the report form and the install help. */
const FOOTER_LINK_CLASS =
  "text-[var(--text-primary)] underline decoration-[var(--border)] underline-offset-4";

const DISCLAIMER_TAGS = {
  scryfall: (chunks: ReactNode) => (
    <OutboundLink href="https://scryfall.com" className={FOOTER_LINK_CLASS}>
      {chunks}
    </OutboundLink>
  ),
};

/**
 * Legal attribution for the public landing page, and the links to the release
 * notes (I-52 slice 6), to the glossary (I-64 slice 2), to the methods (I-34
 * slice 3), to the report form (I-52 slice 3) and to the install help: the landing page is the one place every visitor reaches without a
 * session (I-40 requirement 2.5). At the end of a scroll the footer is the
 * screen's bottom edge, so it pads by the bottom safe-area inset (requirement
 * 2.1).
 *
 * @returns the landing footer
 */
export function LandingFooter() {
  const t = useTranslations("landing");
  const whatsNew = useTranslations("whatsNew");
  const glossary = useTranslations("glossary");
  const methods = useTranslations("methods");
  const problemReport = useTranslations("problemReport");

  return (
    <footer className="border-t border-[var(--line)] px-4 pt-8 safe-pb-8 text-sm text-[var(--text-secondary)] md:px-8">
      <div className="mx-auto grid max-w-[78rem] gap-6 md:grid-cols-[auto_minmax(0,1fr)] md:gap-16">
        <div className="flex flex-col items-start gap-2">
          <p>{t("footer.copyright")}</p>
          <Link
            href="/whats-new"
            className={`${FOOTER_LINK_CLASS} [@media(pointer:coarse)]:inline-flex ${TOUCH_MIN_HEIGHT} items-center`}
          >
            {whatsNew("title")}
          </Link>
          <Link
            href={GLOSSARY_PATH}
            className={`${FOOTER_LINK_CLASS} [@media(pointer:coarse)]:inline-flex ${TOUCH_MIN_HEIGHT} items-center`}
          >
            {glossary("title")}
          </Link>
          <Link
            href={METHODS_PATH}
            className={`${FOOTER_LINK_CLASS} [@media(pointer:coarse)]:inline-flex ${TOUCH_MIN_HEIGHT} items-center`}
          >
            {methods("link")}
          </Link>
          <ReportProblemLink
            className={`${FOOTER_LINK_CLASS} [@media(pointer:coarse)]:inline-flex ${TOUCH_MIN_HEIGHT} items-center`}
          >
            {problemReport("title")}
          </ReportProblemLink>
          <Link
            href="/install"
            className={`${FOOTER_LINK_CLASS} [@media(pointer:coarse)]:inline-flex ${TOUCH_MIN_HEIGHT} items-center`}
          >
            {t("footer.installApp")}
          </Link>
        </div>
        <p className="max-w-[80ch] text-xs leading-5 md:justify-self-end">
          {t.rich("footer.disclaimer", DISCLAIMER_TAGS)}
        </p>
      </div>
    </footer>
  );
}
