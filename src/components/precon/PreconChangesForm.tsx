"use client";
/**
 * The choice of the deck to compare with the sealed list, and the comparison
 * (I-17 requirement 2.1). The sections are the deck comparison's own.
 *
 * @module precon/PreconChangesForm
 */
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ComparisonCardSections } from "@/components/deck/ComparisonCardSections";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { fetchDeck } from "@/lib/db/deck-api";
import type { DeckCardComparison } from "@/lib/deck/comparison";
import type { PreconDeckRow } from "@/lib/precon/precon-deck";
import { changesFromSealed, isSealedList } from "@/lib/precon/sealed-diff";

/** One of the player's decks. */
interface DeckChoice {
  readonly id: string;
  readonly name: string;
}

/** A deck compared with the sealed list. */
interface DeckChanges {
  /** The deck's name when it was compared. */
  readonly name: string;
  readonly cards: DeckCardComparison;
}

interface PreconChangesFormProps {
  /** At least one deck. A single one is chosen already. */
  readonly decks: readonly DeckChoice[];
  readonly sealed: readonly PreconDeckRow[];
}

/** Compares the chosen deck on a press; another choice clears the answer. */
export function PreconChangesForm({ decks, sealed }: PreconChangesFormProps) {
  const t = useTranslations("precon.changes");
  const [firstDeck, ...others] = decks;
  const [chosenId, setChosenId] = useState(
    others.length === 0 ? firstDeck.id : ""
  );
  const chosen = decks.find((deck) => deck.id === chosenId);
  const comparison = useMutation({
    mutationFn: async ({ id, name }: DeckChoice): Promise<DeckChanges> => ({
      name,
      cards: changesFromSealed(sealed, (await fetchDeck(id)).cards),
    }),
  });

  function compare(): void {
    if (chosen !== undefined && !comparison.isPending)
      comparison.mutate(chosen);
  }

  return (
    <div className="mt-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <DeckSelect
          decks={decks}
          chosenId={chosenId}
          onChoose={(id) => {
            setChosenId(id);
            comparison.reset();
          }}
        />
        <Button
          variant="secondary"
          disabled={chosen === undefined}
          aria-disabled={comparison.isPending}
          onClick={compare}
          className={TOUCH_MIN_HEIGHT}
        >
          {t("compare")}
        </Button>
      </div>
      <Changes changes={comparison.data} isComparing={comparison.isPending} />
      {comparison.isError && (
        <ErrorLine className="mt-4 text-sm">{t("failed")}</ErrorLine>
      )}
    </div>
  );
}

interface DeckSelectProps {
  readonly decks: readonly DeckChoice[];
  /** Empty while the player has several decks and chose none. */
  readonly chosenId: string;
  readonly onChoose: (id: string) => void;
}

function DeckSelect({ decks, chosenId, onChoose }: DeckSelectProps) {
  const t = useTranslations("precon.changes");
  return (
    <label className="grid min-w-0 gap-1 text-xs text-[var(--text-secondary)]">
      {t("yourDeck")}
      <select
        value={chosenId}
        onChange={(event) => onChoose(event.target.value)}
        className={cn(
          "w-full min-w-0 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text-primary)] sm:w-72",
          TOUCH_MIN_HEIGHT
        )}
      >
        {(decks.length > 1 || chosenId === "") && (
          <option value="">{t("choose")}</option>
        )}
        {decks.map((deck) => (
          <option key={deck.id} value={deck.id}>
            {deck.name}
          </option>
        ))}
      </select>
    </label>
  );
}

interface ChangesProps {
  /** Absent until a deck was compared. */
  readonly changes: DeckChanges | undefined;
  readonly isComparing: boolean;
}

/** The outcome in one announced line, then the cards when there is a change. */
function Changes({ changes, isComparing }: ChangesProps) {
  const t = useTranslations("precon.changes");
  const isSame = changes !== undefined && isSealedList(changes.cards);

  function statusText(): string {
    if (isComparing) return t("comparing");
    if (changes === undefined) return "";
    return t(isSame ? "same" : "resultOf", { deck: changes.name });
  }

  return (
    <>
      <output className="mt-5 block text-sm font-medium break-words text-[var(--text-primary)]">
        {statusText()}
      </output>
      {changes !== undefined && !isSame && (
        // Named itself: a browser computes no name from an <output> it is pointed at.
        <section
          aria-label={t("resultOf", { deck: changes.name })}
          className="mt-4"
        >
          <ComparisonCardSections
            cards={changes.cards}
            labels={{
              onlyFirst: t("removed"),
              onlySecond: t("added"),
              copyOnlyFirst: t("copyRemoved"),
              copyOnlySecond: t("copyAdded"),
            }}
          />
        </section>
      )}
    </>
  );
}
