"use client";
import { createContext, useCallback, useContext, type ReactNode } from "react";
import { useLocalizedDeckIndex } from "@/hooks/useLocalizedDeckIndex";
import type { CardFace, DeckCard } from "@/lib/deck/types";
import type { LocalizedCardText } from "@/lib/scryfall/localized";

const EMPTY_INDEX: ReadonlyMap<string, LocalizedCardText> = new Map();

const LocalizedDeckTextContext =
  createContext<ReadonlyMap<string, LocalizedCardText>>(EMPTY_INDEX);

interface LocalizedDeckTextProviderProps {
  /** English names of every card the subtree will render */
  readonly names: readonly string[];
  readonly children: ReactNode;
}

/**
 * Runs the localised batch once for a deck surface and hands the index down
 * to every row, so a hundred `CardListItem`s share five requests rather than
 * each owning a fetch. Rows rendered outside a provider see an empty index
 * and stay English — the fallback is the absence of the provider, not a
 * second code path.
 */
export function LocalizedDeckTextProvider({
  names,
  children,
}: LocalizedDeckTextProviderProps) {
  const index = useLocalizedDeckIndex(names);
  return (
    <LocalizedDeckTextContext.Provider value={index}>
      {children}
    </LocalizedDeckTextContext.Provider>
  );
}

/**
 * The display name for a card, translated when the nearest provider has a
 * printing for it. Display only — never write the result back into a deck.
 *
 * @param englishName - the card's oracle name as stored on the `DeckCard`
 * @returns the localised name, or `englishName` when none is known
 */
export function useLocalizedDeckName(englishName: string): string {
  return useLocalizedDeckText(englishName)?.name ?? englishName;
}

/**
 * The full localised entry for a card — name, type line, rules and the
 * printing's image — or null when the nearest provider has no translated
 * printing for it. Display only.
 *
 * @param englishName - the card's oracle name as stored on the `DeckCard`
 */
export function useLocalizedDeckText(englishName: string): LocalizedCardText | null {
  return useContext(LocalizedDeckTextContext).get(englishName) ?? null;
}

/**
 * Both faces of a double-faced card under the names its translated printing
 * gives them, for a surface that turns the card over. Display only. A face
 * without a translation keeps its English name.
 *
 * @param card - the deck's card, with the faces stored on it
 * @returns the front and the back, or undefined for a card with one face
 */
export function useLocalizedFaces({
  name,
  cardFaces,
}: Pick<DeckCard, "name" | "cardFaces">): [CardFace, CardFace] | undefined {
  const localized = useLocalizedDeckText(name);
  if (!cardFaces || !localized) return cardFaces;
  const [front, back] = cardFaces;
  return [
    { ...front, name: localized.name },
    { ...back, name: localized.backName ?? back.name },
  ];
}

/**
 * The localised entry of any card of the deck, for code that reads many cards
 * at once, such as the in-deck filter.
 *
 * @returns a function taking a card's English name and returning what
 *   {@link useLocalizedDeckText} does; the same function until the batch changes
 */
export function useLocalizedDeckLookup(): (
  englishName: string
) => LocalizedCardText | null {
  const index = useContext(LocalizedDeckTextContext);
  return useCallback(
    (englishName: string) => index.get(englishName) ?? null,
    [index]
  );
}

/** The two fields a card surface shows: what to call it and what to draw. */
export interface LocalizedCardView {
  readonly name: string;
  readonly imageUri: string;
}

/**
 * A localiser for components that render many cards in one `map` — hooks
 * cannot be called per item, so the lookup is returned as a function.
 *
 * @returns a function taking any card with an English `name` and `imageUri`
 *   and returning the translated pair, or the card's own values when the
 *   nearest provider has no printing for it
 */
export function useLocalizeDeckCard(): (card: LocalizedCardView) => LocalizedCardView {
  const index = useContext(LocalizedDeckTextContext);
  return useCallback(
    (card: LocalizedCardView): LocalizedCardView => {
      const entry = index.get(card.name);
      return entry ? { name: entry.name, imageUri: entry.imageUri } : card;
    },
    [index]
  );
}
