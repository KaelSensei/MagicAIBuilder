/**
 * A card added by its name alone follows the printing rule its player saved
 * (I-57 slice 5, requirements 2.1 to 2.4), without the add waiting for it.
 *
 * Sociable: the real deck store, deck client and rule client run over MSW; the
 * in-memory deck API answers the deck routes, and the test holds the rule
 * route's answer. The rows are read from what the API stored.
 */
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { useCollectionStore } from "@/lib/collection/store";
import type { ApiDeckCard } from "@/lib/db/deck-api";
import type { DeckFormat } from "@/lib/deck/formats";
import { createGuestDeck } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import type { PrintingColumns } from "@/lib/deck/types";
import type { RuledPrintingsAnswer } from "@/lib/printing/ruled-printing";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aDeckCard } from "@/test/builders/card";
import { aScryfallCard } from "@/test/builders/scryfall";
import { deckApiHandlers } from "@/test/fake-deck-client";
import {
  createInMemoryDeckApi,
  DeckApiRefusal,
  emptyApiDeck,
} from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { recordToasts } from "@/test/toast-recorder";

const DECK_ID = "deck-1";
const ResolveBody = z.object({ names: z.array(z.string()) });
const BOLT = aScryfallCard({
  id: "00000000-0000-4000-8000-0000000002a0",
  name: "Lightning Bolt",
  type_line: "Instant",
});
const OLDEST: PrintingColumns = {
  scryfallId: "00000000-0000-4000-8000-000000000a11",
  imageUri: "https://cards.scryfall.io/grid/front/0/0/oldest.webp",
  artCropUri: "https://cards.scryfall.io/art/front/0/0/oldest.webp",
  price: 500,
  priceEur: 420,
  printingSource: "rule",
};
const PICKED = aScryfallCard({
  ...BOLT,
  id: "00000000-0000-4000-8000-00000000901c",
});

const api = createInMemoryDeckApi();
/** What the rule route answers, and the names of each request it got. */
let answer: () => Promise<RuledPrintingsAnswer | null>;
let asked: string[][] = [];
setupMsw(
  http.post("/api/printings/resolve", async ({ request }) => {
    asked.push(ResolveBody.parse(await request.json()).names);
    const given = await answer();
    return given
      ? HttpResponse.json(given)
      : HttpResponse.json({ error: "down" }, { status: 502 });
  }),
  ...deckApiHandlers(api)
);
const toasts = recordToasts();

const store = () => useDeckStore.getState();
const shownRow = () => store().decks[DECK_ID]?.cards[0];
const savedSources = () =>
  (api.savedDeck(DECK_ID)?.cards ?? []).map(
    (row) => `${row.scryfallId} ${row.printingSource}`
  );

const rules = (columns: PrintingColumns = OLDEST): RuledPrintingsAnswer => ({
  hasRule: true,
  printings: [{ name: BOLT.name, columns }],
});

/**
 * Holds the rule's answer until the test gives it, which waits for the question: on a slow machine
 * it would otherwise be asked during the next test.
 */
function heldAnswer() {
  let resolveHeld: (value: RuledPrintingsAnswer | null) => void = () => undefined;
  const held = new Promise<RuledPrintingsAnswer | null>((resolve) => {
    resolveHeld = resolve;
  });
  answer = () => held;
  const give = async (value: RuledPrintingsAnswer | null) => {
    await vi.waitFor(() => expect(asked).not.toEqual([]));
    resolveHeld(value);
  };
  return { give };
}

async function openDeck(
  format: DeckFormat = "commander",
  rows: readonly ApiDeckCard[] = []
): Promise<void> {
  api.seedDeck({ ...emptyApiDeck(DECK_ID), format, cards: [...rows] });
  await store().setActiveDeck(DECK_ID);
}

/** Lets every answer, and what follows it, arrive. */
const settled = () => new Promise((resolve) => setTimeout(resolve, 60));

beforeEach(() => {
  // The rule client remembers when it last asked, and that a player has no rule.
  vi.resetModules();
  api.reset();
  toasts.mockClear();
  asked = [];
  answer = async () => rules();
  useCollectionStore.setState({ collectionCards: {}, collectionCardsFoil: {} });
  useDeckStore.setState({
    decks: {},
    activeDeckId: null,
    undoStack: [],
    gameChangerNames: new Set(),
    bannedNames: new Set(),
  });
});

describe("a player who saved no rule", () => {
  beforeEach(() => {
    answer = async () => ({ hasRule: false, printings: [] });
  });

  it("gets the printing they get today, and is not asked about for each card", async () => {
    await openDeck();

    await store().addCard(BOLT);
    await settled();
    await store().addCard(aScryfallCard({ id: "sol", name: "Sol Ring" }));
    await settled();

    expect(savedSources()).toEqual([`${BOLT.id} legacy`, "sol legacy"]);
    expect(api.updateCardPrinting).not.toHaveBeenCalled();
    expect(asked).toEqual([["Lightning Bolt"]]);
  });

  it("asks nothing for a guest", async () => {
    const guestDeck = createGuestDeck();
    useDeckStore.setState({
      decks: { [guestDeck.id]: guestDeck },
      activeDeckId: guestDeck.id,
    });

    await store().addCard(BOLT);
    await settled();

    expect(asked).toEqual([]);
  });
});

describe("a card added by its name, under a saved rule", () => {
  it("is saved at once, then takes the rule's printing, its images, price and reason", async () => {
    const { give } = heldAnswer();
    await openDeck();

    const result = await store().addCard(BOLT);

    expect(result).toEqual({ kind: "added" });
    expect(savedSources()).toEqual([`${BOLT.id} legacy`]);

    await give(rules());

    await vi.waitFor(() =>
      expect(savedSources()).toEqual([`${OLDEST.scryfallId} rule`])
    );
    expect(shownRow()).toMatchObject(OLDEST);
    expect(api.savedDeck(DECK_ID)?.cards[0]).toMatchObject(OLDEST);
    await vi.waitFor(() => expect(store().isSyncing).toBe(false));
  });

  it("does the same in Considering", async () => {
    await openDeck();

    await store().addToMaybeboard(BOLT);

    await vi.waitFor(() =>
      expect(savedSources()).toEqual([`${OLDEST.scryfallId} rule`])
    );
  });

  it("is taken back whole by one undo", async () => {
    await openDeck();
    await store().addCard(BOLT);
    await vi.waitFor(() => expect(savedSources()[0]).toContain("rule"));

    await store().undo();

    expect(savedSources()).toEqual([]);
    expect(store().undoStack).toEqual([]);
  });

  it("stays out of the deck when it is undone before the rule answers", async () => {
    const { give } = heldAnswer();
    await openDeck();
    await store().addCard(BOLT);

    await store().undo();
    await give(rules());
    await settled();

    expect(savedSources()).toEqual([]);
    expect(api.updateCardPrinting).not.toHaveBeenCalled();
  });

  it("carries the deck's version from write to write: nothing is refused as stale", async () => {
    await openDeck();

    await store().addCard(BOLT);
    await store().addCard(aScryfallCard({ id: "sol", name: "Sol Ring" }));
    await vi.waitFor(() => expect(savedSources()[0]).toContain("rule"));

    expect(savedSources()).toHaveLength(2);
    expect(toasts).not.toHaveBeenCalled();
  });
});

describe("a printing the player picked", () => {
  it("is never replaced", async () => {
    await openDeck();

    await store().addCard(PICKED, { printing: "explicit" });
    await settled();

    expect(savedSources()).toEqual([`${PICKED.id} explicit`]);
    expect(asked).toEqual([]);
  });

  it("wins over an answer that arrives after it", async () => {
    const { give } = heldAnswer();
    await openDeck();
    await store().addCard(BOLT);
    const rowId = shownRow()?.id ?? "";

    await store().swapCardPrinting(rowId, PICKED);
    await give(rules());
    await settled();

    expect(savedSources()).toEqual([`${PICKED.id} explicit`]);
  });

  it("wins even when it is the printing the row already had", async () => {
    const { give } = heldAnswer();
    await openDeck();
    await store().addCard(BOLT);

    await store().swapCardPrinting(shownRow()?.id ?? "", BOLT);
    await give(rules());
    await settled();

    expect(savedSources()).toEqual([`${BOLT.id} explicit`]);
  });

  it("does not get a second row of its own printing", async () => {
    const { give } = heldAnswer();
    await openDeck("modern");
    await store().addCard(BOLT);
    await store().addCard(PICKED, { printing: "explicit" });

    await give(rules({ ...OLDEST, scryfallId: PICKED.id }));
    await settled();

    expect(savedSources()).toEqual([
      `${BOLT.id} legacy`,
      `${PICKED.id} explicit`,
    ]);
  });
});

describe("a rule that gives no printing", () => {
  it.each([
    ["the server fails", null],
    ["Scryfall did not answer for the card", { hasRule: true, printings: [] }],
  ])("leaves the card as it was added when %s, silently", async (_, given) => {
    answer = async () => given;
    await openDeck();

    await store().addCard(BOLT);
    await settled();

    expect(asked).toHaveLength(1);
    expect(savedSources()).toEqual([`${BOLT.id} legacy`]);
    expect(toasts).not.toHaveBeenCalled();
  });

  it("gives the row its printing back, silently, when the change is not saved", async () => {
    await openDeck();
    api.updateCardPrinting.mockRejectedValueOnce(new DeckApiRefusal(500));

    await store().addCard(BOLT);
    await vi.waitFor(() => expect(api.updateCardPrinting).toHaveBeenCalled());
    await settled();

    expect(shownRow()).toMatchObject({
      scryfallId: BOLT.id,
      printingSource: "legacy",
    });
    expect(savedSources()).toEqual([`${BOLT.id} legacy`]);
    expect(toasts).not.toHaveBeenCalled();
  });
});

it("shows both faces of a double-faced card in the new printing", async () => {
  const delver: ScryfallCard = aScryfallCard({
    id: "00000000-0000-4000-8000-0000000de1fe",
    name: "Delver of Secrets // Insectile Aberration",
    type_line: "Creature — Human Wizard // Creature — Human Insect",
    layout: "transform",
    image_uris: undefined,
    card_faces: [
      { name: "Delver of Secrets", mana_cost: "{U}" },
      { name: "Insectile Aberration", mana_cost: "" },
    ],
  });
  answer = async () => ({
    hasRule: true,
    printings: [{ name: delver.name, columns: OLDEST }],
  });
  await openDeck();

  await store().addCard(delver);

  await vi.waitFor(() =>
    expect(shownRow()?.cardFaces?.[0].imageUri).toBe(OLDEST.imageUri)
  );
  expect(shownRow()?.cardFaces?.[1]).toMatchObject({
    name: "Insectile Aberration",
    imageUri: expect.stringContaining(`/back/0/0/${OLDEST.scryfallId}`),
  });
});

it("adds a listed card in the printing the rule already gave, to the row its name has", async () => {
  await openDeck("modern", [
    {
      ...aDeckCard({ name: BOLT.name, typeLine: "Instant" }),
      id: "bolt-row",
      deckId: DECK_ID,
      scryfallId: PICKED.id,
      printingSource: "explicit",
      isCommander: false,
      isPartner: false,
    },
  ]);

  await store().addCard(BOLT, { printing: OLDEST });
  await store().addCard(BOLT, { printing: OLDEST, zone: "sideboard" });

  expect(savedSources()).toEqual([
    `${PICKED.id} explicit`,
    `${OLDEST.scryfallId} rule`,
  ]);
  expect(asked).toEqual([]);
});

describe("a card of the command zone, under a saved rule", () => {
  /** A legend that fits every slot: CR 702.124h (partner) and CR 702.139a (companion). */
  const LEGEND = aScryfallCard({
    ...BOLT,
    type_line: "Legendary Creature — Elemental",
    oracle_text: "Partner\nCompanion — Your starting deck is all instants.",
    keywords: ["Partner", "Companion"],
  });
  const LEADER = aScryfallCard({
    ...LEGEND,
    id: "00000000-0000-4000-8000-0000000001ea",
    name: "Leading Bolt",
  });

  it.each([
    ["commander", () => store().setCommander(LEGEND)],
    ["partner", () => store().setPartner(LEGEND)],
    ["companion", () => store().setCompanion(LEGEND)],
  ] as const)(
    "is saved at once as the %s, then the row and the deck take the rule's printing",
    async (slot, seat) => {
      const { give } = heldAnswer();
      await openDeck();
      if (slot !== "commander") await store().setCommander(LEADER, "explicit");

      await seat();
      expect(savedSources()).toContain(`${LEGEND.id} legacy`);
      await give(rules());

      await vi.waitFor(() =>
        expect(savedSources()).toContain(`${OLDEST.scryfallId} rule`)
      );
      expect(store().decks[DECK_ID]?.[slot]).toMatchObject(OLDEST);
      expect(savedSources()).toHaveLength(slot === "commander" ? 1 : 2);
      await vi.waitFor(() => expect(store().isSyncing).toBe(false));
      expect(toasts).not.toHaveBeenCalled();
    }
  );

  it("is taken back whole by one undo", async () => {
    await openDeck();
    await store().setCommander(LEGEND);
    await vi.waitFor(() => expect(savedSources()[0]).toContain("rule"));

    await store().undo();

    expect(savedSources()).toEqual([]);
    expect(store().decks[DECK_ID]?.commander).toBeNull();
  });

  it("keeps the printing the player picked, and asks nothing", async () => {
    await openDeck();

    await store().setCommander(LEGEND, "explicit");
    await settled();

    expect(savedSources()).toEqual([`${LEGEND.id} explicit`]);
    expect(asked).toEqual([]);
  });

  it("leaves its slot's next card alone when the answer comes late", async () => {
    const { give } = heldAnswer();
    await openDeck();
    await store().setCommander(LEGEND);

    await store().setCommander(LEADER, "explicit");
    await give(rules());
    await settled();

    expect(savedSources()).toEqual([`${LEADER.id} explicit`]);
    expect(api.updateCardPrinting).not.toHaveBeenCalled();
  });

  it("keeps the printing it has in the list when it is promoted from there", async () => {
    await openDeck();
    await store().addCard(LEGEND, { printing: "explicit" });

    await store().promoteToCommander(shownRow()?.id ?? "");
    await settled();

    expect(savedSources()).toEqual([`${LEGEND.id} explicit`]);
    expect(asked).toEqual([]);
  });
});
