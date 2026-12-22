/**
 * The deck the landing page shows: a real, legal Commander deck led by Atraxa,
 * Grand Unifier, as the builder lists it. The page draws every figure (the
 * counts, the curve, the average) from this list, so none of them can drift
 * from the cards beside it.
 *
 * Landing (shell). Pure data and functions; only the server renders it, so the
 * list does not ship in the page's JavaScript. The hero's hand has its own,
 * shorter list: `opening-hand.ts`.
 *
 * @module landing/sample-deck
 */

/** The card types the sheet groups by, in the builder's order. */
export type SampleDeckGroupKey =
  | "creatures"
  | "planeswalkers"
  | "instants"
  | "sorceries"
  | "artifacts"
  | "enchantments"
  | "lands";

/** One line of the sheet. */
export interface SampleDeckCard {
  readonly name: string;
  /** As Scryfall writes it, `{1}{G}`; empty for a land. */
  readonly manaCost: string;
  /** Above one for basic lands only (CR 903.5b). */
  readonly quantity: number;
}

export interface SampleDeckGroup {
  readonly key: SampleDeckGroupKey;
  readonly cards: readonly SampleDeckCard[];
}

function card(name: string, manaCost = "", quantity = 1): SampleDeckCard {
  return { name, manaCost, quantity };
}

/** The commander, listed apart from the ninety-nine. */
export const SAMPLE_COMMANDER = {
  id: "4a1f905f-1d55-4d02-9d24-e58070793d3f",
  name: "Atraxa, Grand Unifier",
  colors: ["W", "U", "B", "G"],
} as const;

/** The ninety-nine, by type, cheapest first. */
export const SAMPLE_DECK: readonly SampleDeckGroup[] = [
  {
    key: "creatures",
    cards: [
      card("Birds of Paradise", "{G}"),
      card("Delighted Halfling", "{G}"),
      card("Elvish Mystic", "{G}"),
      card("Esper Sentinel", "{W}"),
      card("Fyndhorn Elves", "{G}"),
      card("Llanowar Elves", "{G}"),
      card("Blood Artist", "{1}{B}"),
      card("Bloom Tender", "{1}{G}"),
      card("Grand Abolisher", "{W}{W}"),
      card("Ornithopter of Paradise", "{2}"),
      card("Sakura-Tribe Elder", "{1}{G}"),
      card("Zulaport Cutthroat", "{1}{B}"),
      card("Eternal Witness", "{1}{G}{G}"),
      card("Foundry Inspector", "{3}"),
      card("Morbid Opportunist", "{2}{B}"),
      card("Scute Swarm", "{2}{G}"),
      card("Tireless Provisioner", "{2}{G}"),
      card("Archmage Emeritus", "{2}{U}{U}"),
      card("Beast Whisperer", "{2}{G}{G}"),
      card("Mirkwood Bats", "{3}{B}"),
      card("Pitiless Plunderer", "{3}{B}"),
      card("Roaming Throne", "{4}"),
      card("Solemn Simulacrum", "{4}"),
      card("Gray Merchant of Asphodel", "{3}{B}{B}"),
    ],
  },
  {
    key: "planeswalkers",
    cards: [
      card("Elspeth, Storm Slayer", "{3}{W}{W}"),
      card("Elspeth, Sun's Champion", "{4}{W}{W}"),
      card("Liliana, Dreadhorde General", "{4}{B}{B}"),
    ],
  },
  {
    key: "instants",
    cards: [
      card("An Offer You Can't Refuse", "{U}"),
      card("Dark Ritual", "{B}"),
      card("Path to Exile", "{W}"),
      card("Swords to Plowshares", "{W}"),
      card("Arcane Denial", "{1}{U}"),
      card("Counterspell", "{U}{U}"),
      card("Cyclonic Rift", "{1}{U}"),
      card("Heroic Intervention", "{1}{G}"),
      card("Negate", "{1}{U}"),
      card("Beast Within", "{2}{G}"),
    ],
  },
  {
    key: "sorceries",
    cards: [
      card("Reanimate", "{B}"),
      card("Farseek", "{1}{G}"),
      card("Nature's Lore", "{1}{G}"),
      card("Rampant Growth", "{1}{G}"),
      card("Three Visits", "{1}{G}"),
      card("Cultivate", "{2}{G}"),
      card("Kodama's Reach", "{2}{G}"),
    ],
  },
  {
    key: "artifacts",
    cards: [
      card("Skullclamp", "{1}"),
      card("Sol Ring", "{1}"),
      card("Arcane Signet", "{2}"),
      card("Fellwar Stone", "{2}"),
      card("Lightning Greaves", "{2}"),
      card("Mind Stone", "{2}"),
      card("Swiftfoot Boots", "{2}"),
      card("Thought Vessel", "{2}"),
      card("Chromatic Lantern", "{3}"),
      card("Commander's Sphere", "{3}"),
    ],
  },
  {
    key: "enchantments",
    cards: [
      card("Mystic Remora", "{U}"),
      card("Black Market Connections", "{2}{B}"),
      card("Garruk's Uprising", "{2}{G}"),
      card("Phyrexian Arena", "{1}{B}{B}"),
      card("Propaganda", "{2}{U}"),
      card("Rhystic Study", "{2}{U}"),
      card("Smothering Tithe", "{3}{W}"),
    ],
  },
  {
    key: "lands",
    cards: [
      card("Bloodstained Mire"),
      card("Bojuka Bog"),
      card("Command Tower"),
      card("Evolving Wilds"),
      card("Exotic Orchard"),
      card("Fabled Passage"),
      card("Flooded Strand"),
      card("Forest", "", 5),
      card("Island", "", 5),
      card("Misty Rainforest"),
      card("Myriad Landscape"),
      card("Path of Ancestry"),
      card("Plains", "", 4),
      card("Polluted Delta"),
      card("Reliquary Tower"),
      card("Rogue's Passage"),
      card("Swamp", "", 5),
      card("Terramorphic Expanse"),
      card("Urza's Saga"),
      card("Verdant Catacombs"),
      card("Watery Grave"),
      card("Windswept Heath"),
      card("Wooded Foothills"),
    ],
  },
];

/** How many cards a group holds, copies counted. */
export function groupCount(group: SampleDeckGroup): number {
  return group.cards.reduce((sum, { quantity }) => sum + quantity, 0);
}

/**
 * The mana value of a cost (CR 202.3): generic symbols add their number, every
 * other symbol adds one. The list holds no {X}, which would add zero.
 */
export function manaValueOf(manaCost: string): number {
  return manaCost
    .split(/[{}]/)
    .filter(Boolean)
    .reduce((sum, symbol) => {
      const generic = Number(symbol);
      return sum + (Number.isNaN(generic) ? 1 : generic);
    }, 0);
}

/** One bar of the curve: how many nonland cards have this mana value. */
export interface CurveStep {
  readonly manaValue: number;
  readonly count: number;
}

/** The mana curve of the nonland cards, one step per mana value from 1 up. */
export function sampleCurve(
  deck: readonly SampleDeckGroup[] = SAMPLE_DECK
): readonly CurveStep[] {
  const counts = new Map<number, number>();
  for (const group of deck) {
    if (group.key === "lands") continue;
    for (const { manaCost, quantity } of group.cards) {
      const manaValue = manaValueOf(manaCost);
      counts.set(manaValue, (counts.get(manaValue) ?? 0) + quantity);
    }
  }
  return Array.from({ length: Math.max(...counts.keys()) }, (_, index) => ({
    manaValue: index + 1,
    count: counts.get(index + 1) ?? 0,
  }));
}
