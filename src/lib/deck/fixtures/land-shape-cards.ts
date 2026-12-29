/**
 * Cards that tell a land from a spell that can be a land, for the tests of the one land
 * definition (I-58 requirement 2.7) and of the readers that call it: the stats, the playtest's
 * opening hand and the Mana base check.
 *
 * The Scryfall fields are copied from Scryfall's `/cards/collection` answer of 2026-12-04
 * (https://api.scryfall.com/cards/collection), trimmed to what a deck row keeps. Each card
 * reaches a test in the two shapes a deck holds it: `addedRow`, as the builder makes it when the
 * player adds the card (`makeDeckCard`, layout and faces kept), and `savedRow`, as it comes back
 * from a saved deck (`apiCardToDeckCard`), which has no layout and only the stored columns.
 *
 * @module deck/fixtures/land-shape-cards
 */
import type { ApiDeckCard } from "@/lib/db/deck-api";
import { apiCardToDeckCard, makeDeckCard } from "@/lib/deck/store-factories";
import type { DeckCard } from "@/lib/deck/types";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** A modal double-faced card (CR 712.3), mythic, whose back is a land. */
export const SHATTERSKULL_SMASHING: ScryfallCard = {
  id: "00000000-0000-4000-8000-000000000101",
  name: "Shatterskull Smashing // Shatterskull, the Hammer Pass",
  layout: "modal_dfc",
  rarity: "mythic",
  type_line: "Sorcery // Land",
  cmc: 2,
  color_identity: ["R"],
  card_faces: [
    {
      name: "Shatterskull Smashing",
      mana_cost: "{X}{R}{R}",
      type_line: "Sorcery",
      oracle_text:
        "Shatterskull Smashing deals X damage divided as you choose among up to two target creatures and/or planeswalkers. If X is 6 or more, Shatterskull Smashing deals twice X damage divided as you choose among them instead.",
    },
    {
      name: "Shatterskull, the Hammer Pass",
      mana_cost: "",
      type_line: "Land",
      oracle_text:
        "As this land enters, you may pay 3 life. If you don't, it enters tapped.\n{T}: Add {R}.",
    },
  ],
};

/** A modal double-faced card (CR 712.3), uncommon, whose back is a land. */
export const KAZUULS_FURY: ScryfallCard = {
  id: "00000000-0000-4000-8000-000000000102",
  name: "Kazuul's Fury // Kazuul's Cliffs",
  layout: "modal_dfc",
  rarity: "uncommon",
  type_line: "Instant // Land",
  cmc: 3,
  color_identity: ["R"],
  card_faces: [
    {
      name: "Kazuul's Fury",
      mana_cost: "{2}{R}",
      type_line: "Instant",
      oracle_text:
        "As an additional cost to cast this spell, sacrifice a creature.\nKazuul's Fury deals damage equal to the sacrificed creature's power to any target.",
    },
    {
      name: "Kazuul's Cliffs",
      mana_cost: "",
      type_line: "Land",
      oracle_text: "This land enters tapped.\n{T}: Add {R}.",
    },
  ],
};

/** A nonmodal double-faced card (CR 712.2) that transforms into a land. */
export const TREASURE_MAP: ScryfallCard = {
  id: "00000000-0000-4000-8000-000000000103",
  name: "Treasure Map // Treasure Cove",
  layout: "transform",
  rarity: "rare",
  type_line: "Artifact // Land",
  cmc: 2,
  color_identity: [],
  card_faces: [
    {
      name: "Treasure Map",
      mana_cost: "{2}",
      type_line: "Artifact",
      oracle_text:
        '{1}, {T}: Scry 1. Put a landmark counter on this artifact. Then if there are three or more landmark counters on it, remove those counters, transform this artifact, and create three Treasure tokens. (They\'re artifacts with "{T}, Sacrifice this token: Add one mana of any color.")',
    },
    {
      name: "Treasure Cove",
      mana_cost: "",
      type_line: "Land",
      oracle_text:
        "(Transforms from Treasure Map.)\n{T}: Add {C}.\n{T}, Sacrifice a Treasure: Draw a card.",
    },
  ],
};

/** A modal double-faced card (CR 712.3) with no land face. */
export const VALKI_GOD_OF_LIES: ScryfallCard = {
  id: "00000000-0000-4000-8000-000000000104",
  name: "Valki, God of Lies // Tibalt, Cosmic Impostor",
  layout: "modal_dfc",
  rarity: "mythic",
  type_line: "Legendary Creature — God // Legendary Planeswalker — Tibalt",
  cmc: 2,
  color_identity: ["B", "R"],
  card_faces: [
    {
      name: "Valki, God of Lies",
      mana_cost: "{1}{B}",
      type_line: "Legendary Creature — God",
      oracle_text:
        "When Valki enters, each opponent reveals their hand. For each opponent, exile a creature card they revealed this way until Valki leaves the battlefield.\n{X}: Choose a creature card exiled with Valki with mana value X. Valki becomes a copy of that card.",
    },
    {
      name: "Tibalt, Cosmic Impostor",
      mana_cost: "{5}{B}{R}",
      type_line: "Legendary Planeswalker — Tibalt",
      oracle_text:
        'As Tibalt enters, you get an emblem with "You may play cards exiled with Tibalt, Cosmic Impostor, and you may spend mana as though it were mana of any color to cast those spells."\n+2: Exile the top card of each player\'s library.\n−3: Exile target artifact or creature.\n−8: Exile all graveyards. Add {R}{R}{R}.',
    },
  ],
};

/** A modal double-faced card (CR 712.3) with a land on each face. */
export const BRIGHTCLIMB_PATHWAY: ScryfallCard = {
  id: "00000000-0000-4000-8000-000000000105",
  name: "Brightclimb Pathway // Grimclimb Pathway",
  layout: "modal_dfc",
  rarity: "rare",
  type_line: "Land // Land",
  cmc: 0,
  color_identity: ["B", "W"],
  card_faces: [
    {
      name: "Brightclimb Pathway",
      mana_cost: "",
      type_line: "Land",
      oracle_text: "{T}: Add {W}.",
    },
    {
      name: "Grimclimb Pathway",
      mana_cost: "",
      type_line: "Land",
      oracle_text: "{T}: Add {B}.",
    },
  ],
};

/**
 * A reversible card (Scryfall layout `reversible_card`): the same land on both faces, with two
 * arts. Scryfall sends no card-level `type_line` or `oracle_text` for this layout
 * (`scryfall/schema.ts`). This fixture's empty `type_line` stands for a row saved before
 * 2026-12-20, when the cards route stored the missing type line as `""` (`db/deck-api.ts`).
 */
export const COMMAND_TOWER_REVERSIBLE: ScryfallCard = {
  id: "00000000-0000-4000-8000-000000000109",
  name: "Command Tower // Command Tower",
  layout: "reversible_card",
  type_line: "",
  cmc: 0,
  color_identity: [],
  card_faces: [
    {
      name: "Command Tower",
      mana_cost: "",
      type_line: "Land",
      oracle_text:
        "{T}: Add one mana of any color in your commander's color identity.",
    },
    {
      name: "Command Tower",
      mana_cost: "",
      type_line: "Land",
      oracle_text:
        "{T}: Add one mana of any color in your commander's color identity.",
    },
  ],
};

/** A basic land (CR 205.4c). */
export const FOREST: ScryfallCard = {
  id: "00000000-0000-4000-8000-000000000106",
  name: "Forest",
  layout: "normal",
  rarity: "common",
  type_line: "Basic Land — Forest",
  oracle_text: "({T}: Add {G}.)",
  cmc: 0,
  color_identity: ["G"],
};

/** A nonbasic land. */
export const EVOLVING_WILDS: ScryfallCard = {
  id: "00000000-0000-4000-8000-000000000107",
  name: "Evolving Wilds",
  layout: "normal",
  rarity: "common",
  type_line: "Land",
  oracle_text:
    "{T}, Sacrifice this land: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.",
  cmc: 0,
  color_identity: [],
};

/**
 * The card as the builder holds it right after the player adds it: Scryfall's layout and both
 * faces kept (`makeDeckCard`).
 *
 * @param card - the Scryfall card
 * @param overrides - row fields this test sets, such as the category the player filed it under
 */
export function addedRow(
  card: ScryfallCard,
  overrides: Partial<DeckCard> = {}
): DeckCard {
  return { ...makeDeckCard(card), ...overrides };
}

/**
 * The same card read back from a saved deck (`apiCardToDeckCard`): the database keeps the row's
 * columns only, so the layout is gone, and a double-faced card's faces are rebuilt from the stored
 * `Front // Back` fields.
 *
 * @param card - the Scryfall card the player added
 * @param overrides - row fields this test sets, such as the category the player filed it under
 */
export function savedRow(
  card: ScryfallCard,
  overrides: Partial<DeckCard> = {}
): DeckCard {
  const added = addedRow(card, overrides);
  const stored: ApiDeckCard = {
    id: `row-${card.id}`,
    deckId: "deck-1",
    scryfallId: card.id,
    name: added.name,
    manaCost: added.manaCost,
    cmc: added.cmc,
    typeLine: added.typeLine,
    oracleText: added.oracleText,
    colorIdentity: added.colorIdentity,
    isGameChanger: added.isGameChanger,
    isBanned: added.isBanned,
    price: added.price,
    priceEur: added.priceEur,
    imageUri: added.imageUri,
    artCropUri: added.artCropUri,
    category: added.category,
    quantity: added.quantity,
    zone: added.zone,
    isCommander: false,
    isPartner: false,
  };
  return apiCardToDeckCard(stored);
}
