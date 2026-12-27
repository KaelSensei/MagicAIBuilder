/**
 * Undo in the builder takes a reviewed change set back whole (I-57 requirement 4.4): one press, one
 * request, the deck read again, and a card changed since named.
 *
 * Sociable: the real store, write queue and clients run. MSW serves the saved deck and answers the
 * revert route.
 */
import { http, HttpResponse, type JsonBodyType } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiDeck, ApiDeckCard } from "@/lib/db/deck-api";
import { useDeckStore } from "@/lib/deck/store";
import { emptyApiDeck } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { recordToasts } from "@/test/toast-recorder";
import { recordedToasts } from "@/test/toast-text";

const toasts = recordToasts();
let savedDeck: ApiDeck;
const server = setupMsw(
  http.get("*/api/decks/deck-1", () => HttpResponse.json(savedDeck))
);
const store = () => useDeckStore.getState();
const DECK_ID = "deck-1";
const REVERT = "*/api/decks/deck-1/change-sets/set-1/revert";

const opt = (scryfallId: string): ApiDeckCard => ({
  id: "Opt",
  deckId: DECK_ID,
  scryfallId,
  name: "Opt",
  manaCost: "{U}",
  cmc: 1,
  typeLine: "Instant",
  oracleText: "",
  colorIdentity: ["U"],
  isGameChanger: false,
  isBanned: false,
  price: null,
  imageUri: "",
  artCropUri: "",
  category: "draw",
  quantity: 1,
  notes: null,
  isCommander: false,
  isPartner: false,
  zone: "main",
});
const saveDeck = (version: number, scryfallId: string) => {
  savedDeck = {
    ...emptyApiDeck(DECK_ID),
    version,
    cards: [opt(scryfallId)],
  };
};
const shown = () => store().decks[DECK_ID]?.cards[0]?.scryfallId;

/** The route's answer; `onRevert` is what it does to the saved deck. Returns the bodies it was sent. */
function serverAnswers(
  body: JsonBodyType,
  { status = 200, onRevert = () => {} } = {}
): unknown[] {
  const asked: unknown[] = [];
  server.use(
    http.post(REVERT, async ({ request }) => {
      asked.push(await request.json());
      onRevert();
      return HttpResponse.json(body, { status });
    })
  );
  return asked;
}

beforeEach(async () => {
  vi.clearAllMocks();
  saveDeck(8, "new");
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  await store().setActiveDeck(DECK_ID);
  useDeckStore.setState({
    undoStack: [{ type: "CHANGE_SET", deckId: DECK_ID, changeSetId: "set-1" }],
  });
});

describe("undoing a change set", () => {
  it("takes it back in one request, on the version on screen, and shows the deck as it is saved", async () => {
    const asked = serverAnswers(
      { kept: [] },
      { onRevert: () => saveDeck(9, "old") }
    );

    await store().undo();

    expect(asked).toEqual([{ expectedVersion: 8 }]);
    expect(shown()).toBe("old");
    expect(store().decks[DECK_ID]?.version).toBe(9);
    expect(store().undoStack).toEqual([]);
    expect(recordedToasts(toasts)).toEqual([["info", "↩ Undo applied"]]);
  });

  it("names the cards the player has changed since", async () => {
    serverAnswers({ kept: [{ name: "Opt", why: "edited" }] });

    await store().undo();

    expect(recordedToasts(toasts)).toEqual([
      ["info", "Undone, except for the cards you have changed since: Opt."],
    ]);
  });

  it("reads the deck again, and undoes nothing, when it was changed elsewhere", async () => {
    saveDeck(12, "elsewhere");
    serverAnswers(
      { preview: { version: 12, moves: [], kept: [] } },
      { status: 409 }
    );

    await store().undo();

    expect(shown()).toBe("elsewhere");
    expect(store().undoStack).toEqual([]);
    expect(recordedToasts(toasts)).toEqual([
      ["warning", expect.stringContaining("This deck was changed elsewhere")],
    ]);
  });

  it("can be tried again after a failure", async () => {
    serverAnswers({ error: "no" }, { status: 500 });

    await store().undo();

    expect(shown()).toBe("new");
    expect(store().undoStack).toHaveLength(1);
    expect(recordedToasts(toasts)).toEqual([
      ["error", "Could not save card printing. Try again."],
    ]);
  });
});
