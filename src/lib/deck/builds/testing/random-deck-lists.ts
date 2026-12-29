/**
 * Decks with builds drawn from a seed, for the tests of what must hold whatever the cards are.
 *
 * Deck building, test kit. The same seed gives the same deck, so a failure can be run again.
 *
 * @module deck/builds/testing/random-deck-lists
 */
import {
  buildCardOf,
  buildListOf,
  changesBetween,
  type BuildCard,
} from "@/lib/deck/builds/build-rows";
import {
  buildView,
  cardsOfView,
  mainLines,
} from "@/lib/deck/builds/build-view";
import type { DeckLists } from "@/lib/deck/builds/main-move";
import type {
  NewDeckCard,
  StoredDeckCard,
} from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { compareCodeUnits } from "@/lib/text/code-unit-order";

/** Numbers from 0 to 1, always the same for one seed (Mulberry32). */
function drawsOf(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const NAMES = ["Forest", "Island", "Opt", "Shock", "Sol Ring", "Swamp"];
const LEADERS = ["Kraum", "Tymna", "Thrasios"];
const ZONES = ["main", "sideboard", "maybeboard"];
const ROLES = [
  { slot: "commander", isCommander: true, isPartner: false },
  { slot: "partner", isCommander: true, isPartner: true },
  { slot: "companion", isCommander: false, isPartner: false },
] as const;

/** A deck of a few cards, some in several zones and some in two printings. */
function randomCards(draw: () => number): readonly NewDeckCard[] {
  const pick = <Item>(items: readonly Item[]): Item =>
    items[Math.floor(draw() * items.length)];
  const lines = NAMES.flatMap((name) =>
    ZONES.flatMap((zone) =>
      ["a", "b"].flatMap((printing) =>
        draw() < 0.35
          ? [
              newDeckCard(name, {
                zone,
                quantity: 1 + Math.floor(draw() * 4),
                scryfallId: `${name}-${printing}`,
                typeLine: "Basic Land",
              }),
            ]
          : []
      )
    )
  );
  const slots = ROLES.flatMap(({ slot, isCommander, isPartner }) =>
    draw() < 0.6
      ? [
          newDeckCard(pick(LEADERS), {
            isCommander,
            isPartner,
            category: slot,
            scryfallId: `${slot}-${pick(["a", "b"])}`,
          }),
        ]
      : []
  );
  return [...slots, ...lines];
}

/** Rows as the deck stores them; one in two has a note. */
export const storedRows = (
  cards: readonly NewDeckCard[]
): readonly StoredDeckCard[] =>
  cards.map((card, index) => ({
    notes: index % 2 === 0 ? `Note ${index}` : null,
    ...card,
    id: `row-${index}`,
    deckId: "deck-1",
  }));

/** @returns a deck and three builds of it, each a list of its own */
export function randomDeckLists(seed: number): {
  readonly rows: readonly StoredDeckCard[];
  readonly lists: DeckLists;
} {
  const draw = drawsOf(seed);
  const rows = storedRows(randomCards(draw));
  const main = rows.map(buildCardOf);
  const builds = ["One", "Two", "Three"].map((name, index) => ({
    id: `build-${index + 1}`,
    name,
    changes: changesBetween(main, randomCards(draw).map(buildCardOf)),
  }));
  return { rows, lists: { format: "commander", main, builds } };
}

/**
 * What a list holds, whatever the order of its lines. A line has one printing (I-55 1.3): copies in
 * several read as copies of the first.
 */
export const listInWords = (cards: readonly BuildCard[]): readonly string[] => [
  ...Object.entries(buildListOf(cards).commandZone).map(
    ([slot, name]) => `${slot}: ${name}`
  ),
  ...[...mainLines(cards).values()]
    .map(
      ({ quantity, name, zone, scryfallId }) =>
        `${quantity} ${name} (${scryfallId}) in ${zone}`
    )
    .toSorted(compareCodeUnits),
];

/** What each build of the deck holds, by its name. */
export const everyList = ({
  main,
  builds,
}: Pick<DeckLists, "main" | "builds">): ReadonlyMap<
  string,
  readonly string[]
> =>
  new Map(
    builds.map(({ name, changes }) => [
      name,
      listInWords(cardsOfView(buildView({ main, changes }))),
    ])
  );
