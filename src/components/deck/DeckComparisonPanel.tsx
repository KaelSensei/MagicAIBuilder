"use client";
/**
 * Compares two decks of a list, card by card and by profile (I-08).
 *
 * Deck analysis (ui): the player's own decks on "My decks", public ones in the community pages.
 *
 * @module deck/DeckComparisonPanel
 */
import { useTranslations } from "next-intl";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { ArrowLeftRight, Loader2 } from "lucide-react";
import { fetchDeck } from "@/lib/db/deck-api";
import { BuildPicker, DeckPicker } from "./ComparisonPickers";
import { DeckComparisonResults } from "./DeckComparisonResults";
import {
  useDeckComparison,
  type LoadComparedDeck,
} from "./use-deck-comparison";

export interface DeckOption {
  readonly id: string;
  readonly name: string;
}

interface DeckComparisonPanelProps {
  readonly decks: readonly DeckOption[];
  readonly loadDeck?: LoadComparedDeck;
}

/** The player's own deck, on its main build: its builds are compared in the builder. */
const loadOwnDeck: LoadComparedDeck = async (id) => ({
  cards: (await fetchDeck(id)).cards,
});

/** The two pickers, the button and what the comparison found; nothing below two decks. */
export function DeckComparisonPanel({
  decks,
  loadDeck = loadOwnDeck,
}: DeckComparisonPanelProps) {
  const t = useTranslations("deck.comparison");
  const {
    sides: [first, second],
    buildsOf,
    comparison,
    isLoading,
    hasError,
    canCompare,
    chooseFirst,
    chooseSecond,
    compare,
  } = useDeckComparison(
    decks.map((deck) => deck.id),
    loadDeck
  );

  if (decks.length < 2) return null;

  return (
    <section aria-labelledby="deck-comparison-title">
      <h2
        id="deck-comparison-title"
        className="font-semibold text-[var(--text-primary)]"
      >
        {t("title")}
      </h2>
      <p className="mt-1 text-sm text-[var(--text-secondary)]">
        {t("description")}
      </p>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
        <DeckPicker
          label={t("firstDeck")}
          decks={decks}
          side={first}
          onChoose={chooseFirst}
        />
        <DeckPicker
          label={t("secondDeck")}
          decks={decks}
          side={second}
          onChoose={chooseSecond}
        />
        <button
          type="button"
          onClick={compare}
          disabled={isLoading || !canCompare}
          className={cn(
            "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--on-accent)] disabled:cursor-not-allowed disabled:opacity-50",
            TOUCH_MIN_HEIGHT
          )}
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
          ) : (
            <ArrowLeftRight className="h-4 w-4 shrink-0" />
          )}
          {t("compare")}
        </button>
      </div>
      <div className="mt-3 flex flex-col gap-3 empty:hidden sm:flex-row">
        <BuildPicker
          deckLabel={t("firstDeck")}
          builds={buildsOf(first.deckId)}
          side={first}
          onChoose={chooseFirst}
        />
        <BuildPicker
          deckLabel={t("secondDeck")}
          builds={buildsOf(second.deckId)}
          side={second}
          onChoose={chooseSecond}
        />
      </div>

      {hasError && <ErrorLine className="mt-4 text-sm">{t("error")}</ErrorLine>}
      {comparison && <DeckComparisonResults comparison={comparison} />}
    </section>
  );
}
