/**
 * Builds a saved copy for a test: one deck of three cards, saved by `player-a`.
 *
 * @module offline/testing/offline-copy-builder
 */
import {
  OFFLINE_COPY_FORMAT,
  type OfflineCopy,
} from "@/lib/offline/copy-store";
import { offlineDeckOf } from "@/lib/offline/offline-deck";
import type { ApiDeck, ApiDeckCard } from "@/lib/db/deck-api";
import { emptyApiDeck } from "@/test/in-memory-deck-api";

/** When the built copy was saved. */
export const SAVED_AT = Date.UTC(2026, 11, 25, 14, 2);

const picture = (id: string, side = "front") =>
  `https://cards.scryfall.io/grid/${side}/${id[0]}/${id[1]}/${id}.webp`;

function row(
  name: string,
  id: string,
  overrides: Partial<ApiDeckCard>
): ApiDeckCard {
  return {
    id: `row-${id}`,
    deckId: "deck-1",
    scryfallId: id,
    name,
    manaCost: "",
    cmc: 0,
    typeLine: "",
    oracleText: "",
    colorIdentity: [],
    isGameChanger: false,
    isBanned: false,
    price: null,
    priceEur: null,
    imageUri: picture(id),
    artCropUri: "",
    category: "other",
    quantity: 1,
    zone: "main",
    isCommander: false,
    isPartner: false,
    ...overrides,
  };
}

/**
 * A deck as `GET /api/decks/[id]` answers it: Krenko, a double-faced card, an
 * artifact and thirty Mountains, with four pictures in all and a primer.
 */
export function anApiDeck(overrides: Partial<ApiDeck> = {}): ApiDeck {
  return {
    ...emptyApiDeck("deck-1", "Goblin Night"),
    description: "# Plan\n\nMake tokens with [[Krenko, Mob Boss]].",
    cards: [
      row("Krenko, Mob Boss", "cd9fec9d-23c8-4d35-97c1-9499527198fb", {
        category: "commander",
        isCommander: true,
        manaCost: "{2}{R}{R}",
        typeLine: "Legendary Creature — Goblin Warrior",
        oracleText: "{T}: Create two 1/1 red Goblin creature tokens.",
        power: "3",
        toughness: "3",
      }),
      row(
        "Legion's Landing // Adanto, the First Fort",
        "05e2a5c4-3aa9-4a01-9d0c-4d4a4f1a0001",
        {
          category: "enchantment",
          manaCost: "{W}",
          typeLine: "Legendary Enchantment // Legendary Land",
          oracleText:
            "When Legion's Landing enters, create a 1/1 white Vampire creature token with lifelink. // {T}: Add {W}.",
        }
      ),
      row("Mountain", "a3fb7228-e76b-4e96-a40e-20b5fed75685", {
        category: "land",
        typeLine: "Basic Land — Mountain",
        oracleText: "({T}: Add {R}.)",
        quantity: 30,
      }),
    ],
    ...overrides,
  };
}

/** The saved copy of {@link anApiDeck}, complete. */
export function anOfflineCopy(
  overrides: Partial<OfflineCopy> = {}
): OfflineCopy {
  return {
    format: OFFLINE_COPY_FORMAT,
    copyId: "copy-1",
    accountId: "player-a",
    savedAt: SAVED_AT,
    locale: "en",
    bytes: 1_250_000,
    missingPictures: 0,
    deck: offlineDeckOf(anApiDeck()),
    ...overrides,
  };
}
