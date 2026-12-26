"use client";
/**
 * The "Why?" beside a deck warning (I-27 slice 3): a disclosure that explains, in its place, the
 * rule of the game behind the warning.
 *
 * Deck building (ui), in the builder's first load through the bracket panel, so it holds the button
 * only: the explanation's text, sources and code arrive on the first press, in the page's language
 * alone (`perf-budgets.json`). A class of warning or a format with no authored explanation gets no
 * button (`ruleToExplain`).
 *
 * @module deck/WarningWhy
 */
import { useId, useState } from "react";
import { hasLocale, useLocale, useTranslations } from "next-intl";
import { focusRingClassName } from "@/components/ui/focus";
import { OnDemandFailure } from "@/components/ui/OnDemandFailure";
import { cn } from "@/components/ui/utils";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { SUPPORTED_LOCALES, type SupportedLocale } from "@/i18n/routing";
import { onDemandPart, type OnDemandPart } from "@/lib/async/on-demand-part";
import {
  ruleToExplain,
  type ExplainedRule,
  type WarningClass,
} from "@/lib/deck/explained-rules";
import type { DeckFormat } from "@/lib/deck/formats";
import type { ExplanationTexts } from "@/lib/deck/rule-explanations";
import type { RuleExplanation } from "./RuleExplanation";

/** What a first press loads: the explanation's component and one language's texts. */
export interface ExplanationCode {
  readonly RuleExplanation: typeof RuleExplanation;
  readonly texts: ExplanationTexts;
}

/** The code and the texts of one language, each in a chunk of its own. */
function explanationCodeWith(
  importTexts: () => Promise<{ readonly default: ExplanationTexts }>
): OnDemandPart<ExplanationCode> {
  return onDemandPart("RuleExplanation", async () => {
    const [{ RuleExplanation }, { default: texts }] = await Promise.all([
      import("./RuleExplanation"),
      importTexts(),
    ]);
    return { RuleExplanation, texts };
  });
}

/** One entry per served language: a new one needs texts a person has reviewed. */
const CODE_IN: Readonly<
  Record<SupportedLocale, OnDemandPart<ExplanationCode>>
> = {
  en: explanationCodeWith(() => import("@/messages/en/rule-explanations.json")),
  fr: explanationCodeWith(() => import("@/messages/fr/rule-explanations.json")),
};

interface WarningWhyProps {
  /** The class of the warning it stands beside. */
  readonly warning: WarningClass;
  /** The format whose rules the warning applies. */
  readonly format: DeckFormat;
  /** The code: the page's language, unless a test passes code it controls. */
  readonly code?: OnDemandPart<ExplanationCode>;
}

/**
 * The button and, under it, the explanation it opens; nothing when there is none to give.
 *
 * It renders a button and a block, so its place is after the warning's words: in a line of text,
 * or in a wrapping flex row, where the block takes a line of its own.
 */
export function WarningWhy({ warning, format, code }: WarningWhyProps) {
  const locale = useLocale();
  const rule = ruleToExplain(warning, format);
  const pageCode = hasLocale(SUPPORTED_LOCALES, locale)
    ? CODE_IN[locale]
    : null;
  const usedCode = code ?? pageCode;
  if (rule === null || usedCode === null) return null;
  return <RuleDisclosure rule={rule} format={format} code={usedCode} />;
}

interface ExplainedRuleProps {
  readonly rule: ExplainedRule;
  readonly format: DeckFormat;
  readonly code: OnDemandPart<ExplanationCode>;
}

/**
 * The disclosure (WAI-ARIA APG, https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/, read
 * 2026-11-12), 44 px on a small screen and for a finger (I-117 requirement 6.1). Focus stays on
 * the button.
 */
function RuleDisclosure({ rule, format, code }: ExplainedRuleProps) {
  const t = useTranslations("deck.ruleWhy");
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();
  return (
    <>
      {/* Parts the button from the warning's last word. */}{" "}
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen((open) => !open)}
        className={cn(
          focusRingClassName,
          "rounded text-xs font-normal whitespace-nowrap text-[var(--text-secondary)] underline underline-offset-2 hover:text-[var(--text-primary)] max-lg:min-h-11 max-lg:min-w-11 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
        )}
      >
        {t("open")} <span className="sr-only">{t(`about.${rule}`)}</span>
      </button>
      {/* Off: inside an alert, opening it would read the whole alert out again. */}
      <div
        id={panelId}
        hidden={!isOpen}
        aria-live="off"
        className="my-1 basis-full border-l-2 border-[var(--border)] pl-2.5 text-xs font-normal text-[var(--text-secondary)]"
      >
        {isOpen && (
          <LoadedExplanation rule={rule} format={format} code={code} />
        )}
      </div>
    </>
  );
}

/** The explanation once its code is there; until then, a sentence that says it is coming. */
function LoadedExplanation({ rule, format, code }: ExplainedRuleProps) {
  const t = useTranslations("deck.ruleWhy");
  const loaded = useOnDemandPart(code, true);
  if (loaded.status === "ready") {
    const { RuleExplanation: Explanation, texts } = loaded.value;
    return <Explanation rule={rule} format={format} texts={texts} />;
  }
  if (loaded.status === "failed") {
    return <OnDemandFailure onRetry={() => void code.load()} />;
  }
  return <output className="block">{t("loading")}</output>;
}
