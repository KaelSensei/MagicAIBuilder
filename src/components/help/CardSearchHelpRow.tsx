/**
 * "Help: {term}" above the cards, when what the player types where they search
 * for cards is a word the site explains (I-64 requirement 6.4).
 *
 * Site context, ui. The builder loads it on demand (`CardSearchHelpSlot`), and
 * it loads the index of the help search. The word is looked up in the browser:
 * the card search and its query know nothing of it.
 *
 * @module components/help/CardSearchHelpRow
 */
"use client";

import { CircleHelp } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { Link } from "@/i18n/navigation";
import { GLOSSARY_PATH } from "@/lib/glossary/term";
import { HELP_INDEX } from "@/lib/help/help-index";
import { termNamed } from "@/lib/help/term-named";
import { servedLocaleFor } from "@/lib/seo/alternates";

/** One link, or nothing. It opens a new tab, so the deck and the search stay. */
export function CardSearchHelpRow({ typed }: { readonly typed: string }) {
  const t = useTranslations();
  const index = useOnDemandPart(HELP_INDEX[servedLocaleFor(useLocale())], true);
  const term = index.status === "ready" ? termNamed(index.value, typed) : null;
  if (term === null) return null;

  return (
    <Link
      href={`${GLOSSARY_PATH}#${term.id}`}
      target="_blank"
      prefetch={false}
      className={cn(
        "flex min-h-8 items-center gap-2 border-b border-[var(--line)] px-3 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
        TOUCH_MIN_HEIGHT
      )}
    >
      <CircleHelp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 underline underline-offset-2">
        {t("help.link.label", { title: term.name })}{" "}
        <span className="sr-only">{t("deck.ruleWhy.opensInNewTab")}</span>
      </span>
    </Link>
  );
}
