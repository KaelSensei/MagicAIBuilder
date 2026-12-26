"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { ArrowLeftRight, Loader2 } from "lucide-react";
import { fetchDeck } from "@/lib/db/deck-api";
import {
  compareDeckCards,
  compareDeckProfiles,
  type DeckCardComparison,
  type DeckProfileComparison,
  type ComparableDeckProfileCard,
} from "@/lib/deck/comparison";
import { DeckComparisonResults } from "./DeckComparisonResults";

export interface DeckOption {
  readonly id: string;
  readonly name: string;
}

interface DeckComparisonPanelProps {
  readonly decks: readonly DeckOption[];
  readonly loadDeck?: (id: string) => Promise<{
    readonly cards: readonly ComparableDeckProfileCard[];
  }>;
}

interface DeckComparisonResult {
  readonly cards: DeckCardComparison;
  readonly profile: DeckProfileComparison;
}

export function DeckComparisonPanel({
  decks,
  loadDeck = fetchDeck,
}: DeckComparisonPanelProps) {
  const t = useTranslations("deck.comparison");
  const [leftId, setLeftId] = useState(decks[0]?.id ?? "");
  const [rightId, setRightId] = useState(decks[1]?.id ?? "");
  const [comparison, setComparison] = useState<DeckComparisonResult | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const requestId = useRef(0);

  async function handleCompare(): Promise<void> {
    if (!leftId || !rightId || leftId === rightId) return;
    const currentRequestId = ++requestId.current;
    setIsLoading(true);
    setHasError(false);
    try {
      const [left, right] = await Promise.all([
        loadDeck(leftId),
        loadDeck(rightId),
      ]);
      if (currentRequestId !== requestId.current) return;
      setComparison({
        cards: compareDeckCards(left.cards, right.cards),
        profile: compareDeckProfiles(left.cards, right.cards),
      });
    } catch {
      if (currentRequestId !== requestId.current) return;
      setHasError(true);
      setComparison(null);
    } finally {
      if (currentRequestId === requestId.current) setIsLoading(false);
    }
  }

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
        {([{ slot: "first", value: leftId }, { slot: "second", value: rightId }]).map(({ slot, value }) => (
          <label
            key={slot}
            className="grid min-w-0 gap-1 sm:flex-1 text-xs text-[var(--text-secondary)]"
          >
            {slot === "first" ? t("firstDeck") : t("secondDeck")}
            <select
              value={value}
              onChange={(event) => {
                requestId.current++;
                setComparison(null);
                setHasError(false);
                setIsLoading(false);
                if (slot === "first") {
                  setLeftId(event.target.value);
                } else {
                  setRightId(event.target.value);
                }
              }}
              className={cn(
                "w-full min-w-0 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text-primary)]",
                TOUCH_MIN_HEIGHT
              )}
            >
              {decks.map((deck) => (
                <option key={deck.id} value={deck.id}>
                  {deck.name}
                </option>
              ))}
            </select>
          </label>
        ))}
        <button
          type="button"
          onClick={handleCompare}
          disabled={isLoading || leftId === rightId}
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

      {hasError && (
        <ErrorLine className="mt-4 text-sm">
          {t("error")}
        </ErrorLine>
      )}
      {comparison && <DeckComparisonResults comparison={comparison} />}
    </section>
  );
}
