/**
 * Opening a published precon as the player's own deck (I-17 requirement 2.1).
 * What happens to a guest's own deck is tested with the samples, which open the
 * same way (`onboarding/open-sample-deck.test.ts`).
 *
 * Sociable: the deck store and the browser storage are real; MSW stands for
 * Scryfall and the deck API.
 */
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { countDeckCards } from "@/lib/deck/deck-size";
import { loadGuestDeck } from "@/lib/deck/guest-deck";
import { readDecksAside } from "@/lib/deck/guest-decks-aside";
import { useDeckStore } from "@/lib/deck/store";
import { setupMsw } from "@/test/msw";
import { sampleCards } from "@/test/sample-cards";
import { FOUNDATIONS_COMMANDER_LISTS } from "./foundations-commander/lists";
import { cardLinesOf } from "./foundations-commander/sealed-list";
import { openWorkingCopy } from "./open-working-copy";

let posted: unknown[] = [];

setupMsw(
  http.post("https://api.scryfall.com/cards/collection", () =>
    HttpResponse.json({
      object: "list",
      not_found: [],
      data: FOUNDATIONS_COMMANDER_LISTS.flatMap(sampleCards),
    })
  ),
  http.post("/api/decks", async ({ request }) => {
    posted.push(await request.json());
    return HttpResponse.json({ id: "deck-9", name: "copy" });
  })
);

beforeEach(() => {
  posted = [];
  localStorage.clear();
  useDeckStore.setState(useDeckStore.getInitialState(), true);
});

function requestFor(name: string, isSignedIn: boolean) {
  const list = FOUNDATIONS_COMMANDER_LISTS.find((deck) => deck.name === name);
  if (list === undefined) throw new Error(`No list named ${name}`);
  const words = { name, description: "Copy.", tags: [] };
  return { list: cardLinesOf(list), isSignedIn, words };
}

describe("opening a precon as one's own deck", () => {
  it.each(FOUNDATIONS_COMMANDER_LISTS.map(({ name }) => name))(
    "gives a guest the 100 cards of %s, named after the deck",
    async (name) => {
      await expect(
        openWorkingCopy(requestFor(name, false))
      ).resolves.toMatchObject({ kind: "opened", deckId: "guest" });

      const kept = loadGuestDeck();
      expect(kept).toMatchObject({ name, tags: [] });
      expect(kept && countDeckCards(kept)).toBe(100);
    }
  );

  it("replaces a precon left as it was opened with the next one", async () => {
    await openWorkingCopy(requestFor("Keen Engineering", false));

    await expect(
      openWorkingCopy(requestFor("Wretched Ranks", false))
    ).resolves.toMatchObject({ setAside: null });
    expect(readDecksAside()).toEqual([]);
  });

  it("saves a new account deck for a signed-in player", async () => {
    await expect(
      openWorkingCopy(requestFor("Reign of Dragons", true))
    ).resolves.toEqual({ kind: "opened", deckId: "deck-9", setAside: null });

    expect(posted).toHaveLength(1);
    expect(posted[0]).toMatchObject({
      name: "Reign of Dragons",
      commanderName: "Lathliss, Dragon Queen",
    });
    expect(loadGuestDeck()).toBeNull();
  });
});
