"use client";
/**
 * The next deck's place at the end of the My Decks grid, the size of a deck's
 * art: a press creates a deck.
 *
 * Deck building (ui). Not responsible for creating it: the page does.
 *
 * @module deck/NewDeckTile
 */
import { Loader2, Plus } from "lucide-react";
import { useTranslations } from "next-intl";

interface NewDeckTileProps {
  /** Whether a deck is being created: the tile then waits. */
  readonly isCreating: boolean;
  readonly onCreate: () => void;
}

/** The dashed tile, named "New Deck". */
export function NewDeckTile({ isCreating, onCreate }: NewDeckTileProps) {
  const t = useTranslations("deck");
  return (
    <button
      type="button"
      onClick={onCreate}
      disabled={isCreating}
      className="flex aspect-[11/8] items-center justify-center gap-2 rounded-[var(--lumen-radius-lg)] border border-dashed border-[var(--border)] text-sm font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--text-secondary)] hover:bg-[var(--surface)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {isCreating ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <Plus className="h-4 w-4" aria-hidden="true" />
      )}
      {t("home.newDeck")}
    </button>
  );
}
