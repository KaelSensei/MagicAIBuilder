/**
 * Every way a card enters a deck follows its player's saved printing rule, or
 * says here why it does not (I-57 requirement 3.1).
 *
 * Three lists hold every entry point: the deck store's actions, the modules
 * that write deck rows, and the callers that tell the store not to ask the
 * rule. A new one fails this file until it is listed; one listed as following
 * the rule is run, under a rule and without one. Without a saved rule each
 * gives the printing it gave before the rule existed (D-46, 2026-12-27).
 *
 * Sociable: the real store, deck client and rule client run over MSW, with the
 * in-memory deck API behind the deck routes.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, sep } from "node:path";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { useCollectionStore } from "@/lib/collection/store";
import { addCardToOtherDeck } from "@/lib/deck/add-to-other-deck-write";
import { createGuestDeck } from "@/lib/deck/guest-deck";
import { useDeckStore, type DeckStore } from "@/lib/deck/store";
import { makeDeckCard } from "@/lib/deck/store-card-faces";
import type { RuledPrintingsAnswer } from "@/lib/printing/ruled-printing";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aCollectionCard } from "@/test/builders/collection";
import { aScryfallCard } from "@/test/builders/scryfall";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi, emptyApiDeck } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { importCardsInBatches, tryResolveCommander } from "./built-deck-import";
import { importIntoDeck } from "./deck-import";
import { printingsForOpenDeck } from "./printings-for-open-deck";

const DECK_ID = "deck-1";
const OTHER_DECK_ID = "deck-2";

/** A legendary creature that fits any slot: CR 702.124h (partner) and CR 702.139a (companion). */
const cardWith = (id: string, name: string): ScryfallCard =>
  aScryfallCard({
    id,
    name,
    type_line: "Legendary Creature — Cat",
    oracle_text: "Partner\nCompanion — Your starting deck is all cats.",
    keywords: ["Partner", "Companion"],
  });
const CAT = cardWith("found", "Test Cat");
const OWNED_CAT = cardWith("owned", CAT.name);
const LEADER = cardWith("leader", "Leading Cat");
const RULED = {
  scryfallId: "ruled",
  imageUri: "https://cards.scryfall.io/ruled.webp",
  artCropUri: "",
  price: 1,
  priceEur: 0.8,
  printingSource: "rule",
} as const;

const api = createInMemoryDeckApi();
const Names = z.object({ deckId: z.string(), names: z.array(z.string()) });
const NO_RULE: RuledPrintingsAnswer = { hasRule: false, printings: [] };
/** What the rule route answers for the cards named; null when it fails. */
let answer: (names: readonly string[]) => RuledPrintingsAnswer | null;
let asked: string[][] = [];
/** The deck each request named: the one whose rule decides (slice 10). */
let askedFor: string[] = [];
setupMsw(
  http.post("/api/printings/resolve", async ({ request }) => {
    const { deckId, names } = Names.parse(await request.json());
    asked.push(names);
    askedFor.push(deckId);
    const given = answer(names);
    return given
      ? HttpResponse.json(given)
      : new HttpResponse(null, { status: 502 });
  }),
  // The shared card cache answers each lookup of the card, by its name or its id.
  http.get("/api/cache/cards", ({ request }) => {
    const id = new URL(request.url).searchParams.get("id");
    return HttpResponse.json({ data: id === OWNED_CAT.id ? OWNED_CAT : CAT });
  }),
  http.get("https://api.scryfall.com/cards/named", () =>
    HttpResponse.json(CAT)
  ),
  http.post("https://api.scryfall.com/cards/collection", () =>
    HttpResponse.json({ object: "list", not_found: [], data: [CAT] })
  ),
  ...deckApiHandlers(api)
);

const store = () => useDeckStore.getState();

type StoreAction = {
  [Key in keyof DeckStore]: DeckStore[Key] extends (...args: never[]) => unknown
    ? Key
    : never;
}[keyof DeckStore];

/** One entry point, run with {@link CAT}, and the printing it gives without a rule. */
interface EntryPoint {
  readonly add: () => Promise<unknown>;
  readonly today: "found: legacy" | "owned: owned";
  /** The deck the card goes to, when it is not the open one. */
  readonly deckId?: string;
}

/** The store's actions that add a card nobody chose the printing of. */
const FOLLOWING_ACTIONS = {
  addCard: { add: () => store().addCard(CAT), today: "owned: owned" },
  addDeckCard: {
    // The wizard asks for its whole list, then hands the store each answer.
    add: () =>
      importCardsInBatches([{ name: CAT.name, category: "x", quantity: 1 }], {
        addDeckCard: (card, options) => store().addDeckCard(card, options),
        printingsByRule: printingsForOpenDeck,
        onProgress: () => undefined,
        mayWrite: () => true,
      }),
    today: "owned: owned",
  },
  addToMaybeboard: {
    add: () => store().addToMaybeboard(CAT),
    today: "found: legacy",
  },
  setCommander: {
    add: () => store().setCommander(CAT),
    today: "found: legacy",
  },
  setPartner: { add: () => store().setPartner(CAT), today: "found: legacy" },
  setCompanion: {
    add: () => store().setCompanion(CAT),
    today: "found: legacy",
  },
  applyBulkEdit: {
    add: () =>
      store().applyBulkEdit({
        removedCardIds: [],
        quantityChanges: [],
        printingChanges: [],
        additions: [{ card: CAT, quantity: 1, zone: "main" }],
        commandZone: null,
      }),
    today: "owned: owned",
  },
} as const satisfies Partial<Record<StoreAction, EntryPoint>>;

/** The actions that write a card and keep its printing, and why. */
const KEEPING_ACTIONS = {
  duplicateDeck: "a copy of the player's own deck (3.3)",
  promoteToCommander: "a card of the deck that changes place (2.6)",
  swapCardPrinting: "the printing the player picks (2.1)",
  undo: "a card that comes back as it was",
  updateCardQuantity: "one more copy of a row the deck has (2.6)",
} as const satisfies Partial<Record<StoreAction, string>>;

/** The actions that bring no card into a deck. */
const ACTIONS_WITHOUT_A_CARD = [
  "addTag",
  "bulkMoveToZone",
  "bulkRemoveCards",
  "bulkSetCategory",
  "clearCommander",
  "createDeck",
  "deleteDeck",
  "forceSave",
  "forgetGuestDeck",
  "getActiveDeck",
  "loadDecks",
  "moveCardToZone",
  "moveToDeck",
  "moveToMaybeboard",
  "reloadActiveDeck",
  "reloadDeckOnNextOpen",
  "removeCard",
  "removeFromMaybeboard",
  "removeTag",
  "renameDeck",
  "setActiveDeck",
  "setBannedNames",
  "setBudget",
  "setFormat",
  "setGameChangerNames",
  "setGroupBy",
  "setManualBracket",
  "setNotAsCommanderNames",
  "setSearchViewMode",
  "setSortDirection",
  "setSortField",
  "setSortPreference",
  "setTargetBracket",
  "setTheme",
  "syncOpenDeckWithAccount",
  "updateCardCategory",
  "updateCardNotes",
  "updateDeckDescription",
] as const satisfies readonly StoreAction[];

const BULK_ZONE = (slot: "commander" | "partner" | "companion") => () =>
  store().applyBulkEdit({
    removedCardIds: [],
    quantityChanges: [],
    printingChanges: [],
    additions: [],
    commandZone: {
      clearedSlots: [slot],
      cards: [{ card: CAT, slot }],
      patch: {
        commanderId: slot === "commander" ? CAT.id : LEADER.id,
        commanderName: LEADER.name,
        partnerId: slot === "partner" ? CAT.id : null,
        companionId: slot === "companion" ? CAT.id : null,
        pairingType: "none",
      },
    },
  });

const importOf = (
  plan: Partial<Parameters<typeof importIntoDeck>[0]>
): Promise<unknown> =>
  importIntoDeck(
    { commandZone: [], lines: [], ...plan },
    {
      ...store(),
      openDeck: () => store().decks[DECK_ID],
      printingsByRule: printingsForOpenDeck,
    }
  );

/** The ways in that are more than one store action. */
const OTHER_WAYS_IN: Readonly<Record<string, EntryPoint>> = {
  "a decklist line": {
    add: () => importOf({ lines: [{ card: CAT, quantity: 1, zone: "main" }] }),
    today: "owned: owned",
  },
  "a decklist's commander": {
    add: () => importOf({ commandZone: [{ slot: "commander", card: CAT }] }),
    today: "found: legacy",
  },
  "a decklist's partner": {
    add: () => importOf({ commandZone: [{ slot: "partner", card: CAT }] }),
    today: "found: legacy",
  },
  "a decklist's companion": {
    add: () => importOf({ commandZone: [{ slot: "companion", card: CAT }] }),
    today: "found: legacy",
  },
  "Bulk Edit's commander": {
    add: BULK_ZONE("commander"),
    today: "found: legacy",
  },
  "Bulk Edit's partner": { add: BULK_ZONE("partner"), today: "found: legacy" },
  "Bulk Edit's companion": {
    add: BULK_ZONE("companion"),
    today: "found: legacy",
  },
  "the AI wizard's commander": {
    add: () =>
      tryResolveCommander(CAT.name, {
        setCommander: store().setCommander,
        printingsByRule: printingsForOpenDeck,
        mayWrite: () => true,
      }),
    today: "found: legacy",
  },
  "a card of the open deck added to another deck": {
    add: () =>
      addCardToOtherDeck({
        card: { ...makeDeckCard(CAT), printingSource: "legacy" },
        deckId: OTHER_DECK_ID,
        zone: "main",
      }),
    today: "found: legacy",
    deckId: OTHER_DECK_ID,
  },
};

const ENTRY_POINTS: readonly (readonly [string, EntryPoint])[] = [
  ...Object.entries(FOLLOWING_ACTIONS),
  ...Object.entries(OTHER_WAYS_IN),
];

/** The rows of the card the server holds, in either deck. */
const savedRows = () =>
  [DECK_ID, OTHER_DECK_ID]
    .flatMap((id) => api.savedDeck(id)?.cards ?? [])
    .filter(({ name }) => name === CAT.name)
    .map(
      ({ scryfallId, printingSource }) => `${scryfallId}: ${printingSource}`
    );

/** Lets every answer, and what follows it, arrive. */
const settled = () => new Promise((resolve) => setTimeout(resolve, 60));

beforeEach(async () => {
  // The rule client remembers that a player has no rule.
  vi.resetModules();
  api.reset();
  asked = [];
  answer = (names) => ({
    hasRule: true,
    printings: names.map((name) => ({ name, columns: RULED })),
  });
  useCollectionStore.setState({
    collectionCards: {
      owned: aCollectionCard({ scryfallId: OWNED_CAT.id, name: CAT.name }),
    },
    collectionCardsFoil: {},
  });
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  api.seedDeck(emptyApiDeck(DECK_ID));
  api.seedDeck(emptyApiDeck(OTHER_DECK_ID));
  await store().setActiveDeck(DECK_ID);
  // A partner needs a commander (CR 702.124), and so does a companion here (CR 702.139b).
  await store().setCommander(LEADER, "explicit");
  asked = [];
  askedFor = [];
});

describe.each(ENTRY_POINTS)("%s", (_, { add, today, deckId = DECK_ID }) => {
  it("gives the printing of the rule in force in the deck the card goes to", async () => {
    await add();

    await vi.waitFor(() => expect(savedRows()).toEqual(["ruled: rule"]));
    expect(asked).toEqual([[CAT.name]]);
    expect(askedFor).toEqual([deckId]);
  });

  // Slice 11: the pin goes before the rule, and does not need one.
  it("gives the printing the player pinned, though they saved no rule", async () => {
    answer = (names) => ({
      hasRule: false,
      pins: { lost: [] },
      printings: names.map((name) => ({
        name,
        columns: { ...RULED, scryfallId: "pinned", printingSource: "pin" },
      })),
    });

    await add();

    await vi.waitFor(() => expect(savedRows()).toEqual(["pinned: pin"]));
  });

  it("gives the printing of today to a player who pinned other cards only", async () => {
    answer = () => ({ ...NO_RULE, pins: { lost: [] } });

    await add();
    await settled();

    expect(savedRows()).toEqual([today]);
  });

  it("gives the printing of today to a player who saved no rule", async () => {
    answer = () => NO_RULE;

    await add();
    await settled();

    expect(savedRows()).toEqual([today]);
  });

  it("gives the printing of today when Scryfall gives the rule nothing to choose from", async () => {
    answer = () => ({ hasRule: true, printings: [] });
    await add();
    await settled();
    expect(savedRows()).toEqual([today]);
  });

  it("gives the printing of today when our server does not answer", async () => {
    answer = () => null;
    await add();
    await settled();
    expect(savedRows()).toEqual([today]);
  });
});

it.each([
  ["setCommander", () => store().setCommander(CAT)],
  ["addCard", () => store().addCard(CAT)],
])("%s asks nothing for a guest", async (_, add) => {
  const guestDeck = createGuestDeck();
  useDeckStore.setState({
    decks: { [guestDeck.id]: guestDeck },
    activeDeckId: guestDeck.id,
  });

  await add();
  await settled();

  expect(asked).toEqual([]);
});

it.each(["explicit", "source", "pin"] as const)(
  "a card of the open deck whose printing is %s takes that very printing to another deck",
  async (printingSource) => {
    await addCardToOtherDeck({
      card: { ...makeDeckCard(CAT), printingSource },
      deckId: OTHER_DECK_ID,
      zone: "main",
    });

    expect(savedRows()).toEqual([`found: ${printingSource}`]);
    expect(asked).toEqual([]);
  }
);

describe("a card of the open deck whose printing the player owns", () => {
  const addOwned = () =>
    addCardToOtherDeck({
      card: { ...makeDeckCard(CAT), printingSource: "owned" },
      deckId: OTHER_DECK_ID,
      zone: "main",
    });

  it("goes to another deck as it is, before the rule (2.1)", async () => {
    await addOwned();

    expect(savedRows()).toEqual(["found: owned"]);
  });

  it("gives way to a pin", async () => {
    answer = () => ({
      hasRule: false,
      pins: { lost: [] },
      printings: [
        { name: CAT.name, columns: { ...RULED, printingSource: "pin" } },
      ],
    });

    await addOwned();

    expect(savedRows()).toEqual(["ruled: pin"]);
  });
});

const SOURCE = join(__dirname, "..", "..");
const modules = readdirSync(SOURCE, { recursive: true, encoding: "utf8" })
  .map((path) => path.split(sep).join("/"))
  .filter(
    (path) =>
      /\.tsx?$/.test(path) &&
      !/\.test\.tsx?$/.test(path) &&
      !/(^|\/)(testing|test)\//.test(path)
  )
  .map((path) => ({ path, code: readFileSync(join(SOURCE, path), "utf8") }));
const matching = (pattern: RegExp): string[] =>
  modules
    .filter(({ code }) => pattern.test(code))
    .map(({ path }) => path)
    .toSorted();

/** Writes a deck row: through Prisma, the deck repository or client, or as the body of one. */
const WRITES_ROWS =
  /deckCard\.(create|createMany|createManyAndReturn|upsert)\(|\bcards:\s*\{\s*create|\b(addCardPayload|commandCardPayload|createDeckWithCards)\(|\b(deckApi|deckRepository)\.(addCard|applyCardChanges|changeCommandZone|applyBulkEdit|writeCommandZone)\(|\bapply(Completion|Substitute)ChangeSet\(/;

/** What each module that writes deck rows does about the player's rule. */
const ROW_WRITERS: Readonly<Record<string, string>> = {
  // Follow the rule.
  "components/deck/DeckCompletionBasicsButton.tsx":
    "follows it: DeckCompletionChoices.test.tsx",
  "lib/deck/add-to-other-deck-write.ts": "follows it: above",
  "lib/deck/builds/add-to-build.ts":
    "a card new to the deck follows it: add-to-build.test.ts",
  "lib/deck/builds/build-bulk-edit.ts":
    "a card new to the deck follows it: build-bulk-edit.test.ts",
  "lib/deck/builds/wanted-list.ts":
    "a card new to the deck follows it: wanted-list.test.ts",
  "lib/deck/bulk-edit-request.ts": "follows it: above",
  "lib/deck/completion-change-set.ts":
    "basic lands follow it, owned cards keep their printing: completion-change-set.test.ts",
  "lib/deck/store.ts": "follows it: above",
  "app/api/community/card-packages/[packageId]/apply/route.ts":
    "follows it unless the player keeps the package's printings: copied-printings.test.ts",
  // An owned copy the player adds as that copy: a printing chosen in this action, before a pin (2.1).
  "components/deck/DeckCompletionLine.tsx": "a printing the player owns",
  "lib/deck/swap-for-owned.ts": "a printing the player owns",
  // The printings of a source (3.3).
  "app/api/community/card-packages/route.ts": "a package, not a deck",
  "app/api/decks/[id]/duplicate/route.ts": "the player's own deck",
  "app/api/decks/[id]/fork/route.ts":
    "the forked deck's, or the rule's when the player asks: copied-printings.test.ts",
  "lib/deck/guest-claim.ts": "the guest's own deck",
  "lib/deck/prisma-snapshot-store.ts": "a saved version of the deck",
  "lib/precon/open-working-copy.ts": "the precon",
  "components/builder/builds/use-build-review.ts":
    "the build's own change, whose card neither build has any more: page.builds.test.tsx",
  // Carry rows another module of this list made.
  "app/api/decks/[id]/cards/route.ts": "carries rows",
  "app/api/decks/[id]/command-zone/route.ts": "carries rows",
  "app/api/decks/route.ts": "carries rows",
  "lib/db/deck-api.ts": "carries rows",
  "lib/deck/add-completion.ts": "carries rows",
  "lib/deck/change-set/prisma-change-set-store.ts": "carries rows",
  "lib/deck/command-zone-change.ts": "carries rows",
  "lib/deck/deck-repository.ts": "carries rows",
  "lib/deck/builds/main-change-notice.ts":
    "writes nothing: reads the deck on screen as rows, to compare them",
  "lib/deck/store-factories.ts": "carries rows",
};

/** Tells the store to add a card without asking the rule. */
const SKIPS_THE_RULE = /"(owned-first|as-found)"/;

describe("the entry points above are all there are", () => {
  it("every action of the deck store is listed", () => {
    const actions = Object.entries(useDeckStore.getInitialState())
      .filter(([, value]) => typeof value === "function")
      .map(([name]) => name);

    expect(
      [
        ...Object.keys(FOLLOWING_ACTIONS),
        ...Object.keys(KEEPING_ACTIONS),
        ...ACTIONS_WITHOUT_A_CARD,
      ].toSorted()
    ).toEqual(actions.toSorted());
  });

  it("every module that writes deck rows is listed", () => {
    expect(matching(WRITES_ROWS)).toEqual(Object.keys(ROW_WRITERS).toSorted());
  });

  it("only the lists that already asked the rule skip it", () => {
    expect(matching(SKIPS_THE_RULE)).toEqual([
      "components/deck/built-deck-import.ts",
      "components/deck/deck-import.ts",
      "lib/deck/bulk-edit-request.ts",
      "lib/deck/types.ts",
    ]);
  });
});
