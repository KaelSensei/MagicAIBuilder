"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ManaSymbol } from "@/components/card/ManaSymbol";
import type { ComparisonColor } from "@/lib/deck/comparison-color-filter";
import { COLOR_SYMBOLS } from "@/lib/mana/colors";

interface ComparisonColorFilterProps {
  /** The colours the sections are narrowed to; none means every card shows. */
  readonly chosen: readonly ComparisonColor[];
  readonly onChange: (chosen: readonly ComparisonColor[]) => void;
  /** The cards the filter hides, said on screen while a colour is chosen. */
  readonly hiddenCount: number;
}

/**
 * The colours the deck comparison can be narrowed to (I-08, US-08-14-01). Each
 * one is written as a word beside its mana symbol, so colour is not the only
 * signal (WCAG 2.2, 1.4.1). "All colors" clears the filter and stays in place,
 * so a press never takes the focused button away.
 */
export function ComparisonColorFilter({
  chosen,
  onChange,
  hiddenCount,
}: ComparisonColorFilterProps) {
  const t = useTranslations("deck.comparison");
  const colorNames = useTranslations("deck.stats.color");

  return (
    <fieldset
      aria-label={t("colorFilter")}
      className="flex min-w-0 flex-wrap items-center gap-1.5"
    >
      <FilterToggle pressed={chosen.length === 0} onPress={() => onChange([])}>
        {t("allColors")}
      </FilterToggle>
      {COLOR_SYMBOLS.map((color) => (
        <FilterToggle
          key={color}
          pressed={chosen.includes(color)}
          onPress={() =>
            onChange(
              chosen.includes(color)
                ? chosen.filter((other) => other !== color)
                : [...chosen, color]
            )
          }
        >
          <span aria-hidden="true" className="inline-flex">
            <ManaSymbol token={{ kind: "color", color }} />
          </span>
          {colorNames(color)}
        </FilterToggle>
      ))}
      <output className="text-xs text-[var(--text-secondary)]">
        {chosen.length > 0 && t("hiddenByFilter", { count: hiddenCount })}
      </output>
    </fieldset>
  );
}

function FilterToggle({
  pressed,
  onPress,
  children,
}: {
  readonly pressed: boolean;
  readonly onPress: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onPress}
      className="inline-flex min-h-7 items-center gap-1.5 rounded-md border border-[var(--border)] px-2 py-1 text-xs text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] aria-pressed:border-[var(--accent)] aria-pressed:text-[var(--text-primary)]"
    >
      {children}
    </button>
  );
}
