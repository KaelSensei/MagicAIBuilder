/**
 * What happens to the player's edits while the site cannot save them (I-71
 * slice 11): they stay on screen, they are sent again until they are saved,
 * and none is saved twice.
 *
 * Sociable: the deck store, its write queue, the real deck client and the
 * in-memory deck API, which versions decks as the routes do (#1400). A site
 * that cannot save is an answer 500 or a cut connection. The attempts are made
 * through the "Try again now" order; `RETRY_DELAYS_MS` is tested on its own
 * below, on fake timers.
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
import { createSavingPause, RETRY_DELAYS_MS } from "./saving-pause";
import { useDeckStore } from "./store";

const api = installFakeDeckClient();
const toasts = recordToasts();

const DECK_ID = "deck-1";
const DATABASE_DOWN = new DeckApiRefusal(500, "Failed to save");
const CONNECTION_CUT = new TypeError("Failed to fetch");

function row(id: string, name: string): ApiDeckCard {
  return {
    id,
    deckId: DECK_ID,
    scryfallId: `${id}-printing`,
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
    type_line: "Basic Land — Island",
    oracle_text: "",
    color_identity: [],
    prices: { usd: null, usd_foil: null, eur: null },
    keywords: [],
    legalities: { commander: "legal" },
  };
}

const store = () => useDeckStore.getState();
const shown = () => store().decks[DECK_ID].cards.map(({ name }) => name);
const saved = () => api.savedDeck(DECK_ID)?.cards.map(({ name }) => name);

const onRecovered = vi.fn<(allSaved: boolean) => void>();
const onRefused = vi.fn<() => void>();

function installPause() {
  const pause = createSavingPause({
    readDeck: fetchDeck,
    onRecovered,
    onRefused,
  });
  installDeckWriteKeeper(pause.keeper);
  return pause;
}

let pause: ReturnType<typeof installPause>;

const untilPaused = () =>
  vi.waitFor(() =>
    expect(pause.state()).toMatchObject({ kind: "paused", isTrying: false })
  );
const untilWorks = () =>
  vi.waitFor(() => expect(pause.state()).toEqual({ kind: "works" }));

async function openDeck(cards: ApiDeckCard[]): Promise<void> {
  const deck: ApiDeck = {
    ...emptyApiDeck(DECK_ID, "Artifacts"),
    version: 7,
    cards,
  };
  api.seedDeck(deck);
  useDeckStore.setState({ decks: {}, activeDeckId: null, undoStack: [] });
  await store().setActiveDeck(DECK_ID);
}

beforeEach(async () => {
  localStorage.clear();
  toasts.mockClear();
  onRecovered.mockClear();
  onRefused.mockClear();
  pause = installPause();
  await openDeck([row("sol", "Sol Ring"), row("signet", "Arcane Signet")]);
});

afterEach(() => {
  installDeckWriteKeeper(undefined);
});

describe("saving pause — an edit the site cannot save", () => {
  it.each([
    { failure: "the database fails (500)", error: DATABASE_DOWN },
    { failure: "the connection is cut", error: CONNECTION_CUT },
  ])("stays on screen and is named when $failure", async ({ error }) => {
    api.addCard.mockRejectedValueOnce(error);

    const adding = store().addCard(card("Island"));
    await untilPaused();

    expect(shown()).toContain("Island");
    expect(pause.state()).toEqual({
      kind: "paused",
      unsaved: [{ card: "Island" }],
      isTrying: false,
    });
    expect(recordedToasts(toasts)).toEqual([]);

    pause.keeper.retry();
    await adding;
    await untilWorks();
    expect(saved()).toEqual(["Sol Ring", "Arcane Signet", "Island"]);
    expect(onRecovered.mock.calls).toEqual([[true]]);
  });

  it("is not saved twice when the site had saved it and only the answer was lost", async () => {
    api.addCard.mockImplementationOnce(async (...request) => {
      await api.addCard(...request);
      throw CONNECTION_CUT;
    });

    const adding = store().addCard(card("Island"));
    await untilPaused();
    const sent = api.addCard.mock.calls.length;
    pause.keeper.retry();
    await adding;
    await untilWorks();

    expect(saved()).toEqual(["Sol Ring", "Arcane Signet", "Island"]);
    expect(api.addCard).toHaveBeenCalledTimes(sent);
    // The row now carries the server's id, so the next edit of it is saved too.
    const savedId = api.savedDeck(DECK_ID)?.cards.at(-1)?.id;
    expect(store().decks[DECK_ID].cards.at(-1)?.id).toBe(savedId);
    await store().updateCardQuantity(savedId ?? "", 1);
    expect(api.savedDeck(DECK_ID)?.cards.at(-1)?.quantity).toBe(2);
  });

  it("is saved once when it was removed and only the answer was lost", async () => {
    api.removeCard.mockImplementationOnce(async (...request) => {
      await api.removeCard(...request);
      throw CONNECTION_CUT;
    });

    const removing = store().removeCard("sol");
    await untilPaused();
    const sent = api.removeCard.mock.calls.length;
    pause.keeper.retry();
    await removing;
    await untilWorks();

    expect(saved()).toEqual(["Arcane Signet"]);
    expect(shown()).toEqual(["Arcane Signet"]);
    expect(api.removeCard).toHaveBeenCalledTimes(sent);
  });

  it("waits with the edits made just before it, and all are saved in order", async () => {
    api.removeCard.mockRejectedValueOnce(DATABASE_DOWN);

    const edits = [
      store().removeCard("sol"),
      store().updateCardNotes("signet", "Turn two"),
      store().addCard(card("Island")),
    ];
    await untilPaused();
    expect(pause.state()).toMatchObject({
      unsaved: [
        { card: "Sol Ring" },
        { card: "Arcane Signet" },
        { card: "Island" },
      ],
    });

    pause.keeper.retry();
    await Promise.all(edits);
    await untilWorks();

    expect(saved()).toEqual(["Arcane Signet", "Island"]);
    expect(api.savedDeck(DECK_ID)?.cards[0]?.notes).toBe("Turn two");
    expect(onRecovered.mock.calls).toEqual([[true]]);
  });

  it("goes to the conflict message when another tab changed the deck meanwhile", async () => {
    api.addCard.mockRejectedValueOnce(DATABASE_DOWN);
    const adding = store().addCard(card("Island"));
    await untilPaused();
    api.seedDeck({
      ...emptyApiDeck(DECK_ID, "Artifacts"),
      version: 8,
      cards: [row("sol", "Sol Ring")],
    });

    pause.keeper.retry();
    await adding;
    await untilWorks();

    expect(shown()).toEqual(["Sol Ring"]);
    expect(recordedToasts(toasts)).toEqual([
      ["warning", expect.stringContaining("This deck was changed elsewhere")],
    ]);
    expect(onRecovered.mock.calls).toEqual([[false]]);
  });

  it("is taken back, and the player told, when the site reads the deck but keeps failing this write", async () => {
    api.addCard.mockRejectedValue(DATABASE_DOWN);
    const adding = store().addCard(card("Island"));

    for (let attempt = 0; attempt < 3; attempt += 1) {
      await untilPaused();
      pause.keeper.retry();
    }
    await adding;
    await untilWorks();

    expect(shown()).toEqual(["Sol Ring", "Arcane Signet"]);
    expect(recordedToasts(toasts)).toEqual([
      ["error", "Could not add card. Please retry."],
    ]);
    expect(onRecovered.mock.calls).toEqual([[false]]);
  });

  it("is refused at once, without waiting, when the server says no", async () => {
    api.addCard.mockRejectedValueOnce(new DeckApiRefusal(400, "Invalid"));

    await store().addCard(card("Island"));

    expect(pause.state()).toEqual({ kind: "works" });
    expect(recordedToasts(toasts)).toEqual([
      ["error", "Could not add card. Please retry."],
    ]);
  });

  it("is saved on a deck created in this page, whose version is not known yet", async () => {
    useDeckStore.setState(({ decks }) => ({
      decks: { [DECK_ID]: { ...decks[DECK_ID], version: undefined } },
    }));
    api.addCard.mockRejectedValueOnce(DATABASE_DOWN);

    const adding = store().addCard(card("Island"));
    await untilPaused();
    pause.keeper.retry();
    await adding;

    expect(saved()).toEqual(["Sol Ring", "Arcane Signet", "Island"]);
  });
});

describe("saving pause — edits made while saving is paused", () => {
  /** Leaves an added Island waiting. */
  async function pauseSaving(): Promise<void> {
    api.addCard.mockRejectedValueOnce(DATABASE_DOWN);
    void store().addCard(card("Island"));
    await untilPaused();
  }

  it("refuses a click, says so and leaves the deck as it was", async () => {
    await pauseSaving();

    await store().removeCard("sol");

    expect(shown()).toEqual(["Sol Ring", "Arcane Signet", "Island"]);
    expect(onRefused).toHaveBeenCalledTimes(1);
    expect(api.removeCard).not.toHaveBeenCalled();
    pause.keeper.retry();
    await untilWorks();
  });

  it("keeps what the player types, and the last value wins", async () => {
    await pauseSaving();

    const renames = [
      store().renameDeck(DECK_ID, "First name"),
      store().renameDeck(DECK_ID, "Last name"),
    ];
    expect(store().decks[DECK_ID].name).toBe("Last name");
    pause.keeper.retry();
    await Promise.all(renames);
    await untilWorks();

    expect(api.savedDeck(DECK_ID)?.name).toBe("Last name");
    expect(onRefused).not.toHaveBeenCalled();
  });

  it("sends the waiting edits, and claims nothing saved, when the player orders a save", async () => {
    await pauseSaving();

    await store().forceSave();
    await untilWorks();

    expect(shown()).toContain("Island");
    expect(saved()).toContain("Island");
    expect(recordedToasts(toasts)).toEqual([]);
  });

  it("asks before the page is left, and stops once everything is saved", async () => {
    const leaves = () =>
      window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
    expect(leaves()).toBe(true);

    await pauseSaving();
    expect(leaves()).toBe(false);

    pause.keeper.retry();
    await untilWorks();
    expect(leaves()).toBe(true);
  });
});

describe("saving pause — when it tries again", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /** One rename the site cannot save until `site.isUp`. */
  function heldRename() {
    const site = { isUp: false, reads: 0, writes: 0 };
    const lone = createSavingPause({
      onRecovered,
      onRefused,
      readDeck: async () => {
        site.reads += 1;
        if (!site.isUp) throw CONNECTION_CUT;
        return emptyApiDeck(DECK_ID, "Artifacts");
      },
    });
    const settled = lone.keeper.keep(
      {
        deckId: DECK_ID,
        subject: { part: "name" },
        whilePaused: "held",
        repeatable: true,
      },
      async () => {
        site.writes += 1;
        if (!site.isUp) throw CONNECTION_CUT;
        return {};
      },
      (deckId, write) => write({ deckId })
    );
    return { site, lone, settled };
  }

  it("tries by itself, further and further apart, and stops once saved", async () => {
    const { site, lone, settled } = heldRename();
    await vi.advanceTimersByTimeAsync(0);
    expect(lone.state()).toMatchObject({ kind: "paused" });

    let reads = 0;
    for (const delay of RETRY_DELAYS_MS) {
      await vi.advanceTimersByTimeAsync(delay - 1);
      expect(site.reads).toBe(reads);
      await vi.advanceTimersByTimeAsync(1);
      reads += 1;
      expect(site.reads).toBe(reads);
    }
    // Nothing is written while the deck cannot even be read.
    expect(site.writes).toBe(1);

    site.isUp = true;
    await vi.advanceTimersByTimeAsync(RETRY_DELAYS_MS.at(-1) ?? 0);
    await settled;
    await vi.advanceTimersByTimeAsync(1);
    expect(lone.state()).toEqual({ kind: "works" });
    expect(site.writes).toBe(2);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(site.writes).toBe(2);
  });

  it("tries as soon as the browser is back online", async () => {
    const { site, settled } = heldRename();
    await vi.advanceTimersByTimeAsync(0);
    site.isUp = true;

    window.dispatchEvent(new Event("online"));
    await settled;

    expect(site.writes).toBe(2);
  });
});
