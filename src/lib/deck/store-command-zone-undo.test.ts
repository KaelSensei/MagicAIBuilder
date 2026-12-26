/**
 * Undoing a change of the command zone made in the deck editor.
 *
 * Deck-building context. Picking a commander replaces the one the deck had, in one press, so one
 * undo has to bring it back with the partner that left with it (CR 702.124). A partner picked, a
 * commander removed and a card of the list made commander are on the same stack: an undo that
 * skipped one of them would take back an older change instead.
 *
 * Sociable: the real store and deck client run; the fake deck API
 * (`src/test/fake-deck-client.ts`) answers the requests in memory.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckCard } from "@/lib/deck/types";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { DeckApiRefusal, installFakeDeckClient } from "@/test/fake-deck-client";
import { recordToasts } from "@/test/toast-recorder";

const deckApi = installFakeDeckClient();
const addToast = recordToasts();

const DECK_ID = "deck-1";
const UNDO_APPLIED = ["info", { key: "deck.undo.applied" }];

const PARTNER_TEXT =
  "Partner (You can have two commanders if both have partner.)";

/** A legendary creature, as the search finds it. */
const legend = (name: string, oracle_text = ""): ScryfallCard =>
  aScryfallCard({
    id: `printing-of-${name.toLowerCase()}`,
    name,
    type_line: "Legendary Creature — Human",
    oracle_text,
  });

/** The same legend, as a row of the deck. */
const legendRow = (name: string, row: Partial<DeckCard> = {}): DeckCard =>
  aDeckCard({
    id: `row-of-${name.toLowerCase()}`,
    scryfallId: `printing-of-${name.toLowerCase()}`,
    name,
    typeLine: "Legendary Creature — Human",
    oracleText: "",
    category: "commander",
    ...row,
  });

const store = () => useDeckStore.getState();
const deck = () => store().decks[DECK_ID];

/** What the command zone shows. */
const zone = () => ({
  commander: deck()?.commander?.name ?? null,
  partner: deck()?.partner?.name ?? null,
  pairingType: deck()?.pairingType,
});

/** Opens a deck as the active one, with nothing to undo. */
function openDeck(contents: Parameters<typeof aDeck>[0] = {}): void {
  useDeckStore.setState({
    decks: { [DECK_ID]: aDeck({ id: DECK_ID, ...contents }) },
    activeDeckId: DECK_ID,
    isSyncing: false,
    undoStack: [],
  });
}

beforeEach(() => {
  addToast.mockClear();
  useDeckStore.setState({ decks: {}, activeDeckId: null, undoStack: [] });
});

describe("undoing the pick of a commander", () => {
  it("brings back the commander it replaced, on the server too", async () => {
    openDeck({ commander: legendRow("Talrand") });
    await store().setCommander(legend("Gandalf"));
    expect(zone().commander).toBe("Gandalf");

    await store().undo();

    expect(zone().commander).toBe("Talrand");
    expect(deckApi.changeCommandZone.mock.lastCall?.[1]).toMatchObject({
      clearCommandSlots: ["commander", "partner"],
      addCards: [{ name: "Talrand" }],
      commandZone: {
        commanderId: "printing-of-talrand",
        commanderName: "Talrand",
        partnerId: null,
        pairingType: "none",
      },
    });
    expect(store().undoStack).toEqual([]);
    expect(addToast.mock.calls).toEqual([UNDO_APPLIED]);
  });

  it("brings back the partner that left with it (CR 702.124a)", async () => {
    openDeck({
      commander: legendRow("Tymna", { oracleText: PARTNER_TEXT }),
      partner: legendRow("Thrasios", { oracleText: PARTNER_TEXT }),
      pairingType: "partner",
    });
    await store().setCommander(legend("Gandalf"));
    expect(zone().partner).toBeNull();

    await store().undo();

    expect(zone()).toEqual({
      commander: "Tymna",
      partner: "Thrasios",
      pairingType: "partner",
    });
    expect(deckApi.changeCommandZone.mock.lastCall?.[1]).toMatchObject({
      addCards: [{ name: "Tymna" }, { name: "Thrasios" }],
      commandZone: {
        partnerId: "printing-of-thrasios",
        pairingType: "partner",
      },
    });
  });

  it("empties the command zone when the deck had no commander", async () => {
    openDeck();
    await store().setCommander(legend("Gandalf"));

    await store().undo();

    expect(zone()).toEqual({
      commander: null,
      partner: null,
      pairingType: "none",
    });
    expect(deckApi.changeCommandZone.mock.lastCall?.[1]).toMatchObject({
      addCards: [],
      commandZone: { commanderId: null, commanderName: null },
    });
  });

  it("takes picks back one at a time, the last first", async () => {
    openDeck({ commander: legendRow("Talrand") });
    await store().setCommander(legend("Gandalf"));
    await store().setCommander(legend("Krenko"));

    await store().undo();
    expect(zone().commander).toBe("Gandalf");

    await store().undo();
    expect(zone().commander).toBe("Talrand");
  });

  it("has nothing to take back when the same commander is picked again", async () => {
    openDeck({ commander: legendRow("Talrand") });

    await store().setCommander(legend("Talrand"));

    expect(store().undoStack).toEqual([]);
  });

  it("has nothing to take back when the server refused the pick", async () => {
    openDeck({ commander: legendRow("Talrand") });
    deckApi.changeCommandZone.mockRejectedValueOnce(new DeckApiRefusal(500));

    await store().setCommander(legend("Gandalf"));

    expect(zone().commander).toBe("Talrand");
    expect(store().undoStack).toEqual([]);
  });

  it("stays to be taken back when it is the undo that is refused", async () => {
    openDeck({ commander: legendRow("Talrand") });
    await store().setCommander(legend("Gandalf"));
    deckApi.changeCommandZone.mockRejectedValueOnce(new DeckApiRefusal(500));

    await store().undo();
    expect(zone().commander).toBe("Gandalf");
    expect(addToast.mock.calls).toEqual([
      ["error", expect.objectContaining({ key: expect.any(String) })],
    ]);

    await store().undo();
    expect(zone().commander).toBe("Talrand");
    expect(store().undoStack).toEqual([]);
  });

  it.each([
    ["seated another commander", legendRow("Krenko"), "Krenko"],
    ["emptied the zone", null, null],
  ])(
    "changes nothing when something else %s since",
    async (_, commander, left) => {
      openDeck({ commander: legendRow("Talrand") });
      await store().setCommander(legend("Gandalf"));
      useDeckStore.setState((state) => ({
        decks: {
          [DECK_ID]: {
            ...state.decks[DECK_ID],
            commander,
          },
        },
      }));

      await store().undo();

      expect(zone().commander).toBe(left);
      expect(addToast).not.toHaveBeenCalled();
    }
  );
});

describe("undoing the other changes of the command zone", () => {
  it("takes the partner picked last out first, and keeps the commander", async () => {
    openDeck({
      commander: legendRow("Tymna", { oracleText: PARTNER_TEXT }),
      pairingType: "partner",
    });
    await store().setPartner(legend("Thrasios", PARTNER_TEXT));
    expect(zone().partner).toBe("Thrasios");

    await store().undo();

    expect(zone()).toEqual({
      commander: "Tymna",
      partner: null,
      pairingType: "partner",
    });
  });

  it("brings back a commander the player removed", async () => {
    openDeck({ commander: legendRow("Talrand") });
    await store().clearCommander();
    expect(zone().commander).toBeNull();

    await store().undo();

    expect(zone().commander).toBe("Talrand");
  });

  it("puts a card made commander back in the list, and the commander it replaced", async () => {
    openDeck({
      commander: legendRow("Talrand"),
      cards: [legendRow("Baral", { category: "creature" })],
    });
    await store().promoteToCommander("row-of-baral");
    expect(zone().commander).toBe("Baral");
    expect(deck()?.cards).toEqual([]);

    await store().undo();

    expect(zone().commander).toBe("Talrand");
    expect(deck()?.cards.map((card) => [card.name, card.category])).toEqual([
      ["Baral", "creature"],
    ]);
    expect(store().undoStack).toEqual([]);
  });
});
