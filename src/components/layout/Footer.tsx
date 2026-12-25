"use client";

import { useTranslations } from "next-intl";
import { OutboundLink } from "@/components/ui/OutboundLink";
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
 * Legal footer, at the bottom of the deck library. At the end of a scroll it
 * is the screen's bottom edge, so it pads by the bottom safe-area inset and its
 * last line stays above the home indicator (I-40 requirement 2.1).
 */
export function Footer() {
  const t = useTranslations("common");

  return (
    <footer className="border-t border-[var(--line)] bg-[var(--surface)] px-6 pt-6 safe-pb-6 mt-auto">
      <div className="max-w-4xl mx-auto space-y-3 text-xs text-[var(--text-secondary)] leading-relaxed">
        <p>{t("footer.wizardsTrademarks")}</p>
        <p>{t.rich("footer.notAffiliated", LINK_TAG)}</p>
        <p>{t("footer.scryfallDisclaimer")}</p>
        <div className="flex items-center justify-end">
          <KeyboardShortcutsTrigger />
          <KeyboardShortcutsModalSlot />
        </div>
      </div>
    </footer>
  );
}
