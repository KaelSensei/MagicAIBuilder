"use client";
/**
 * Tells a screen reader how many cards, decks and commands answer the
 * quick-add line.
 *
 * Card catalog, quick add (I-37 slices 22 and 23). The focus stays in the field while
 * the list changes under it, so the count is announced; it is not drawn, as
 * the list shows it. The region is there before its text, or some screen
 * readers would not read the first one.
 *
 * @module search/QuickAddFoundLine
 */
import { useTranslations } from "next-intl";
import type { QuickAddPhase } from "@/components/search/QuickAddPhaseMessage";
import type { QuickAddOption } from "@/lib/search/quick-add-options";

interface QuickAddFoundLineProps {
  readonly phase: QuickAddPhase;
  readonly options: readonly QuickAddOption[];
}

/**
 * The polite count of the options.
 *
 * @param props - Where the card search stands, and the options listed
 * @returns The live region, empty until the card search has answered
 */
export function QuickAddFoundLine({ phase, options }: QuickAddFoundLineProps) {
  const t = useTranslations("search");
  const answered = phase === "results" || phase === "empty";
  const count = (kind: QuickAddOption["kind"]) =>
    options.filter((option) => option.kind === kind).length;
  return (
    <p aria-live="polite" className="sr-only">
      {answered &&
        t("quickAdd.found", {
          cards: count("card"),
          decks: count("deck"),
          commands: count("command"),
        })}
    </p>
  );
}
