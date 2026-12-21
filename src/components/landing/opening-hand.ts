/**
 * The hero's opening hands: seven cards from the deck the page shows.
 *
 * Landing (shell), read by the client component `OpeningHand`. A short list on
 * purpose: it ships in the page's JavaScript, unlike `sample-deck.ts`. Its
 * share of lands (8 in 20) follows the deck's (38 in 99), so the hands it
 * deals look like the deck's own.
 *
 * @module landing/opening-hand
 */

/** A card the hero can deal. */
export interface HandCard {
  /** Scryfall id of the printing shown. */
  readonly id: string;
  readonly name: string;
  /** `null` for a land, which has no mana cost and stays out of the average. */
  readonly manaValue: number | null;
}

/** Cards in an opening hand (CR 103.5). */
export const HAND_SIZE = 7;

const LANDS: readonly HandCard[] = [
  {
    id: "8f85e12c-196b-4459-b81f-0c9c854e9f57",
    name: "Flooded Strand",
    manaValue: null,
  },
  {
    id: "88231c0d-0cc8-44ec-bf95-81d1710ac141",
    name: "Misty Rainforest",
    manaValue: null,
  },
  {
    id: "1ac6cb62-45da-4e9a-84c6-09e6eacf0664",
    name: "Command Tower",
    manaValue: null,
  },
  {
    id: "94c229ea-90da-4aa0-bfda-b162fb3b5b8b",
    name: "Verdant Catacombs",
    manaValue: null,
  },
  {
    id: "b1aaa7b0-1cac-4a92-b880-7ef1ac00618f",
    name: "Path of Ancestry",
    manaValue: null,
  },
  {
    id: "d11c5fe0-1528-4c94-a8cc-42bcab9d7487",
    name: "Exotic Orchard",
    manaValue: null,
  },
  {
    id: "55b5b094-9d2d-4d96-b90c-78fecdae725a",
    name: "Bojuka Bog",
    manaValue: null,
  },
  {
    id: "c1e0f201-42cb-46a1-901a-65bb4fc18f6c",
    name: "Urza's Saga",
    manaValue: null,
  },
];

const SPELLS: readonly HandCard[] = [
  {
    id: "8ee443cc-e17a-493b-9c93-1f9e141a30e4",
    name: "Sol Ring",
    manaValue: 1,
  },
  {
    id: "dfb7c4b9-f2f4-4d4e-baf2-86551c8150fe",
    name: "Cyclonic Rift",
    manaValue: 2,
  },
  {
    id: "39704000-65d3-4d39-849e-a3b617376bbc",
    name: "Eternal Witness",
    manaValue: 3,
  },
  {
    id: "73a065e3-b530-4e62-ab3c-4f6f908184ec",
    name: "Elspeth, Storm Slayer",
    manaValue: 5,
  },
  {
    id: "f7e12477-d59f-442b-a678-1be746d0b7be",
    name: "Swords to Plowshares",
    manaValue: 1,
  },
  {
    id: "4f616706-ec97-4923-bb1e-11a69fbaa1f8",
    name: "Counterspell",
    manaValue: 2,
  },
  {
    id: "c6b6117c-faab-4bbb-b851-07bd8061ef03",
    name: "Arcane Signet",
    manaValue: 2,
  },
  {
    id: "e32c67d1-187f-40df-b3b3-6036f5c92834",
    name: "Heroic Intervention",
    manaValue: 2,
  },
  {
    id: "ba86688d-18f0-4b5c-a797-42bf125a6c9f",
    name: "Bloom Tender",
    manaValue: 2,
  },
  {
    id: "9f37c5b6-a59c-45cd-9a99-e9357fe9ea1b",
    name: "Rhystic Study",
    manaValue: 3,
  },
  {
    id: "16debeb1-fb2b-4172-b6da-726416d4fb38",
    name: "Foundry Inspector",
    manaValue: 3,
  },
  {
    id: "861b5889-0183-4bee-afeb-a4b2aa700a8e",
    name: "Smothering Tithe",
    manaValue: 4,
  },
];

/** Every card the hero can deal. */
export const HAND_POOL: readonly HandCard[] = [...LANDS, ...SPELLS];

/** The hand the server renders: a keep, with three lands and a play per turn. */
export const FIRST_HAND: readonly HandCard[] = [
  ...LANDS.slice(0, 3),
  ...SPELLS.slice(0, 4),
];

/** Lands first, then spells by mana value, as a player sorts a hand. */
function byLandThenManaValue(a: HandCard, b: HandCard): number {
  return (a.manaValue ?? -1) - (b.manaValue ?? -1);
}

/**
 * Deals seven different cards from the pool, sorted as a player sorts a hand.
 *
 * @param random - returns a number in [0, 1), `Math.random` unless a test
 *   decides the shuffle
 */
export function dealHand(
  random: () => number = Math.random
): readonly HandCard[] {
  const pool = [...HAND_POOL];
  // Fisher-Yates, stopped once the seven cards of the hand are drawn.
  for (let i = 0; i < HAND_SIZE; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, HAND_SIZE).sort(byLandThenManaValue);
}

/** What a player counts first in a hand. */
export interface HandSummary {
  readonly lands: number;
  readonly spells: number;
  /** The spells' mean mana value; 0 for a hand of seven lands. */
  readonly averageManaValue: number;
}

/** Counts a hand's lands and spells, and averages the spells' mana value. */
export function summarizeHand(hand: readonly HandCard[]): HandSummary {
  let spells = 0;
  let total = 0;
  for (const { manaValue } of hand) {
    if (manaValue === null) continue;
    spells += 1;
    total += manaValue;
  }
  return {
    lands: hand.length - spells,
    spells,
    averageManaValue: spells === 0 ? 0 : total / spells,
  };
}
