"use client";

import { useTranslations } from "next-intl";
import { ReportProblemLink } from "@/components/bug-report/ReportProblemLink";
import { OutboundLink } from "@/components/ui/OutboundLink";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { Link } from "@/i18n/navigation";
import { GLOSSARY_PATH } from "@/lib/glossary/term";
import { METHODS_PATH } from "@/lib/methods/method";
import { KeyboardShortcutsModalSlot } from "./KeyboardShortcutsModalSlot";
import { KeyboardShortcutsTrigger } from "./KeyboardShortcutsTrigger";

const LINK_TAG = {
  link: (chunks: React.ReactNode) => (
    <OutboundLink
      href="https://company.wizards.com/"
      className="underline hover:text-[var(--text-primary)] transition-colors"
    >
      {chunks}
    </OutboundLink>
  ),
};

/**
 * Legal footer, at the bottom of the deck library, with the way to the release
 * notes (I-52 slice 6), to the glossary (I-64 slice 2), to the methods (I-34
 * slice 3), to the report form (I-52 slice 3) and to the keyboard shortcuts. At
 * the end of a scroll it is the screen's bottom edge, so it pads by the bottom
 * safe-area inset and its last line stays above the home indicator (I-40
 * requirement 2.1).
 */
export function Footer() {
  const t = useTranslations("common");
  const whatsNew = useTranslations("whatsNew");
  const glossary = useTranslations("glossary");
  const methods = useTranslations("methods");
  const problemReport = useTranslations("problemReport");

  return (
    <footer className="border-t border-[var(--line)] bg-[var(--surface)] px-6 pt-6 safe-pb-6 mt-auto">
      <div className="max-w-4xl mx-auto space-y-3 text-xs text-[var(--text-secondary)] leading-relaxed">
        <p>{t("footer.wizardsTrademarks")}</p>
        <p>{t.rich("footer.notAffiliated", LINK_TAG)}</p>
        <p>{t("footer.scryfallDisclaimer")}</p>
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <Link
            href="/whats-new"
            className={`inline-flex min-h-6 items-center underline hover:text-[var(--text-primary)] transition-colors ${TOUCH_MIN_HEIGHT}`}
          >
            {whatsNew("title")}
          </Link>
          <Link
            href={GLOSSARY_PATH}
            className={`inline-flex min-h-6 items-center underline hover:text-[var(--text-primary)] transition-colors ${TOUCH_MIN_HEIGHT}`}
          >
            {glossary("title")}
          </Link>
          <Link
            href={METHODS_PATH}
            className={`inline-flex min-h-6 items-center underline hover:text-[var(--text-primary)] transition-colors ${TOUCH_MIN_HEIGHT}`}
          >
            {methods("link")}
          </Link>
          <ReportProblemLink
            className={`inline-flex min-h-6 items-center underline hover:text-[var(--text-primary)] transition-colors ${TOUCH_MIN_HEIGHT}`}
          >
            {problemReport("title")}
          </ReportProblemLink>
          <KeyboardShortcutsTrigger className={TOUCH_MIN_HEIGHT} />
          <KeyboardShortcutsModalSlot />
        </div>
      </div>
    </footer>
  );
}
