"use client";

/**
 * The validator's verdict on a generated deck (I-02 slice 3).
 *
 * Passed, corrected and rejected are words, not colours. The correction
 * count, or the rejection, is the first thing in the section (requirement
 * 2.3). A corrected list reuses the correction lines; a rejection lists the
 * rules and offers no deck, because none was saved. Each rule arrives as a
 * code and is worded here in the player's language; a card name in it is a
 * value next-intl inserts as text, never as markup.
 *
 * @module deck/BuildVerdictPanel
 */
import type { ComponentProps } from "react";
import { useFormatter, useTranslations } from "next-intl";
import type { ShownBuildVerdict } from "@/lib/ai/build-verdict";
import {
  rejectionRuleMessageKey,
  type RejectionRule,
} from "@/lib/ai/rejection-rule-code";
import { GeneratedDeckCorrections } from "./GeneratedDeckCorrections";
import { releaseDayText } from "./release-day-text";

type DeckCorrection = ComponentProps<
  typeof GeneratedDeckCorrections
>["corrections"][number];

type Translate = ReturnType<typeof useTranslations>;
type Format = ReturnType<typeof useFormatter>;

/** One rule in the player's language. */
function ruleText(t: Translate, format: Format, rule: RejectionRule): string {
  const key = rejectionRuleMessageKey(rule.code);
  if (rule.code === "preview") {
    const { card, releasesOn } = rule.params;
    return t(key, { card, date: releaseDayText(format, releasesOn) });
  }
  return t(key, rule.params);
}

/**
 * The lines of a rejection, each keyed by its code and its rank among the
 * rules of that code, since the check can name one rule several times.
 */
function rejectionLines(
  t: Translate,
  format: Format,
  rules: readonly RejectionRule[]
): readonly { readonly key: string; readonly text: string }[] {
  if (rules.length === 0) {
    return [{ key: "no-rule", text: t("wizard.verdictNoRule") }];
  }
  const rankByCode = new Map<string, number>();
  return rules.map((rule) => {
    const rank = rankByCode.get(rule.code) ?? 0;
    rankByCode.set(rule.code, rank + 1);
    return { key: `${rule.code}-${rank}`, text: ruleText(t, format, rule) };
  });
}

interface BuildVerdictPanelProps {
  readonly verdict: ShownBuildVerdict<DeckCorrection>;
  /** Opens the saved deck. Absent when the verdict is rejected. */
  readonly onOpenDeck?: () => void;
}

/**
 * Renders one generated-deck verdict.
 *
 * @param props - the verdict, and the control that opens a saved deck
 */
export function BuildVerdictPanel({
  verdict,
  onOpenDeck,
}: BuildVerdictPanelProps) {
  const t = useTranslations("deck");
  const format = useFormatter();

  if (verdict.status === "corrected") {
    return (
      <div className="flex flex-col gap-3 w-full">
        <p className="text-center text-sm font-semibold text-[var(--text-primary)]">
          {t("wizard.verdictCorrected")}
        </p>
        <GeneratedDeckCorrections
          corrections={verdict.corrections}
          onOpenDeck={onOpenDeck}
        />
      </div>
    );
  }

  if (verdict.status === "passed") {
    return (
      <section
        aria-labelledby="build-verdict-passed-title"
        className="flex flex-col gap-4 w-full max-w-md mx-auto"
      >
        <h2
          id="build-verdict-passed-title"
          className="text-xl font-bold text-[var(--text-primary)] text-center"
        >
          {t("wizard.verdictPassedTitle")}
        </h2>
        <p className="text-sm text-[var(--text-secondary)] text-center">
          {t("wizard.verdictPassedDetail")}
        </p>
        {onOpenDeck && (
          <button
            type="button"
            onClick={onOpenDeck}
            className="self-center px-5 py-2.5 rounded-xl text-sm font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)]"
          >
            {t("wizard.openDeck")}
          </button>
        )}
      </section>
    );
  }

  const lines = rejectionLines(t, format, verdict.rules);
  return (
    <section
      aria-labelledby="build-verdict-rejected-title"
      className="flex flex-col gap-4 w-full max-w-md mx-auto"
    >
      <h2
        id="build-verdict-rejected-title"
        className="text-xl font-bold text-[var(--text-primary)] text-center"
      >
        {t("wizard.verdictRejectedTitle")}
      </h2>
      <p className="text-sm text-[var(--text-secondary)] text-center">
        {t("wizard.verdictRejectedDetail")}
      </p>
      <ul className="flex flex-col gap-2 text-sm text-[var(--text-primary)]">
        {lines.map(({ key, text }) => (
          <li
            key={key}
            className="px-3 py-2 rounded-lg border border-[var(--line)]"
          >
            {text}
          </li>
        ))}
      </ul>
    </section>
  );
}
