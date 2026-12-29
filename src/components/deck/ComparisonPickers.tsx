"use client";
/**
 * The pickers of a deck comparison: the two decks and, for a deck known to show builds, which one.
 *
 * Deck analysis (ui), for `DeckComparisonPanel`.
 *
 * @module deck/ComparisonPickers
 */
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import type { ShownBuildChoice } from "@/lib/deck/builds/shown-build-head";
import type { ComparedSide } from "./use-deck-comparison";

interface PickerSelectProps {
  readonly label: string;
  readonly value: string;
  readonly onPick: (value: string) => void;
  readonly children: ReactNode;
}

function PickerSelect({ label, value, onPick, children }: PickerSelectProps) {
  return (
    <label className="grid min-w-0 gap-1 sm:flex-1 text-xs text-[var(--text-secondary)]">
      {label}
      <select
        value={value}
        onChange={(event) => onPick(event.target.value)}
        className={cn(
          "w-full min-w-0 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text-primary)]",
          TOUCH_MIN_HEIGHT
        )}
      >
        {children}
      </select>
    </label>
  );
}

interface DeckPickerProps {
  /** Which of the two decks it is, in words. */
  readonly label: string;
  readonly decks: readonly { readonly id: string; readonly name: string }[];
  readonly side: ComparedSide;
  readonly onChoose: (side: ComparedSide) => void;
}

/** The deck of one side; another deck starts on its main build. */
export function DeckPicker({ label, decks, side, onChoose }: DeckPickerProps) {
  return (
    <PickerSelect
      label={label}
      value={side.deckId}
      onPick={(deckId) => onChoose({ deckId, buildSlug: "" })}
    >
      {decks.map((deck) => (
        <option key={deck.id} value={deck.id}>
          {deck.name}
        </option>
      ))}
    </PickerSelect>
  );
}

interface BuildPickerProps extends Pick<DeckPickerProps, "side" | "onChoose"> {
  /** Which of the two decks it is about, in words. */
  readonly deckLabel: string;
  readonly builds: readonly ShownBuildChoice[];
}

/** The build of one side; nothing for a deck without a choice. */
export function BuildPicker({
  deckLabel,
  builds,
  side,
  onChoose,
}: BuildPickerProps) {
  const t = useTranslations("deck.comparison");
  if (builds.length === 0) return null;
  return (
    <PickerSelect
      label={t("build", { deck: deckLabel })}
      value={side.buildSlug}
      onPick={(buildSlug) => onChoose({ ...side, buildSlug })}
    >
      <option value="">{t("mainBuild")}</option>
      {builds.map((build) => (
        <option key={build.slug} value={build.slug}>
          {build.name}
        </option>
      ))}
    </PickerSelect>
  );
}
