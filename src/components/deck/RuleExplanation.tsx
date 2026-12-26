"use client";
/**
 * One authored explanation of a rule and where it comes from (I-27 slices 2 to 5): the numbers of
 * the Comprehensive Rules with their edition, Wizards' banned list with the day it last changed, or
 * Wizards' dated text on the brackets.
 *
 * Deck building (ui), loaded by `WarningWhy` on the first press. Its links open the site's own
 * rules pages, or Wizards' page, in a new tab, so the deck stays where it is.
 *
 * @module deck/RuleExplanation
 */
import type { ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { OutboundLink } from "@/components/ui/OutboundLink";
import { Link } from "@/i18n/navigation";
import type { ExplainedRule } from "@/lib/deck/explained-rules";
import type { DeckFormat } from "@/lib/deck/formats";
import {
  explanationSource,
  explanationText,
  RULES_READ_ON,
  type ExplanationSource,
  type ExplanationTexts,
} from "@/lib/deck/rule-explanations";
import { ruleHref } from "@/modules/rules-reference";

interface RuleExplanationProps {
  readonly rule: ExplainedRule;
  readonly format: DeckFormat;
  /** The texts of the page's language. */
  readonly texts: ExplanationTexts;
}

/** The text and its source; nothing when either was not written for this rule and format. */
export function RuleExplanation({ rule, format, texts }: RuleExplanationProps) {
  const text = explanationText(texts, format, rule);
  const source = explanationSource(format, rule);
  if (text === null || source === null) return null;
  return (
    <div className="max-w-[64ch] space-y-1 leading-5">
      <p className="text-[var(--text-primary)]">{text}</p>
      <SourceLine source={source} />
    </div>
  );
}

function SourceLine({ source }: { readonly source: ExplanationSource }) {
  const t = useTranslations("deck.ruleWhy");
  const tAudit = useTranslations("deck.bracketAudit.floors");
  const day = useCalendarDay();
  switch (source.kind) {
    case "comprehensiveRules":
      return (
        <div className="flex flex-wrap items-center gap-x-3">
          {source.rules.map((rule) => (
            <SourceLink key={rule} href={ruleHref(rule)}>
              {t("rule", { rule })}
            </SourceLink>
          ))}
          <span>{t("edition", { date: day(RULES_READ_ON) })}</span>
        </div>
      );
    case "commanderBanList":
      return (
        <SourceLink href={`/rules/changes/${source.changedOn}`}>
          {t("banList", { date: day(source.changedOn) })}
        </SourceLink>
      );
    case "bracketText":
      return (
        <OutboundLink href={source.url} className={SOURCE_LINK_CLASS}>
          <NewTabLabel>
            {tAudit("source", { date: day(source.date) })}
          </NewTabLabel>
        </OutboundLink>
      );
    default: {
      const unreachable: never = source;
      return unreachable;
    }
  }
}

const SOURCE_LINK_CLASS =
  "inline-flex items-center underline underline-offset-2 hover:text-[var(--text-primary)] max-lg:min-h-11 [@media(pointer:coarse)]:min-h-11";

/** A link to a rules page of the site, in a new tab; the rules file is large, so no prefetch. */
function SourceLink({
  href,
  children,
}: {
  readonly href: string;
  readonly children: ReactNode;
}) {
  return (
    <Link
      href={href}
      target="_blank"
      prefetch={false}
      className={SOURCE_LINK_CLASS}
    >
      <NewTabLabel>{children}</NewTabLabel>
    </Link>
  );
}

/** A link's words, then for a screen reader that it opens a new tab. */
function NewTabLabel({ children }: { readonly children: ReactNode }) {
  const t = useTranslations("deck.ruleWhy");
  return (
    <span>
      {children} <span className="sr-only">{t("opensInNewTab")}</span>
    </span>
  );
}

/** Writes a `YYYY-MM-DD` day in the page's language, whatever the reader's time zone. */
function useCalendarDay(): (day: string) => string {
  const formatter = useFormatter();
  return (day) =>
    formatter.dateTime(new Date(day), { dateStyle: "long", timeZone: "UTC" });
}
