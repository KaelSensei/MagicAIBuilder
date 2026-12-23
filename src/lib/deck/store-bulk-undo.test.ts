/**
 * Moving or removing several cards together is one change for the player: one
 * undo takes it all back, one message reports what was not saved (I-37
 * requirement 5.2). A card put back has a new row, and older changes follow it.
 *
 * Sociable: the real store, write queue and deck client run; the fake deck API
 * holds the saved deck.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckZone } from "@/lib/deck/types";
import type { ApiDeckCard } from "@/lib/db/deck-api";
import { aScryfallCard } from "@/test/builders/scryfall";
import {
  DeckApiRefusal,
  emptyApiDeck,
  installFakeDeckClient,
} from "@/test/fake-deck-client";
import { recordToasts } from "@/test/toast-recorder";
import { recordedToasts } from "@/test/toast-text";

const api = installFakeDeckClient();
const toasts = recordToasts();
const store = () => useDeckStore.getState();
const DECK_ID = "deck-1";

/** A saved row; its id is its name, followed by its zone outside the main deck. */
function row(name: string, zone: DeckZone = "main"): ApiDeckCard {
  return {
    id: zone === "main" ? name : `${name}-${zone}`,
    deckId: DECK_ID,
    scryfallId: `${name}-printing`,
    name,
    manaCost: "{1}",
    cmc: 1,
    typeLine: "Artifact",
    oracleText: "",
    colorIdentity: [],
    isGameChanger: false,
    isBanned: false,
    price: null,
    imageUri: "",
    artCropUri: "",
    category: "artifact",
    quantity: 1,
    notes: null,
    isCommander: false,
    isPartner: false,
    zone,
  };
}

/** Opens a saved Commander deck of these rows, as the builder does. */
async function openDeck(...cards: readonly ApiDeckCard[]): Promise<void> {
  api.seedDeck({ ...emptyApiDeck(DECK_ID), version: 1, cards: [...cards] });
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  await store().setActiveDeck(DECK_ID);
  vi.clearAllMocks();
}

/** The names of a zone's cards, on screen. */
function shown(zone: DeckZone): readonly string[] {
  return (store().decks[DECK_ID]?.cards ?? [])
    .filter((card) => card.zone === zone)
    .map((card) => card.name)
    .toSorted((a, b) => a.localeCompare(b));
}

/** The names of a zone's cards, on the server. */
function saved(zone: DeckZone): readonly string[] {
  return (api.savedDeck(DECK_ID)?.cards ?? [])
    .filter((card) => card.zone === zone)
    .map((card) => card.name)
    .toSorted((a, b) => a.localeCompare(b));
}

/** The category of each of the deck's rows, in the deck's order, on screen. */
function shownCategories(): readonly string[] {
  return (store().decks[DECK_ID]?.cards ?? []).map((card) => card.category);
}

/** The category of each of the deck's rows, in the deck's order, on the server. */
function savedCategories(): readonly string[] {
  return (api.savedDeck(DECK_ID)?.cards ?? []).map((card) => card.category);
}

const refusal = new DeckApiRefusal(500);

beforeEach(async () => {
  vi.clearAllMocks();
  await openDeck(row("Bolt"), row("Ring"), row("Signet"), row("Tutor"));
});

describe("undoing a removal of several cards", () => {
  it("puts every card back at once", async () => {
    await store().bulkRemoveCards(["Bolt", "Ring", "Signet"]);
    expect(saved("main")).toEqual(["Tutor"]);

    await store().undo();

    expect(shown("main")).toEqual(["Bolt", "Ring", "Signet", "Tutor"]);
    expect(saved("main")).toEqual(["Bolt", "Ring", "Signet", "Tutor"]);
    expect(store().undoStack).toEqual([]);
    expect(recordedToasts(toasts)).toEqual([["info", "↩ Undo applied"]]);
  });

  it("is possible while the removal is still being saved", async () => {
    const removal = store().bulkRemoveCards(["Bolt", "Ring"]);

    await store().undo();
    await removal;

    expect(saved("main")).toEqual(["Bolt", "Ring", "Signet", "Tutor"]);
    expect(shown("main")).toEqual(["Bolt", "Ring", "Signet", "Tutor"]);
    expect(store().undoStack).toEqual([]);
  });

  it("leaves out the cards whose removal was refused", async () => {
    api.removeCard.mockRejectedValueOnce(refusal);
    await store().bulkRemoveCards(["Bolt", "Ring", "Signet"]);
    expect(shown("main")).toEqual(["Bolt", "Tutor"]);

    await store().undo();

    expect(api.addCard).toHaveBeenCalledTimes(2);
    expect(shown("main")).toEqual(["Bolt", "Ring", "Signet", "Tutor"]);
  });

  it("offers nothing when every removal was refused", async () => {
    api.removeCard
      .mockRejectedValueOnce(refusal)
      .mockRejectedValueOnce(refusal);

    await store().bulkRemoveCards(["Bolt", "Ring"]);

    expect(store().undoStack).toEqual([]);
  });

  it("keeps what could not be put back for another try, and says so once", async () => {
    await store().bulkRemoveCards(["Bolt", "Ring", "Signet"]);
    api.addCard.mockRejectedValueOnce(refusal).mockRejectedValueOnce(refusal);

    await store().undo();

    expect(shown("main")).toEqual(["Signet", "Tutor"]);
    expect(recordedToasts(toasts)).toEqual([
      ["error", "Could not undo card removal. Please retry."],
    ]);

    await store().undo();
    expect(shown("main")).toEqual(["Bolt", "Ring", "Signet", "Tutor"]);
    expect(store().undoStack).toEqual([]);
  });

  it("follows a change made after it", async () => {
    await store().bulkRemoveCards(["Bolt", "Ring"]);
    await store().moveCardToZone("Tutor", "sideboard");

    await store().undo();
    expect(shown("main")).toEqual(["Signet", "Tutor"]);

    await store().undo();
    expect(shown("main")).toEqual(["Bolt", "Ring", "Signet", "Tutor"]);
  });
});

describe("undoing a move of several cards", () => {
  it("sends every card back at once", async () => {
    await store().bulkMoveToZone(["Bolt", "Ring", "Signet"], "maybeboard");
    expect(saved("maybeboard")).toEqual(["Bolt", "Ring", "Signet"]);

    await store().undo();

    expect(saved("main")).toEqual(["Bolt", "Ring", "Signet", "Tutor"]);
    expect(shown("maybeboard")).toEqual([]);
    expect(store().undoStack).toEqual([]);
    expect(recordedToasts(toasts)).toEqual([["info", "↩ Undo applied"]]);
  });

  it("reaches the deck the cards moved in, once another one is open", async () => {
    await store().bulkMoveToZone(["Bolt", "Ring"], "maybeboard");
    useDeckStore.setState(({ decks }) => ({
      decks: { ...decks, "deck-2": { ...decks[DECK_ID], id: "deck-2" } },
      activeDeckId: "deck-2",
    }));

    await store().undo();

    expect(saved("main")).toEqual(["Bolt", "Ring", "Signet", "Tutor"]);
    expect(shown("maybeboard")).toEqual([]);
    expect(store().activeDeckId).toBe("deck-2");
  });

  it("is possible while the move is still being saved", async () => {
    const move = store().bulkMoveToZone(["Bolt", "Ring"], "maybeboard");

    await store().undo();
    await move;

    expect(saved("main")).toEqual(["Bolt", "Ring", "Signet", "Tutor"]);
    expect(store().undoStack).toEqual([]);
  });

  it("leaves out the cards whose move was refused, and says so once", async () => {
    api.updateCardZone
      .mockRejectedValueOnce(refusal)
      .mockRejectedValueOnce(refusal);
    await store().bulkMoveToZone(["Bolt", "Ring", "Signet"], "sideboard");
    expect(shown("sideboard")).toEqual(["Signet"]);
    expect(recordedToasts(toasts)).toEqual([
      ["error", "Could not move card. Try again."],
    ]);

    await store().undo();

    expect(shown("main")).toEqual(["Bolt", "Ring", "Signet", "Tutor"]);
    expect(store().undoStack).toEqual([]);
  });

  it("sends each card back to the zone it came from", async () => {
    await openDeck(row("Bolt"), row("Ring", "sideboard"));

    await store().bulkMoveToZone(["Bolt", "Ring-sideboard"], "maybeboard");
    await store().undo();

    expect(shown("main")).toEqual(["Bolt"]);
    expect(shown("sideboard")).toEqual(["Ring"]);
  });

  it("records nothing for cards already in the zone", async () => {
    await store().bulkMoveToZone(["Bolt", "Ring"], "main");

    expect(store().undoStack).toEqual([]);
    expect(api.updateCardZone).not.toHaveBeenCalled();
  });

  it("keeps what could not be sent back for another try, and says so once", async () => {
    await store().bulkMoveToZone(["Bolt", "Ring", "Signet"], "maybeboard");
    api.updateCardZone
      .mockRejectedValueOnce(refusal)
      .mockRejectedValueOnce(refusal);

    await store().undo();

    expect(shown("maybeboard")).toEqual(["Bolt", "Ring"]);
    expect(recordedToasts(toasts)).toEqual([
      ["error", "Could not move card. Try again."],
    ]);

    await store().undo();
    expect(shown("main")).toEqual(["Bolt", "Ring", "Signet", "Tutor"]);
    expect(store().undoStack).toEqual([]);
  });
});

describe("undoing a change of category", () => {
  it("files every card back where it was, at once", async () => {
    await openDeck(
      row("Bolt"),
      { ...row("Ring"), category: "ramp" },
      row("Signet")
    );
    await store().bulkSetCategory(["Bolt", "Ring"], "removal");
    expect(savedCategories()).toEqual(["removal", "removal", "artifact"]);

    await store().undo();

    expect(savedCategories()).toEqual(["artifact", "ramp", "artifact"]);
    expect(shownCategories()).toEqual(["artifact", "ramp", "artifact"]);
    expect(store().undoStack).toEqual([]);
    expect(recordedToasts(toasts)).toEqual([["info", "↩ Undo applied"]]);
  });

  it("files a single card back too", async () => {
    await store().updateCardCategory("Ring", "ramp");
    expect(savedCategories()).toEqual([
      "artifact",
      "ramp",
      "artifact",
      "artifact",
    ]);

    await store().undo();

    expect(savedCategories()).toEqual(Array(4).fill("artifact"));
    expect(store().undoStack).toEqual([]);
  });

  it("leaves out the cards the server refused, and says so once", async () => {
    api.updateCardCategory
      .mockRejectedValueOnce(refusal)
      .mockRejectedValueOnce(refusal);

    await store().bulkSetCategory(["Bolt", "Ring", "Signet"], "ramp");

    expect(shownCategories()).toEqual([
      "artifact",
      "artifact",
      "ramp",
      "artifact",
    ]);
    expect(recordedToasts(toasts)).toEqual([
      ["error", "Could not save card category. Please retry."],
    ]);
    expect(store().undoStack).toEqual([
      expect.objectContaining({
        changes: [expect.objectContaining({ cardId: "Signet" })],
      }),
    ]);
  });

  it("records nothing for cards already filed there", async () => {
    await store().bulkSetCategory(["Bolt", "Ring"], "artifact");

    expect(store().undoStack).toEqual([]);
    expect(api.updateCardCategory).not.toHaveBeenCalled();
  });

  it("keeps the later choice of a card filed elsewhere since", async () => {
    await store().bulkSetCategory(["Bolt", "Ring"], "ramp");
    // Another change the undo stack does not hold, such as a reload's.
    useDeckStore.setState(({ decks }) => ({
      decks: {
        ...decks,
        [DECK_ID]: {
          ...decks[DECK_ID],
          cards: decks[DECK_ID].cards.map((card) =>
            card.id === "Ring" ? { ...card, category: "draw" } : card
          ),
        },
      },
    }));

    await store().undo();

    expect(shownCategories()).toEqual([
      "artifact",
      "draw",
      "artifact",
      "artifact",
    ]);
    expect(api.updateCardCategory).toHaveBeenCalledTimes(3);
  });

  it("keeps what could not be filed back for another try, and says so once", async () => {
    await store().bulkSetCategory(["Bolt", "Ring", "Signet"], "ramp");
    api.updateCardCategory
      .mockRejectedValueOnce(refusal)
      .mockRejectedValueOnce(refusal);

    await store().undo();

    expect(shownCategories()).toEqual(["ramp", "ramp", "artifact", "artifact"]);
    expect(recordedToasts(toasts)).toEqual([
      ["error", "Could not save card category. Please retry."],
    ]);

    await store().undo();
    expect(savedCategories()).toEqual(Array(4).fill("artifact"));
    expect(store().undoStack).toEqual([]);
  });

  it("is possible while the change is still being saved", async () => {
    const change = store().bulkSetCategory(["Bolt", "Ring"], "ramp");

    await store().undo();
    await change;

    expect(savedCategories()).toEqual(Array(4).fill("artifact"));
    expect(shownCategories()).toEqual(Array(4).fill("artifact"));
    expect(store().undoStack).toEqual([]);
  });

  it("reaches the deck the cards are in, once another one is open", async () => {
    await store().bulkSetCategory(["Bolt", "Ring"], "ramp");
    useDeckStore.setState(({ decks }) => ({
      decks: { ...decks, "deck-2": { ...decks[DECK_ID], id: "deck-2" } },
      activeDeckId: "deck-2",
    }));

    await store().undo();

    expect(savedCategories()).toEqual(Array(4).fill("artifact"));
    expect(store().decks["deck-2"].cards[0].category).toBe("ramp");
  });

  it("forgets a choice the server refused behind a later one", async () => {
    api.updateCardCategory.mockRejectedValueOnce(refusal);

    await Promise.all([
      store().updateCardCategory("Ring", "ramp"),
      store().updateCardCategory("Ring", "draw"),
    ]);

    expect(savedCategories()[1]).toBe("draw");
    expect(recordedToasts(toasts)).toEqual([]);
    expect(store().undoStack).toEqual([
      expect.objectContaining({
        changes: [expect.objectContaining({ to: "draw" })],
      }),
    ]);
  });

  it("drops an undo the server refused once the player filed the card again", async () => {
    await store().updateCardCategory("Ring", "ramp");
    api.updateCardCategory.mockRejectedValueOnce(refusal);

    const undo = store().undo();
    const later = store().updateCardCategory("Ring", "draw");
    await Promise.all([undo, later]);

    expect(savedCategories()[1]).toBe("draw");
    expect(store().undoStack).toEqual([
      expect.objectContaining({
        changes: [expect.objectContaining({ to: "draw" })],
      }),
    ]);
  });

  it("goes back one choice at a time", async () => {
    await store().updateCardCategory("Ring", "ramp");
    await store().updateCardCategory("Ring", "draw");

    await store().undo();
    expect(savedCategories()[1]).toBe("ramp");

    await store().undo();
    expect(savedCategories()[1]).toBe("artifact");
  });
});

describe("a change of several cards refused because the deck changed elsewhere", () => {
  it.each([
    ["a move", () => store().bulkMoveToZone(["Bolt", "Ring"], "maybeboard")],
    ["a removal", () => store().bulkRemoveCards(["Bolt", "Ring"])],
    [
      "a change of category",
      () => store().bulkSetCategory(["Bolt", "Ring"], "ramp"),
    ],
  ])(
    "reloads the deck once after %s, and leaves nothing to undo",
    async (_change, act) => {
      // Another tab saved the deck since this one read it.
      api.seedDeck({
        ...emptyApiDeck(DECK_ID),
        version: 2,
        cards: [row("Bolt")],
      });

      await act();

      expect(api.fetchDeck).toHaveBeenCalledTimes(1);
      expect(shown("main")).toEqual(["Bolt"]);
      expect(store().undoStack).toEqual([]);
      expect(recordedToasts(toasts)).toEqual([
        ["warning", expect.stringContaining("changed elsewhere")],
      ]);
    }
  );
});

// CR 903.5b: a Commander deck holds one copy of a card that is not a basic land.
describe("a move of several cards that the copy limit refuses in part", () => {
  beforeEach(() =>
    openDeck(row("Ring"), row("Ring", "maybeboard"), row("Bolt", "maybeboard"))
  );

  it("moves the others and says how many", async () => {
    await store().bulkMoveToZone(
      ["Ring-maybeboard", "Bolt-maybeboard"],
      "main"
    );

    expect(shown("main")).toEqual(["Bolt", "Ring"]);
    expect(shown("maybeboard")).toEqual(["Ring"]);
    expect(recordedToasts(toasts)).toEqual([
      [
        "warning",
        "1 card moved out of 2. The format allows no more copies of the rest.",
      ],
    ]);
  });

  it("says so when none could move", async () => {
    await store().bulkMoveToZone(["Ring-maybeboard"], "main");

    expect(store().undoStack).toEqual([]);
    expect(recordedToasts(toasts)).toEqual([
      ["warning", "No card moved: the format allows no more copies."],
    ]);
  });

  it("says so too when an undo cannot send every card back, and keeps the rest to undo", async () => {
    await openDeck(row("Ring"), row("Bolt"));
    await store().bulkMoveToZone(["Ring", "Bolt"], "maybeboard");
    // Another Ring joined the deck meanwhile, from another printing.
    useDeckStore.setState((state) => ({
      decks: {
        ...state.decks,
        [DECK_ID]: {
          ...state.decks[DECK_ID],
          cards: [
            ...state.decks[DECK_ID].cards,
            { ...state.decks[DECK_ID].cards[0], id: "ring-2", zone: "main" },
          ],
        },
      },
    }));

    await store().undo();

    expect(shown("main")).toEqual(["Bolt", "Ring"]);
    expect(recordedToasts(toasts)).toEqual([
      [
        "warning",
        "1 card moved out of 2. The format allows no more copies of the rest.",
      ],
    ]);
    expect(store().undoStack).toHaveLength(1);
  });
});

/*
 * The server gives a card put back a new row, so a new id: the changes made
 * to the card before its removal have to follow it, or their undo finds no
 * card and does nothing.
 */
describe("undoing further back than a removal", () => {
  /** Undoes this many times, each once the last one is saved. */
  async function undoTimes(times: number): Promise<void> {
    if (times === 0) return;
    await store().undo();
    await undoTimes(times - 1);
  }

  it("takes back the move made before the card was removed", async () => {
    await store().moveCardToZone("Bolt", "sideboard");
    await store().removeCard("Bolt");

    await undoTimes(2);

    expect(saved("main")).toEqual(["Bolt", "Ring", "Signet", "Tutor"]);
    expect(shown("sideboard")).toEqual([]);
    expect(store().undoStack).toEqual([]);
  });

  it("takes back the category chosen before the card was removed", async () => {
    await store().updateCardCategory("Bolt", "ramp");
    await store().removeCard("Bolt");

    await undoTimes(2);

    expect(savedCategories()).toEqual(Array(4).fill("artifact"));
    expect(store().undoStack).toEqual([]);
  });

  it("takes back the copies added before the card was removed", async () => {
    await openDeck({ ...row("Forest"), typeLine: "Basic Land — Forest" });
    const forest = aScryfallCard({
      name: "Forest",
      type_line: "Basic Land — Forest",
    });
    await store().addCard(forest, { quantity: 3 });
    await store().removeCard("Forest");

    await undoTimes(2);

    expect(api.savedDeck(DECK_ID)?.cards).toMatchObject([
      { name: "Forest", quantity: 1 },
    ]);
  });

  it("takes back a move of several cards made before some of them were removed", async () => {
    await store().bulkMoveToZone(["Bolt", "Ring", "Signet"], "maybeboard");
    await store().bulkRemoveCards(["Bolt", "Ring"]);

    await undoTimes(2);

    expect(saved("main")).toEqual(["Bolt", "Ring", "Signet", "Tutor"]);
    expect(shown("maybeboard")).toEqual([]);
    expect(store().undoStack).toEqual([]);
  });

  it("follows a card removed and put back more than once", async () => {
    await store().moveCardToZone("Bolt", "sideboard");
    await store().removeCard("Bolt");
    await undoTimes(1);
    const [bolt] = store().decks[DECK_ID].cards.filter(
      (card) => card.name === "Bolt"
    );
    await store().removeCard(bolt.id);

    await undoTimes(2);

    expect(saved("main")).toEqual(["Bolt", "Ring", "Signet", "Tutor"]);
  });

  it("finds the card again when the undo of its move was refused once", async () => {
    await store().moveCardToZone("Bolt", "sideboard");
    await store().removeCard("Bolt");
    await undoTimes(1);
    api.updateCardZone.mockRejectedValueOnce(refusal);
    await undoTimes(1);
    expect(shown("sideboard")).toEqual(["Bolt"]);

    await undoTimes(1);

    expect(saved("main")).toEqual(["Bolt", "Ring", "Signet", "Tutor"]);
    expect(store().undoStack).toEqual([]);
  });

  it("takes both changes back when Undo is pressed twice in a row", async () => {
    await store().moveCardToZone("Bolt", "sideboard");
    await store().removeCard("Bolt");

    await Promise.all([store().undo(), store().undo()]);

    expect(saved("main")).toEqual(["Bolt", "Ring", "Signet", "Tutor"]);
    expect(store().undoStack).toEqual([]);
    expect(recordedToasts(toasts)).toEqual([
      ["info", "↩ Undo applied"],
      ["info", "↩ Undo applied"],
    ]);
  });
});
