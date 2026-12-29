"use client";
/**
 * What the short marks of My Decks mean, said once under the decks: the "B3"
 * tag and its ⚙ (`LibraryBracketTag`), and the builds' estimates
 * (`DeckBuildsLine`).
 *
 * Deck building (ui). The words were in hover titles, which touch and keyboard
 * never show (I-64 requirement 4.5).
 *
 * @module deck/DeckLibraryNotes
 */
import { useTranslations } from "next-intl";
import { libraryBracket } from "@/lib/deck/library-bracket";
import type { Deck } from "@/lib/deck/types";

/** @param props.decks - the decks on screen: a mark none of them has is not explained */
export function DeckLibraryNotes({
  decks,
}: {
  readonly decks: readonly Deck[];
}) {
  const t = useTranslations("deck.home.notes");
  const brackets = decks.map(libraryBracket);
  const notes = [
    brackets.some((bracket) => bracket && !bracket.setByHand) && t("target"),
    brackets.some((bracket) => bracket?.setByHand) && t("setByHand"),
    decks.some((deck) => deck.builds?.brackets) && t("builds"),
  ].filter((note) => note !== false);
  if (notes.length === 0) return null;

  return (
    <div className="mt-6 space-y-1 text-xs text-[var(--text-secondary)]">
      {notes.map((note) => (
        <p key={note}>{note}</p>
      ))}
    </div>
  );
}
