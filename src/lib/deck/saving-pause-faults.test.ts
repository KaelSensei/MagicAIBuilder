/**
 * The ways an outage could lose, double or misreport an edit, or leave saving
 * paused for ever (I-71 slice 11, requirement 6.1): overlapping saves of one
 * value, a deck reloaded while an edit waits, and answers that make no sense.
 *
 * Sociable, as `saving-pause.test.ts`: the deck store, its write queue, the
 * real deck client and the in-memory deck API.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchDeck, type ApiDeck, type ApiDeckCard } from "@/lib/db/deck-api";
import type { ScryfallCard } from "@/lib/scryfall/types";
import {
  DeckApiRefusal,
  emptyApiDeck,
  installFakeDeckClient,
} from "@/test/fake-deck-client";
import { recordedToasts } from "@/test/toast-text";
import { recordToasts } from "@/test/toast-recorder";
import { installDeckWriteKeeper } from "./deck-write-keeper";
import { createSavingPause } from "./saving-pause";
import { useDeckStore } from "./store";

const api = installFakeDeckClient();
const toasts = recordToasts();

const DECK_ID = "deck-1";
const DOWN = new DeckApiRefusal(500, "Failed to save");
const CUT = new TypeError("Failed to fetch");

function row(id: string, name: string, deckId = DECK_ID): ApiDeckCard {
  return {
    id,
    deckId,
    scryfallId: `${id}-printing`,
    name,
    manaCost: "{1}",
    cmc: 1,
    typeLine: "Basic Land — Island",
    oracleText: "",
    colorIdentity: [],
    isGameChanger: false,
    isBanned: false,
    price: null,
    imageUri: "",
    artCropUri: "",
    category: "ramp",
    quantity: 1,
    notes: null,
    isCommander: false,
    isPartner: false,
    zone: "main",
  };
}

function card(name: string): ScryfallCard {
  return {
    id: `${name.toLowerCase().replaceAll(/\W+/g, "-")}-printing`,
    name,
    mana_cost: "{2}",
    cmc: 2,
    type_line: "Legendary Creature — Human",
    oracle_text: "",
    color_identity: [],
    prices: { usd: null, usd_foil: null, eur: null },
    keywords: [],
    legalities: { commander: "legal" },
  };
}

const store = () => useDeckStore.getState();
const deckOnScreen = () => store().decks[DECK_ID];
const shown = () => deckOnScreen().cards.map(({ name }) => name);
const saved = () => api.savedDeck(DECK_ID);
const savedNames = () => saved()?.cards.map(({ name }) => name);

const onRecovered = vi.fn<(allSaved: boolean) => void>();
const onRefused = vi.fn<() => void>();

function installPause() {
  const created = createSavingPause({
    readDeck: fetchDeck,
    onRecovered,
    onRefused,
  });
  installDeckWriteKeeper(created.keeper);
  return created;
}

let pause: ReturnType<typeof installPause>;

const untilPaused = () =>
  vi.waitFor(() =>
    expect(pause.state()).toMatchObject({ kind: "paused", isTrying: false })
  );
const untilWorks = () =>
  vi.waitFor(() => expect(pause.state()).toEqual({ kind: "works" }));

function seed(over: Partial<ApiDeck> = {}): void {
  api.seedDeck({
    ...emptyApiDeck(DECK_ID, "Artifacts"),
    version: 7,
    cards: [row("sol", "Sol Ring"), row("signet", "Arcane Signet")],
    ...over,
  });
}

beforeEach(async () => {
  localStorage.clear();
  toasts.mockClear();
  onRecovered.mockClear();
  onRefused.mockClear();
  pause = installPause();
  seed();
  useDeckStore.setState({ decks: {}, activeDeckId: null, undoStack: [] });
  await store().setActiveDeck(DECK_ID);
});

afterEach(() => {
  installDeckWriteKeeper(undefined);
});

describe("saving pause — an answer that makes no sense", () => {
  it("tries again when the deck is read back empty", async () => {
    api.addCard.mockRejectedValueOnce(DOWN);
    const adding = store().addCard(card("Island"));
    await untilPaused();
    api.fetchDeck.mockResolvedValueOnce(undefined);

    pause.keeper.retry();
    await untilPaused();
    pause.keeper.retry();
    await adding;
    await untilWorks();

    expect(savedNames()).toEqual(["Sol Ring", "Arcane Signet", "Island"]);
    expect(shown()).toEqual(["Sol Ring", "Arcane Signet", "Island"]);
    expect(recordedToasts(toasts)).toEqual([]);
  });

  it("does not stay paused for a deck the page no longer holds", async () => {
    api.addCard.mockImplementationOnce(async (...request) => {
      await api.addCard(...request);
      throw CUT;
    });
    void store().addCard(card("Island"));
    await untilPaused();
    useDeckStore.setState({ decks: {}, activeDeckId: null });

    pause.keeper.retry();
    await untilWorks();

    expect(savedNames()).toEqual(["Sol Ring", "Arcane Signet", "Island"]);
  });
});

describe("saving pause — a first attempt that lands late", () => {
  it("does not bring a removed card back when it lands between the read and the second attempt", async () => {
    let land: () => Promise<unknown> = async () => undefined;
    api.removeCard.mockImplementationOnce(async (...request) => {
      land = () => api.removeCard(...request);
      throw CUT;
    });
    const removing = store().removeCard("sol");
    await untilPaused();
    api.removeCard.mockImplementationOnce(async (...request) => {
      await land();
      return api.removeCard(...request);
    });

    pause.keeper.retry();
    await removing;
    await untilWorks();

    expect(savedNames()).toEqual(["Arcane Signet"]);
    expect(shown()).toEqual(["Arcane Signet"]);
    expect(recordedToasts(toasts)).toEqual([]);
    expect(onRecovered.mock.calls).toEqual([[true]]);
  });

  it("does not add a card twice to a new deck, whose version is not known yet", async () => {
    useDeckStore.setState(({ decks }) => ({
      decks: { [DECK_ID]: { ...decks[DECK_ID], version: undefined } },
    }));
    api.addCard.mockImplementationOnce(async (...request) => {
      await api.addCard(...request);
      throw CUT;
    });
    const adding = store().addCard(card("Island"));
    await untilPaused();

    pause.keeper.retry();
    await adding;
    await untilWorks();

    expect(savedNames()).toEqual(["Sol Ring", "Arcane Signet", "Island"]);
    expect(shown()).toEqual(["Sol Ring", "Arcane Signet", "Island"]);
  });

  it("does not add a card twice when it lands between the read and the second attempt", async () => {
    let land: () => Promise<unknown> = async () => undefined;
    api.addCard.mockImplementationOnce(async (...request) => {
      land = () => api.addCard(...request);
      throw CUT;
    });
    const adding = store().addCard(card("Island"));
    await untilPaused();
    api.addCard.mockImplementationOnce(async (...request) => {
      await land();
      return api.addCard(...request);
    });

    pause.keeper.retry();
    await adding;
    await untilWorks();

    expect(savedNames()).toEqual(["Sol Ring", "Arcane Signet", "Island"]);
    expect(shown()).toEqual(["Sol Ring", "Arcane Signet", "Island"]);
    expect(recordedToasts(toasts)).toEqual([]);
  });
});

describe("saving pause — two values of one part of the deck, sent together", () => {
  it.each([2, 3])(
    "keeps the last of %i names when the first could not be saved",
    async (count) => {
      const names = ["First", "Second", "Third"].slice(0, count);
      api.updateDeck.mockRejectedValueOnce(DOWN);

      const renames = names.map((name) => store().renameDeck(DECK_ID, name));
      await untilPaused();
      pause.keeper.retry();
      await Promise.all(renames);
      await untilWorks();

      expect(deckOnScreen().name).toBe(names.at(-1));
      expect(saved()?.name).toBe(names.at(-1));
      expect(onRecovered.mock.calls).toEqual([[true]]);
    }
  );

  it("keeps both tags when the save of the first failed", async () => {
    api.updateDeck.mockRejectedValueOnce(DOWN);

    const edits = [
      store().addTag(DECK_ID, "goblins"),
      store().addTag(DECK_ID, "budget"),
    ];
    await untilPaused();
    pause.keeper.retry();
    await Promise.all(edits);
    await untilWorks();

    expect(saved()?.tags).toEqual(["goblins", "budget"]);
  });
});

describe("saving pause — a deck reloaded while a typed value waits", () => {
  const OTHER_ID = "deck-2";

  /** Leaves an added card, a name and a tag waiting, on a deck another tab changed. */
  async function waitOnAChangedDeck(): Promise<readonly Promise<unknown>[]> {
    api.addCard.mockRejectedValueOnce(DOWN);
    const adding = store().addCard(card("Island"));
    await untilPaused();
    const typing = [
      store().renameDeck(DECK_ID, "Typed name"),
      store().addTag(DECK_ID, "goblins"),
      store().setFormat("modern"),
    ];
    seed({ version: 9, description: "From the other tab" });
    return [adding, ...typing];
  }

  it("keeps it on screen after a conflict, as the site saves it", async () => {
    const edits = await waitOnAChangedDeck();

    pause.keeper.retry();
    await Promise.all(edits);
    await untilWorks();

    const typed = {
      name: "Typed name",
      tags: ["goblins"],
      format: "modern",
      description: "From the other tab",
    };
    expect(saved()).toMatchObject(typed);
    expect(deckOnScreen()).toMatchObject(typed);
    expect(shown()).toEqual(["Sol Ring", "Arcane Signet"]);
  });

  it("keeps it on screen when the page reloads the deck", async () => {
    const edits = await waitOnAChangedDeck();

    await store().reloadActiveDeck();

    expect(deckOnScreen()).toMatchObject({
      name: "Typed name",
      tags: ["goblins"],
      format: "modern",
      description: "From the other tab",
    });
    pause.keeper.retry();
    await Promise.all(edits);
    await untilWorks();
  });

  it("leaves another deck's values as the site holds them", async () => {
    const edits = await waitOnAChangedDeck();
    api.seedDeck({ ...emptyApiDeck(OTHER_ID, "Other"), version: 1 });
    await store().setActiveDeck(OTHER_ID);

    await store().reloadActiveDeck();

    expect(store().decks[OTHER_ID].name).toBe("Other");
    pause.keeper.retry();
    await Promise.all(edits);
    await untilWorks();
  });
});

describe("saving pause — what else can happen while an edit waits", () => {
  it("tells the player when the session ended meanwhile, and claims nothing saved", async () => {
    api.addCard.mockRejectedValueOnce(DOWN);
    const adding = store().addCard(card("Island"));
    await untilPaused();
    const renaming = store().renameDeck(DECK_ID, "Typed name");
    const signedOut = new DeckApiRefusal(401, "Unauthorized");
    api.fetchDeck.mockRejectedValue(signedOut);
    api.updateDeck.mockRejectedValue(signedOut);

    pause.keeper.retry();
    await Promise.all([adding, renaming]);
    await untilWorks();

    expect(recordedToasts(toasts)).toHaveLength(2);
    expect(onRecovered.mock.calls).toEqual([[false]]);
    expect(deckOnScreen().name).toBe("Artifacts");
    expect(shown()).toEqual(["Sol Ring", "Arcane Signet"]);
  });

  it("does not stay paused for a deck deleted meanwhile", async () => {
    api.addCard.mockRejectedValueOnce(DOWN);
    const adding = store().addCard(card("Island"));
    await untilPaused();
    await store().deleteDeck(DECK_ID);

    pause.keeper.retry();
    await adding;
    await untilWorks();

    expect(onRecovered.mock.calls).toEqual([[false]]);
  });

  it("saves the edits of two decks opened one after the other", async () => {
    const otherId = "deck-2";
    api.seedDeck({
      ...emptyApiDeck(otherId, "Other"),
      version: 1,
      cards: [{ ...row("opt", "Opt"), deckId: otherId }],
    });
    await store().setActiveDeck(otherId);
    await store().setActiveDeck(DECK_ID);
    api.removeCard.mockRejectedValueOnce(DOWN);

    const edits = [store().removeCard("sol")];
    await store().setActiveDeck(otherId);
    edits.push(
      store().removeCard("opt"),
      store().renameDeck(otherId, "Renamed")
    );
    await untilPaused();
    pause.keeper.retry();
    await Promise.all(edits);
    await untilWorks();

    expect(savedNames()).toEqual(["Arcane Signet"]);
    expect(api.savedDeck(otherId)).toMatchObject({
      name: "Renamed",
      cards: [],
    });
  });

  it("saves the number of copies on screen after steps and an undo", async () => {
    api.updateCardQuantity.mockRejectedValueOnce(CUT);
    const steps = [
      store().updateCardQuantity("sol", 1),
      store().updateCardQuantity("sol", 1),
    ];
    await untilPaused();
    const late = [store().updateCardQuantity("sol", 1), store().undo()];

    pause.keeper.retry();
    await Promise.all([...steps, ...late]);
    await untilWorks();

    expect(saved()?.cards[0]?.quantity).toBe(deckOnScreen().cards[0]?.quantity);
    expect(onRecovered.mock.calls).toEqual([[true]]);
  });

  it("takes back an edit sent before the keeper arrived, and saves the next one", async () => {
    installDeckWriteKeeper(undefined);
    let fail: (error: Error) => void = () => undefined;
    api.addCard.mockReturnValueOnce(
      new Promise((_resolve, reject) => {
        fail = reject;
      })
    );
    const early = store().addCard(card("Early"));
    await vi.waitFor(() => expect(api.addCard).toHaveBeenCalledTimes(1));

    installDeckWriteKeeper(pause.keeper);
    const next = store().addCard(card("Next"));
    fail(DOWN);
    await Promise.all([early, next]);

    expect(savedNames()).toEqual(["Sol Ring", "Arcane Signet", "Next"]);
    expect(shown()).toEqual(["Sol Ring", "Arcane Signet", "Next"]);
    expect(recordedToasts(toasts)).toEqual([
      ["error", "Could not add card. Please retry."],
    ]);
  });
});

describe("saving pause — another tab writes while an edit waits", () => {
  it.each([
    { what: "one version on, without the edit", version: 8, zone: "main" },
    { what: "two versions on, even with it", version: 9, zone: "sideboard" },
  ] as const)("does not claim the edit saved: $what", async (other) => {
    api.updateCardZone.mockRejectedValueOnce(DOWN);
    const moving = store().moveCardToZone("sol", "sideboard");
    await untilPaused();
    seed({
      version: other.version,
      cards: [{ ...row("sol", "Sol Ring"), zone: other.zone }],
    });

    pause.keeper.retry();
    await moving;
    await untilWorks();

    expect(api.updateCardZone).toHaveBeenCalledTimes(1);
    expect(deckOnScreen().cards[0]?.zone).toBe(other.zone);
    expect(recordedToasts(toasts)).toEqual([
      ["warning", expect.stringContaining("This deck was changed elsewhere")],
    ]);
    expect(onRecovered.mock.calls).toEqual([[false]]);
  });

  it("sends a waiting edit once when the player presses the button twice", async () => {
    api.updateDeck.mockRejectedValueOnce(DOWN);
    const renaming = store().renameDeck(DECK_ID, "Typed name");
    await untilPaused();

    pause.keeper.retry();
    pause.keeper.retry();
    await renaming;
    await untilWorks();

    expect(api.updateDeck).toHaveBeenCalledTimes(2);
  });
});
