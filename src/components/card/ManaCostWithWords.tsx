"use client";
/**
 * A mana cost as symbols, and in words for a screen reader, which would
 * otherwise read the braces Scryfall writes.
 *
 * Card catalog (ui), shared by the deck's Table view and the Theme panel's
 * on-theme alternatives. The words are `useManaCostWords`'s.
 *
 * @module components/card/ManaCostWithWords
 */
import { ManaCostDisplay } from "@/components/card/ManaSymbol";
import { useManaCostWords } from "@/hooks/useManaCostWords";

/**
 * The cost, or nothing for a card without one, such as a land.
 *
 * @param props.manaCost - the cost as Scryfall writes it, `{2}{W/U}{B}`
 */
export function ManaCostWithWords({ manaCost }: { readonly manaCost: string }) {
  const inWords = useManaCostWords();
  if (!manaCost) return null;
  return (
    // `relative` holds the words, so they never widen what the cost sits in.
    <span className="relative">
      <span aria-hidden="true" className="flex">
        <ManaCostDisplay manaCost={manaCost} />
      </span>
      <span className="sr-only">{inWords(manaCost)}</span>
    </span>
  );
}
