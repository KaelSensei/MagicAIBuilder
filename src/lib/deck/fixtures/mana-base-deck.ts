/**
 * One Commander deck with known mana base numbers, for the tests of the Mana base check (I-58
 * slice 3) and of the stats section that shows it.
 *
 * Its 99 hold 33 Forests, Evolving Wilds, Shatterskull Smashing (a spell that can be a land) and
 * six cheap pieces Deck Lab's rules classify as ramp or draw: Sol Ring, Arcane Signet and Mind
 * Stone (mana rocks), Llanowar Elves (a mana dork), Rampant Growth (land ramp) and Brainstorm (a
 * cantrip). Cultivate is ramp at mana value 3, so it is not cheap. The commander is Omnath,
 * Locus of Mana; the card fields are Scryfall's `/cards/collection` answer of 2026-12-04, trimmed.
 *
 * @module deck/fixtures/mana-base-deck
 */
import type { Deck } from "@/lib/deck/types";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aDeck } from "@/test/builders/deck";

import {
  addedRow,
  EVOLVING_WILDS,
  FOREST,
  SHATTERSKULL_SMASHING,
} from "./land-shape-cards";

/** A Scryfall card with the fields Deck Lab's rules read. */
function scryfallCard(
  card: Pick<
    ScryfallCard,
    "name" | "type_line" | "mana_cost" | "cmc" | "oracle_text" | "color_identity"
  >
): ScryfallCard {
  return { id: `scry-${card.name}`, layout: "normal", ...card };
}

export const SOL_RING = scryfallCard({
  name: "Sol Ring",
  type_line: "Artifact",
  mana_cost: "{1}",
  cmc: 1,
  oracle_text: "{T}: Add {C}{C}.",
  color_identity: [],
});

export const ARCANE_SIGNET = scryfallCard({
  name: "Arcane Signet",
  type_line: "Artifact",
  mana_cost: "{2}",
  cmc: 2,
  oracle_text:
    "{T}: Add one mana of any color in your commander's color identity.",
  color_identity: [],
});

export const MIND_STONE = scryfallCard({
  name: "Mind Stone",
  type_line: "Artifact",
  mana_cost: "{2}",
  cmc: 2,
  oracle_text: "{T}: Add {C}.\n{1}, {T}, Sacrifice this artifact: Draw a card.",
  color_identity: [],
});

export const LLANOWAR_ELVES = scryfallCard({
  name: "Llanowar Elves",
  type_line: "Creature — Elf Druid",
  mana_cost: "{G}",
  cmc: 1,
  oracle_text: "{T}: Add {G}.",
  color_identity: ["G"],
});

export const RAMPANT_GROWTH = scryfallCard({
  name: "Rampant Growth",
  type_line: "Sorcery",
  mana_cost: "{1}{G}",
  cmc: 2,
  oracle_text:
    "Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.",
  color_identity: ["G"],
});

export const BRAINSTORM = scryfallCard({
  name: "Brainstorm",
  type_line: "Instant",
  mana_cost: "{U}",
  cmc: 1,
  oracle_text:
    "Draw three cards, then put two cards from your hand on top of your library in any order.",
  color_identity: ["U"],
});

export const CULTIVATE = scryfallCard({
  name: "Cultivate",
  type_line: "Sorcery",
  mana_cost: "{2}{G}",
  cmc: 3,
  oracle_text:
    "Search your library for up to two basic land cards, reveal those cards, put one onto the battlefield tapped and the other into your hand, then shuffle.",
  color_identity: ["G"],
});

export const OMNATH_LOCUS_OF_MANA = scryfallCard({
  name: "Omnath, Locus of Mana",
  type_line: "Legendary Creature — Elemental",
  mana_cost: "{2}{G}",
  cmc: 3,
  oracle_text:
    "Green mana doesn't empty from your mana pool as steps and phases end.\nOmnath gets +1/+1 for each unspent green mana you have.",
  color_identity: ["G"],
});

/**
 * The deck: 33 Forests, Evolving Wilds, Shatterskull Smashing, the six cheap pieces and
 * Cultivate in the main deck, Omnath in the command zone, and a Sol Ring in Considering that no
 * figure may count.
 *
 * @param overrides - deck fields a test sets, such as its format or target bracket
 */
export function aManaBaseDeck(overrides: Partial<Deck> = {}): Deck {
  return aDeck({
    commander: addedRow(OMNATH_LOCUS_OF_MANA, { category: "commander" }),
    cards: [
      addedRow(FOREST, { id: "row-forest", quantity: 33 }),
      addedRow(EVOLVING_WILDS, { id: "row-wilds" }),
      addedRow(SHATTERSKULL_SMASHING, { id: "row-shatterskull" }),
      addedRow(SOL_RING, { id: "row-sol-ring" }),
      addedRow(ARCANE_SIGNET, { id: "row-signet" }),
      addedRow(MIND_STONE, { id: "row-mind-stone" }),
      addedRow(LLANOWAR_ELVES, { id: "row-elves" }),
      addedRow(RAMPANT_GROWTH, { id: "row-growth" }),
      addedRow(BRAINSTORM, { id: "row-brainstorm" }),
      addedRow(CULTIVATE, { id: "row-cultivate" }),
      addedRow(SOL_RING, { id: "row-considering", zone: "maybeboard" }),
    ],
    ...overrides,
  });
}
