"use client";
/**
 * The AI suggestions panel's priority filter: All, High, Med or Low, one of
 * them chosen, to keep only the suggestions of that priority.
 *
 * Deck-building context, AI copilot surface. It is the shared segmented
 * control (design audit S3), so the chosen priority says it is pressed through
 * `aria-pressed` (WCAG 2.2 SC 4.1.2) and is raised and outlined rather than
 * marked by colour alone, as I-04 AC-04-08 asks; each option is a 28 px
 * target. The hand-made chips it replaced exposed no state, marked the chosen
 * one by colour only, and were under 24 px.
 *
 * @module deck/SuggestionPriorityControl
 */
import { useMemo } from "react";
import { useTranslations } from "next-intl";

import {
  SegmentedControl,
  type SegmentedOption,
} from "@/components/ui/SegmentedControl";
import type { SuggestionPriorityFilter } from "@/lib/ai/suggestion-review";

/** Each priority with the `deck` catalogue key of its label, in display order. */
const PRIORITY_LABEL_KEYS: readonly (readonly [
  SuggestionPriorityFilter,
  string,
])[] = [
  ["all", "ai.priorityAll"],
  ["high", "ai.priorityHigh"],
  ["medium", "ai.priorityMedium"],
  ["low", "ai.priorityLow"],
];

/** What the priority filter shows and does. */
export interface SuggestionPriorityControlProps {
  /** The chosen priority; `all` keeps every suggestion. */
  readonly value: SuggestionPriorityFilter;
  /** Called with the pressed priority, the chosen one included. */
  readonly onChange: (priority: SuggestionPriorityFilter) => void;
}

/**
 * The priority filter, a group named in the player's language
 * (`deck.ai.priorityFilterLabel`, I-04 AC-04-07).
 *
 * @param props - the chosen priority and the change handler; see
 *   {@link SuggestionPriorityControlProps}
 * @returns the segmented control of the four priorities
 */
export function SuggestionPriorityControl({
  value,
  onChange,
}: SuggestionPriorityControlProps) {
  const t = useTranslations("deck");
  const options = useMemo<readonly SegmentedOption<SuggestionPriorityFilter>[]>(
    () =>
      PRIORITY_LABEL_KEYS.map(([priority, labelKey]) => ({
        value: priority,
        label: t(labelKey),
      })),
    [t]
  );

  return (
    <SegmentedControl
      aria-label={t("ai.priorityFilterLabel")}
      options={options}
      value={value}
      onChange={onChange}
    />
  );
}
