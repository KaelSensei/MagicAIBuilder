/**
 * Whichever way a card enters a deck, its row says whether it is a Game Changer or banned
 * (I-48 requirement 2.2). The bracket badge, the audit and the limits count that mark, so a card
 * saved without it makes the deck read lower than it is.
 *
 * Sociable: the real deck store and deck client, with the in-memory deck API over MSW.
 */
import { beforeEach, describe, expect, it } from "vitest";

import { useDeckStore } from "@/lib/deck/store";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi, emptyApiDeck } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";

const DECK_ID = "deck-1";

const RHYSTIC_STUDY = aScryfallCard({
  id: "00000000-0000-4000-8000-00000000a5c1",
  name: "Rhystic Study",
  type_line: "Enchantment",
  game_changer: true,
  legalities: { commander: "legal" },
});

const BALANCE = aScryfallCard({
  id: "00000000-0000-4000-8000-00000000ba1a",
  name: "Balance",
  type_line: "Sorcery",
  game_changer: false,
  legalities: { commander: "banned" },
});

/** Two commanders that pair up (CR 702.124). The mark on Tymna is this test's, not Wizards'. */
const PARTNER_TEXT =
  "Partner (You can have two commanders if both have partner.)";
const THRASIOS = aDeckCard({
  id: "thrasios",
  name: "Thrasios, Triton Hero",
  typeLine: "Legendary Creature — Merfolk Wizard",
  oracleText: PARTNER_TEXT,
  category: "commander",
});
const TYMNA = aScryfallCard({
  id: "00000000-0000-4000-8000-000000071a0a",
  name: "Tymna the Weaver",
  type_line: "Legendary Creature — Human Cleric",
  oracle_text: PARTNER_TEXT,
  game_changer: true,
});

const deckApi = createInMemoryDeckApi();
setupMsw(...deckApiHandlers(deckApi));

/** The builder before its Game Changer and banned lists have arrived. */
beforeEach(() => {
  deckApi.reset();
  deckApi.seedDeck(emptyApiDeck(DECK_ID));
  useDeckStore.setState({
    decks: { [DECK_ID]: aDeck({ id: DECK_ID, commander: THRASIOS }) },
    activeDeckId: DECK_ID,
    undoStack: [],
    gameChangerNames: new Set(),
    bannedNames: new Set(),
  });
});

const store = () => useDeckStore.getState();

const WAYS: readonly (readonly [
  string,
  (card: ScryfallCard) => Promise<unknown>,
])[] = [
  ["added to the deck", (card) => store().addCard(card)],
  ["put under consideration", (card) => store().addToMaybeboard(card)],
];

describe("a card added before the builder has read the lists", () => {
  it.each(WAYS)(
    "is saved as the Game Changer it is when %s",
    async (_way, add) => {
      await add(RHYSTIC_STUDY);

      expect(deckApi.addCard.mock.lastCall?.[1]).toMatchObject({
        name: "Rhystic Study",
        isGameChanger: true,
        isBanned: false,
      });
    }
  );

  it.each(WAYS)("is saved as banned when it is, once %s", async (_way, add) => {
    await add(BALANCE);

    expect(deckApi.addCard.mock.lastCall?.[1]).toMatchObject({
      name: "Balance",
      isGameChanger: false,
      isBanned: true,
    });
  });

  it("is seated as the Game Changer it is when it is the partner", async () => {
    await store().setPartner(TYMNA);

    expect(store().getActiveDeck()?.partner).toMatchObject({
      name: "Tymna the Weaver",
      isGameChanger: true,
    });
  });

  it("is seated as the Game Changer it is when it is the commander", async () => {
    await store().setCommander(TYMNA);

    expect(store().getActiveDeck()?.commander).toMatchObject({
      name: "Tymna the Weaver",
      isGameChanger: true,
    });
  });
});

describe("in a deck of another format", () => {
  it("does not call a card banned for a Commander ban", async () => {
    useDeckStore.setState({
      decks: {
        [DECK_ID]: aDeck({ id: DECK_ID, format: "modern", commander: null }),
      },
    });

    await store().addCard(BALANCE);

    expect(deckApi.addCard.mock.lastCall?.[1]).toMatchObject({
      name: "Balance",
      isBanned: false,
    });
  });
});

describe("a card whose data carries no mark", () => {
  it("takes it from the lists the builder has read", async () => {
    useDeckStore.setState({ gameChangerNames: new Set(["Rhystic Study"]) });

    await store().addToMaybeboard({
      ...RHYSTIC_STUDY,
      game_changer: undefined,
    });

    expect(deckApi.addCard.mock.lastCall?.[1]).toMatchObject({
      isGameChanger: true,
    });
  });
});
