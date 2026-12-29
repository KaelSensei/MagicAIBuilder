// @vitest-environment node
/**
 * The deck build routes (I-55 slice 2): what each way of creating a build stores, what a build
 * reads as once the main build moved, and every refusal.
 *
 * Sociable: the real handlers, use cases, importer and lookup, on the in-memory store. Scryfall is
 * served by MSW. The Prisma adapter has the same contract, run on PostgreSQL.
 */
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import {
  MAX_BUILDS_PER_DECK,
  MAX_CHANGES_PER_BUILD,
} from "@/lib/deck/builds/build-limits";
import { differenceBetween } from "@/lib/deck/builds/build-difference";
import { buildCardOf } from "@/lib/deck/builds/build-rows";
import type { PlayerDeck } from "@/lib/deck/builds/deck-build-store";
import type { DeckBuildPorts } from "@/lib/deck/builds/deck-build-use-cases";
import { swapListText } from "@/lib/deck/builds/swap-list";
import {
  inMemoryDeckBuildStore,
  type InMemoryDeckBuilds,
} from "@/lib/deck/builds/testing/in-memory-deck-build-store";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import type { PrintingColumns } from "@/lib/deck/types";
import { lookUpPastedList } from "@/lib/deck/import-printed-names";
import { versionKeptForRuns } from "@/lib/deck/played-build";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { toScryfallLang } from "@/lib/scryfall/localized";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import {
  createBuild,
  deleteBuild,
  editBuild,
  listBuilds,
  listBuildCards,
  readBuild,
} from "./builds-handler";

const DECK_ID = "deck-1";
const OWNER = "player-1";

const ATRAXA = newDeckCard("Atraxa, Praetors' Voice", {
  isCommander: true,
  category: "commander",
});
const FOREST = newDeckCard("Forest", { quantity: 6 });
const STUDY = newDeckCard("Rhystic Study", { isGameChanger: true });
const MAIN = [ATRAXA, FOREST, STUDY];

const stored = (cards: readonly NewDeckCard[]) =>
  cards.map((card, index) => ({
    notes: null,
    ...card,
    id: `row-${index}`,
    deckId: DECK_ID,
  }));

const REMORA = aScryfallCard({
  id: "00000000-0000-4000-8000-000000000001",
  name: "Mystic Remora",
  prices: { usd: "4.25", eur: "3.60" },
});
const COUNTERSPELL = aScryfallCard({
  id: "00000000-0000-4000-8000-000000000002",
  name: "Counterspell",
});
const KNOWN = [
  REMORA,
  COUNTERSPELL,
  ...MAIN.map(({ name }, index) =>
    aScryfallCard({ id: `00000000-0000-4000-8000-00000000001${index}`, name })
  ),
];

type Identifier = {
  readonly name?: string;
  readonly set?: string;
};
const scryfall = setupMsw(
  http.post<never, { identifiers: Identifier[] }>(
    "https://api.scryfall.com/cards/collection",
    async ({ request }) => {
      const { identifiers } = await request.json();
      const names = new Set(identifiers.map(({ name }) => name));
      return HttpResponse.json({
        data: KNOWN.filter(({ name }) => names.has(name)),
        not_found: [],
      });
    }
  ),
  // The search for names printed in the player's language.
  http.get("https://api.scryfall.com/cards/search", ({ request }) => {
    const query = new URL(request.url).searchParams.get("q") ?? "";
    const isKnown = query.toLowerCase().includes("contresort");
    return isKnown
      ? HttpResponse.json({
          object: "list",
          total_cards: 1,
          has_more: false,
          data: [{ ...COUNTERSPELL, lang: "fr", printed_name: "Contresort" }],
        })
      : HttpResponse.json({ object: "error", status: 404 }, { status: 404 });
  })
);

let deck: InMemoryDeckBuilds;
let player: string;
let isAllowed: boolean;
let isListAllowed: boolean;
/** The decks whose kept share page was dropped. */
let forgotten: string[];
/** The printings the player's saved rule gives, by card, and the cards it was asked for. */
let ruled: ReadonlyMap<string, PrintingColumns>;
let ruleAskedFor: {
  readonly deckId: string;
  readonly names: readonly string[];
} | null;

beforeEach(() => {
  deck = inMemoryDeckBuildStore({
    userId: OWNER,
    deckId: DECK_ID,
    name: "Atraxa counters",
    format: "commander",
    cards: stored(MAIN),
  });
  player = OWNER;
  isAllowed = true;
  isListAllowed = true;
  forgotten = [];
  ruled = new Map();
  ruleAskedFor = null;
});

const lookUpList: DeckBuildPorts["lookUpList"] = (list, locale) =>
  lookUpPastedList(list, toScryfallLang(locale));

const budget = (allowed: boolean) =>
  allowed
    ? ({ allowed: true, retryAfterMs: 0 } as const)
    : ({ allowed: false, retryAfterMs: 5_000 } as const);

const ports = () => ({
  store: deck.store,
  lookUpList,
  printingsByRule: async ({ deckId }: PlayerDeck, names: readonly string[]) => {
    ruleAskedFor = { deckId, names };
    return ruled;
  },
  requireAuth: async () => ({
    session: {
      user: {
        id: player,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        onboardingDone: true,
      },
    },
  }),
  writeBudget: async () => budget(isAllowed),
  listBudget: async () => budget(isListAllowed),
  forgetSharePage: async (deckId: string) => {
    forgotten.push(deckId);
  },
});

const url = "http://localhost/api/decks/deck-1/builds";
const inDeck = (id = DECK_ID) => ({ params: Promise.resolve({ id }) });
const ofBuild = (buildId: string, id = DECK_ID) => ({
  params: Promise.resolve({ id, buildId }),
});
const sending = (method: string, body: unknown) =>
  new Request(url, { method, body: JSON.stringify(body) });

const list = async (id?: string) =>
  listBuilds(ports())(new Request(url), inDeck(id));
const read = async (buildId: string, id?: string) =>
  readBuild(ports())(new Request(url), ofBuild(buildId, id));
const fingerprint = async (): Promise<string> =>
  (await (await list()).json()).mainFingerprint;

const FROM_MAIN = { kind: "main" };
const pasted = (text: string, locale = "en") => ({
  kind: "list",
  text,
  locale,
});

async function post(body: object, id?: string): Promise<Response> {
  const mainFingerprint = await fingerprint();
  return createBuild(ports())(
    sending("POST", {
      name: "Table B2",
      source: FROM_MAIN,
      mainFingerprint,
      ...body,
    }),
    inDeck(id)
  );
}
async function created(body: object = {}): Promise<string> {
  const response = await post(body);
  expect(response.status).toBe(201);
  return (await response.json()).build.id;
}
/** The build's list as text, and each change with its status. */
async function shown(buildId: string) {
  const { list: resolved, changes } = await (await read(buildId)).json();
  return {
    commander: resolved.commandZone.commander,
    lines: resolved.lines.map(
      (line: { quantity: number; name: string; zone: string }) =>
        `${line.quantity} ${line.name} (${line.zone})`
    ),
    changes: changes.map(
      ({
        change,
        kind,
        status,
      }: {
        change: { name?: string; slot?: string };
        kind: string;
        status: string;
      }) => `${kind} ${change.name ?? change.slot}: ${status}`
    ),
  };
}
const buildCount = async () => (await (await list()).json()).builds.length;

describe("creating a build", () => {
  it("from the main build stores no change, and shows the main list", async () => {
    const response = await post({
      name: "  Table <b>B2</b> ",
      description: "For the shop",
      targetBracket: 2,
    });

    expect(response.status).toBe(201);
    const { build, printingsNotFound } = await response.json();
    expect(printingsNotFound).toEqual([]);
    expect(build).toMatchObject({
      name: "Table B2",
      slug: "table-b2",
      description: "For the shop",
      targetBracket: 2,
      manualBracket: null,
      changeCount: 0,
    });
    expect(await shown(build.id)).toEqual({
      commander: ATRAXA.name,
      lines: ["6 Forest (main)", "1 Rhystic Study (main)"],
      changes: [],
    });
  });

  it("from a snapshot stores what sets the snapshot apart", async () => {
    const snapshotId = deck.addSnapshot([
      { ...ATRAXA, notes: "Private" },
      { ...FOREST, quantity: 4 },
      newDeckCard("Mystic Remora", { zone: "sideboard" }),
    ]);

    const id = await created({ source: { kind: "snapshot", snapshotId } });

    expect(await shown(id)).toEqual({
      commander: ATRAXA.name,
      lines: ["4 Forest (main)", "1 Mystic Remora (sideboard)"],
      changes: [
        "quantity Forest: applied",
        "remove Rhystic Study: applied",
        "add Mystic Remora: applied",
      ],
    });
  });

  it("from a snapshot without a companion drops the one main has since", async () => {
    const snapshotId = deck.addSnapshot(MAIN);
    const lurrus = newDeckCard("Lurrus of the Dream-Den", {
      category: "companion",
    });
    deck.setCards(stored([...MAIN, lurrus]));

    const response = await post({ source: { kind: "snapshot", snapshotId } });

    const { build, printingsNotFound } = await response.json();
    expect(printingsNotFound).toEqual([]);
    expect((await shown(build.id)).changes).toEqual([
      "commandSlot companion: applied",
    ]);
  });

  it("from a snapshot too old to name its companion keeps the main build's", async () => {
    const lurrus = newDeckCard("Lurrus of the Dream-Den", {
      category: "companion",
    });
    deck.setCards(stored([...MAIN, lurrus]));
    const withoutCategories = MAIN.map(({ category: _, ...card }) => card);
    const snapshotId = deck.addSnapshot(withoutCategories);

    const id = await created({ source: { kind: "snapshot", snapshotId } });

    expect((await shown(id)).changes).toEqual([]);
  });

  it("from a pasted list stores the difference, with the whole card main lacks", async () => {
    const id = await created({
      source: pasted("6 Forest\n1 Mystic Remora\n\nSideboard\n1 Rhystic Study"),
    });

    expect(await shown(id)).toEqual({
      commander: ATRAXA.name,
      lines: [
        "6 Forest (main)",
        "1 Mystic Remora (main)",
        "1 Rhystic Study (sideboard)",
      ],
      changes: [
        "remove Rhystic Study: applied",
        "add Mystic Remora: applied",
        "add Rhystic Study: applied",
      ],
    });
    const { changes } = await (await read(id)).json();
    expect(changes[1].card).toMatchObject({
      name: "Mystic Remora",
      scryfallId: REMORA.id,
      price: 4.25,
      priceEur: 3.6,
    });
  });

  it("reads the names of a pasted list in the player's language", async () => {
    const id = await created({
      source: pasted("6 Forest\n1 Contresort", "fr"),
    });

    expect((await shown(id)).lines).toContain("1 Counterspell (main)");
  });

  it("gives a card new to the deck the printing of the player's rule, and asks for no other", async () => {
    const columns = {
      scryfallId: "remora-ice",
      imageUri: "https://img.test/ice.webp",
      artCropUri: "",
      price: 9,
      priceEur: 7.6,
      printingSource: "rule",
    } as const;
    ruled = new Map([[REMORA.name, columns]]);

    const id = await created({
      source: pasted("6 Forest\n1 Mystic Remora\n\nSideboard\n1 Rhystic Study"),
    });

    expect(ruleAskedFor).toEqual({ deckId: DECK_ID, names: [REMORA.name] });
    const { changes } = await (await read(id)).json();
    expect(changes[1]).toMatchObject({
      change: { value: { printing: "remora-ice" } },
      card: columns,
    });
  });

  it("does not ask the rule for a list with no card new to the deck", async () => {
    await created({ source: pasted("6 Forest\n1 Rhystic Study") });
    expect(ruleAskedFor).toBeNull();
  });

  it("says which printings of a pasted list were not found", async () => {
    const response = await post({
      source: pasted("6 Forest\n1 Mystic Remora (ZZZ) 9\n1 Rhystic Study"),
    });

    expect(response.status).toBe(201);
    expect((await response.json()).printingsNotFound).toEqual([
      "Mystic Remora (ZZZ) 9",
    ]);
  });
});

describe("creating a build from another deck of the player", () => {
  const SHOP = "deck-2";
  const fromDeck = (deckId = SHOP) => ({ source: { kind: "deck", deckId } });
  const addDeck = (
    cards: readonly NewDeckCard[],
    other: { userId?: string; format?: string } = {}
  ) =>
    deck.addDeck({
      userId: OWNER,
      deckId: SHOP,
      name: "Atraxa for the shop",
      format: "commander",
      cards: stored(cards),
      ...other,
    });

  it("stores what sets the two main builds apart, zones included", async () => {
    addDeck([
      ATRAXA,
      { ...FOREST, quantity: 4 },
      newDeckCard("Mystic Remora", { zone: "sideboard" }),
    ]);

    const id = await created(fromDeck());

    expect(await shown(id)).toEqual({
      commander: ATRAXA.name,
      lines: ["4 Forest (main)", "1 Mystic Remora (sideboard)"],
      changes: [
        "quantity Forest: applied",
        "remove Rhystic Study: applied",
        "add Mystic Remora: applied",
      ],
    });
  });

  it("takes the other deck's commander, partner and companion", async () => {
    deck.setCards(
      stored([
        ...MAIN,
        newDeckCard("Lurrus of the Dream-Den", { category: "companion" }),
      ])
    );
    addDeck([
      newDeckCard("Thrasios, Triton Hero", {
        isCommander: true,
        category: "commander",
      }),
      newDeckCard("Tymna the Weaver", {
        isPartner: true,
        category: "commander",
      }),
      FOREST,
      STUDY,
    ]);

    const id = await created(fromDeck());

    const { list: resolved, changes } = await (await read(id)).json();
    expect(resolved.commandZone).toEqual({
      commander: "Thrasios, Triton Hero",
      partner: "Tymna the Weaver",
      companion: null,
    });
    expect(changes).toHaveLength(3);
  });

  it("leaves both decks as they were, and keeps no private note", async () => {
    const theirs = stored([
      ATRAXA,
      { ...newDeckCard("Mystic Remora"), notes: "Lent to Ana" },
    ]);
    addDeck(theirs);
    const before = await fingerprint();

    const id = await created(fromDeck());

    expect(await fingerprint()).toBe(before);
    expect(
      (await deck.store.readMain({ userId: OWNER, deckId: SHOP }))?.cards
    ).toEqual(theirs);
    expect(JSON.stringify(await (await read(id)).json())).not.toContain("Lent");
  });

  it("holds no difference when both decks have the same cards", async () => {
    addDeck(MAIN);

    const response = await post(fromDeck());

    expect(response.status).toBe(201);
    expect((await response.json()).build.changeCount).toBe(0);
  });

  it("reads one card in two printings of a zone as one line, as a pasted list", async () => {
    addDeck([
      ATRAXA,
      { ...FOREST, scryfallId: "a-forest", quantity: 2 },
      { ...FOREST, scryfallId: "b-forest", quantity: 3 },
      STUDY,
    ]);

    const id = await created(fromDeck());

    const { list: resolved } = await (await read(id)).json();
    expect(resolved.lines[0]).toEqual({
      name: "Forest",
      zone: "main",
      quantity: 5,
      printing: "a-forest",
    });
  });

  const refusal = async (body: object) => {
    const before = await buildCount();
    const response = await post(body);
    expect(await buildCount()).toBe(before);
    return { status: response.status, body: await response.json() };
  };

  it("answers for another player's deck as for one that does not exist", async () => {
    addDeck(MAIN, { userId: "player-2" });

    const theirs = await refusal(fromDeck());

    expect(theirs).toMatchObject({
      status: 404,
      body: { reason: "source-deck-not-found" },
    });
    expect(await refusal(fromDeck("no-deck"))).toEqual(theirs);
  });

  it("refuses a deck of another format", async () => {
    addDeck(MAIN, { format: "duel" });

    expect(await refusal(fromDeck())).toMatchObject({
      status: 422,
      body: { reason: "other-format" },
    });
  });

  it("refuses the deck itself", async () => {
    expect(await refusal(fromDeck(DECK_ID))).toMatchObject({
      status: 422,
      body: { reason: "same-deck" },
    });
  });

  it("refuses a deck without a card, as it does an empty list", async () => {
    addDeck([]);

    expect(await refusal(fromDeck())).toMatchObject({
      status: 422,
      body: { reason: "empty-list" },
    });
  });

  it("refuses a deck that differs by more than 150 changes, and not by 150", async () => {
    const extra = (count: number) =>
      Array.from({ length: count }, (_, i) => newDeckCard(`Card ${i}`));
    deck.addDeck({
      userId: OWNER,
      deckId: "far",
      name: "Far",
      format: "commander",
      cards: stored([...MAIN, ...extra(MAX_CHANGES_PER_BUILD + 1)]),
    });
    addDeck([...MAIN, ...extra(MAX_CHANGES_PER_BUILD)]);

    expect(await refusal(fromDeck("far"))).toMatchObject({
      status: 422,
      body: { reason: "too-many-changes", changes: 151, limit: 150 },
    });
    await created(fromDeck());
  });

  it("refuses when the main build changed, the name is taken or the deck is full", async () => {
    addDeck(MAIN);
    expect(
      await refusal({ ...fromDeck(), mainFingerprint: "0".repeat(64) })
    ).toMatchObject({ status: 409, body: { reason: "main-changed" } });

    await created({ name: "Shop" });
    expect(await refusal({ ...fromDeck(), name: "Shop" })).toMatchObject({
      status: 409,
      body: { reason: "name-taken" },
    });

    for (let index = 1; index < MAX_BUILDS_PER_DECK; index++) {
      await created({ name: `Build ${index}` });
    }
    expect(await refusal(fromDeck())).toMatchObject({
      status: 409,
      body: { reason: "too-many-builds", limit: MAX_BUILDS_PER_DECK },
    });
  });
});

describe("creating a build from a swap list", () => {
  it("changes only what the list names", async () => {
    const id = await created({
      source: pasted(
        "OUT 2 Forest\nMOVE 1 Rhystic Study > Sideboard\nIN 1 Mystic Remora"
      ),
    });

    expect(await shown(id)).toMatchObject({
      commander: ATRAXA.name,
      lines: [
        "4 Forest (main)",
        "1 Mystic Remora (main)",
        "1 Rhystic Study (sideboard)",
      ],
    });
  });

  it("gives back the list the text was copied from, command zone included", async () => {
    const wanted = [
      newDeckCard(COUNTERSPELL.name, {
        isCommander: true,
        category: "commander",
      }),
      { ...FOREST, quantity: 7 },
      newDeckCard(REMORA.name, { zone: "maybeboard" }),
      newDeckCard(ATRAXA.name, { zone: "sideboard" }),
    ].map(buildCardOf);
    const main = MAIN.map(buildCardOf);

    const id = await created({
      source: pasted(swapListText(differenceBetween(main, wanted))),
    });

    expect(await shown(id)).toMatchObject({
      commander: COUNTERSPELL.name,
      lines: [
        "7 Forest (main)",
        `1 ${ATRAXA.name} (sideboard)`,
        "1 Mystic Remora (maybeboard)",
      ],
    });
  });

  it("empties a zone the list takes the last card of", async () => {
    deck.setCards(stored([...MAIN, newDeckCard("Opt", { zone: "sideboard" })]));

    const id = await created({ source: pasted("Sideboard\nOUT 1 Opt") });

    expect((await shown(id)).changes).toEqual(["remove Opt: applied"]);
  });

  it("keeps a card's own printing when it moves, and asks the rule for new cards only", async () => {
    await created({
      source: pasted("MOVE 1 Rhystic Study > Sideboard\nIN 1 Mystic Remora"),
    });
    expect(ruleAskedFor).toEqual({ deckId: DECK_ID, names: [REMORA.name] });
  });

  it.each([
    "OUT 7 Forest",
    "OUT 1 Mystic Remora",
    "OUT 1 Forest\n\nCommander\nOUT 1 Forest",
    "Commander\nIN 1 Mystic Remora",
  ])("refuses one the main build cannot follow: %s", async (text) => {
    const before = await buildCount();
    const response = await post({ source: pasted(text) });

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      reason: "swaps-do-not-fit",
      lines: [text.split("\n").at(-1)],
    });
    expect(await buildCount()).toBe(before);
  });

  it("names the cards it does not know and the lines it cannot read", async () => {
    const response = await post({
      source: pasted("IN 1 Nonesuch\n1 Sol Ring"),
    });

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      reason: "unread-lines",
      unknownCards: ["Nonesuch"],
      unreadLines: ["1 Sol Ring"],
    });
  });
});

describe("a creation that is refused stores nothing", () => {
  const refused = async (body: object, id?: string) => {
    const before = await buildCount();
    const response = await post(body, id);
    expect(await buildCount()).toBe(before);
    return { status: response.status, body: await response.json() };
  };

  it("names every card it does not know, and every line it cannot read", async () => {
    const answer = await refused({
      source: pasted("6 Forest\n1 Myztic Remorra\n2 <b>\n1 Nonesuch"),
    });

    expect(answer).toMatchObject({
      status: 422,
      body: {
        reason: "unread-lines",
        unknownCards: ["Myztic Remorra", "Nonesuch"],
        unreadLines: [expect.stringContaining("2 <b>")],
      },
    });
  });

  it.each([
    ["an unknown card alone", "6 Forest\n1 Nonesuch", ["Nonesuch"], 0],
    ["an unreadable line alone", "6 Forest\n2 <b>", [], 1],
    ["nothing but unreadable lines", "2 <b>", [], 1],
  ])("for %s", async (_what, text, unknownCards, unreadLines) => {
    const { status, body } = await refused({ source: pasted(text) });

    expect(status).toBe(422);
    expect(body).toMatchObject({ reason: "unread-lines", unknownCards });
    expect(body.unreadLines).toHaveLength(unreadLines);
  });

  it("without asking Scryfall when the fingerprint is already stale", async () => {
    let asked = 0;
    scryfall.use(
      http.post("https://api.scryfall.com/cards/collection", () => {
        asked++;
        return HttpResponse.json({ data: KNOWN, not_found: [] });
      })
    );

    const answer = await refused({
      mainFingerprint: "0".repeat(64),
      source: pasted("6 Forest"),
    });

    expect(answer.status).toBe(409);
    expect(asked).toBe(0);
  });

  it("when the main build changed since the player saw it", async () => {
    const mainFingerprint = await fingerprint();
    deck.setCards(stored([ATRAXA, FOREST]));

    expect(await refused({ mainFingerprint })).toMatchObject({
      status: 409,
      body: { reason: "main-changed" },
    });
  });

  it("when the main build changes while Scryfall is asked", async () => {
    scryfall.use(
      http.post("https://api.scryfall.com/cards/collection", () => {
        deck.setCards(stored([ATRAXA, FOREST]));
        return HttpResponse.json({ data: KNOWN, not_found: [] });
      })
    );

    expect(await refused({ source: pasted("6 Forest") })).toMatchObject({
      status: 409,
      body: { reason: "main-changed" },
    });
  });

  it("when a build has the name already, so a repeated request makes one build", async () => {
    await created();

    expect(await refused({})).toMatchObject({
      status: 409,
      body: { reason: "name-taken" },
    });
  });

  it("past the builds a deck may have", async () => {
    for (let index = 0; index < MAX_BUILDS_PER_DECK; index++) {
      await created({ name: `Build ${index}` });
    }

    expect(await refused({})).toMatchObject({
      status: 409,
      body: { reason: "too-many-builds", limit: MAX_BUILDS_PER_DECK },
    });
  });

  it("from a build's version the player deleted, as from none", async () => {
    const kept = versionKeptForRuns({ id: "table", name: "Table B2" });
    const snapshotId = deck.addSnapshot(kept);

    expect(await refused({ source: { kind: "snapshot", snapshotId } })).toEqual(
      await refused({ source: { kind: "snapshot", snapshotId: "none" } })
    );
  });

  it("past the changes a build may have, and not at them", async () => {
    const cards = (count: number) => [
      ...MAIN,
      ...Array.from({ length: count }, (_, i) => newDeckCard(`Card ${i}`)),
    ];
    const source = (count: number) => ({
      kind: "snapshot",
      snapshotId: deck.addSnapshot(cards(count)),
    });

    expect(
      await refused({ source: source(MAX_CHANGES_PER_BUILD + 1) })
    ).toMatchObject({
      status: 422,
      body: { reason: "too-many-changes", changes: 151, limit: 150 },
    });
    await created({ source: source(MAX_CHANGES_PER_BUILD) });
  });

  it("for a list without a card", async () => {
    expect(await refused({ source: pasted("\n// nothing\n") })).toMatchObject({
      status: 422,
      body: { reason: "empty-list" },
    });
  });

  it("for a snapshot this deck does not have", async () => {
    const source = { kind: "snapshot", snapshotId: "another-deck-s" };

    expect((await refused({ source })).status).toBe(404);
  });

  it("when Scryfall does not answer", async () => {
    scryfall.use(
      http.post("https://api.scryfall.com/cards/collection", () =>
        HttpResponse.json({}, { status: 404 })
      )
    );

    expect(await refused({ source: pasted("6 Forest") })).toMatchObject({
      status: 424,
      body: { reason: "no-card-data" },
    });
  });

  it.each([
    ["a name of 61 characters", { name: "a".repeat(61) }],
    ["a name of tags alone", { name: "<b></b>" }],
    ["a description of 301 characters", { description: "a".repeat(301) }],
    ["a bracket that does not exist", { targetBracket: 6 }],
    ["an unknown source", { source: { kind: "package", id: "ramp" } }],
    ["a source deck without an id", { source: { kind: "deck", deckId: "" } }],
    ["a field it does not know", { visibility: "withDeck" }],
    ["a list of 501 lines", { source: pasted("\n".repeat(500)) }],
    ["a list too long", { source: pasted("a".repeat(40_001)) }],
    ["no fingerprint", { mainFingerprint: undefined }],
  ])("for %s", async (_what, body) => {
    expect((await refused(body)).status).toBe(400);
  });

  it("for a body over 128 KiB", async () => {
    const source = pasted("a".repeat(128 * 1024));

    expect((await refused({ source })).status).toBe(413);
  });

  it("past the player's budgets, a pasted list having one of its own", async () => {
    isListAllowed = false;
    expect((await refused({ source: pasted("6 Forest") })).status).toBe(429);
    await created();

    isAllowed = false;
    expect((await refused({ name: "Budget" })).status).toBe(429);
  });
});

describe("a build once the main build moved", () => {
  it("follows it, keeps what still fits, drops nothing in silence", async () => {
    const id = await created({
      source: pasted("4 Forest\n1 Mystic Remora"),
    });

    deck.setCards(
      stored([
        ATRAXA,
        { ...FOREST, quantity: 8 },
        newDeckCard("Mystic Remora", { scryfallId: REMORA.id }),
        newDeckCard("Cyclonic Rift", { isGameChanger: true }),
      ])
    );

    expect(await shown(id)).toEqual({
      commander: ATRAXA.name,
      lines: [
        "1 Cyclonic Rift (main)",
        "8 Forest (main)",
        "1 Mystic Remora (main)",
      ],
      changes: [
        "quantity Forest: held",
        "remove Rhystic Study: absorbed",
        "add Mystic Remora: absorbed",
      ],
    });
  });
});

it("lists what each build has to review, and what the main build caught up with", async () => {
  await created({ source: pasted("4 Forest\n1 Mystic Remora") });
  await created({ name: "Budget" });

  deck.setCards(stored([ATRAXA, { ...FOREST, quantity: 8 }]));

  expect(await (await list()).json()).toMatchObject({
    builds: [
      { name: "Table B2", changeCount: 3, heldCount: 1, absorbedCount: 1 },
      { name: "Budget", changeCount: 0, heldCount: 0, absorbedCount: 0 },
    ],
  });
});

describe("changing and deleting a build", () => {
  const patch = async (buildId: string, body: unknown, id?: string) =>
    editBuild(ports())(sending("PATCH", body), ofBuild(buildId, id));
  const remove = async (buildId: string, id?: string) =>
    deleteBuild(ports())(
      new Request(url, { method: "DELETE" }),
      ofBuild(buildId, id)
    );

  it("changes what is said of it and nothing else", async () => {
    const id = await created({ targetBracket: 2, description: "For the shop" });

    const response = await patch(id, { name: "Shop", description: null });

    expect(response.status).toBe(200);
    const { build } = await (await read(id)).json();
    expect(build).toMatchObject({
      name: "Shop",
      slug: "table-b2",
      description: null,
      targetBracket: 2,
    });
  });

  it("marks a build assembled separately, says so in the list, and takes the mark off", async () => {
    const id = await created();
    await created({ name: "Budget" });
    const marks = async () =>
      (await (await list()).json()).builds.map(
        ({ assembledSeparately }: { assembledSeparately: boolean }) =>
          assembledSeparately
      );
    expect(await marks()).toEqual([false, false]);

    expect((await patch(id, { assembledSeparately: true })).status).toBe(200);
    expect(await marks()).toEqual([true, false]);

    await patch(id, { assembledSeparately: false });
    expect(await marks()).toEqual([false, false]);
  });

  describe("who sees a build (9.1)", () => {
    const seen = async () =>
      (await (await list()).json()).builds.map(
        ({ visibility }: { visibility: string }) => visibility
      );

    it("is private until its owner shows it, and private again once they hide it", async () => {
      const id = await created();
      await created({ name: "Budget" });
      expect(await seen()).toEqual(["private", "private"]);

      expect((await patch(id, { visibility: "withDeck" })).status).toBe(200);
      expect(await seen()).toEqual(["withDeck", "private"]);

      expect((await patch(id, { visibility: "private" })).status).toBe(200);
      expect(await seen()).toEqual(["private", "private"]);
    });

    it("leaves the kept share page at once when it is hidden or deleted", async () => {
      const id = await created();
      await patch(id, { visibility: "withDeck" });
      forgotten = [];

      await patch(id, { visibility: "private" });
      expect(forgotten).toEqual([DECK_ID]);

      await remove(id);
      expect(forgotten).toEqual([DECK_ID, DECK_ID]);
    });

    it("drops no page for a build that is not the player's", async () => {
      const id = await created();
      player = "player-2";

      await patch(id, { visibility: "withDeck" });
      await remove(id);

      expect(forgotten).toEqual([]);
    });
  });

  it.each([
    ["a visibility that does not exist", { visibility: "public" }, 400],
    ["nothing to change", {}, 400],
    ["a mark that is neither yes nor no", { assembledSeparately: "yes" }, 400],
    ["cards, which are not edited here yet", { changes: [] }, 400],
    ["the name of another build", { name: "Budget" }, 409],
  ])("refuses %s", async (_what, body, status) => {
    await created({ name: "Budget" });
    const id = await created();

    expect((await patch(id, body)).status).toBe(status);
  });

  it("deletes it once, and leaves the deck as it is", async () => {
    const id = await created();
    const before = await fingerprint();

    expect((await remove(id)).status).toBe(200);
    expect((await remove(id)).status).toBe(404);

    expect(await buildCount()).toBe(0);
    expect(await fingerprint()).toBe(before);
  });

  it("answers for another player's build as for one that does not exist", async () => {
    const id = await created();
    player = "player-2";

    const answers = async (buildId: string, deckId: string) =>
      Promise.all(
        [
          await read(buildId, deckId),
          await patch(buildId, { name: "Mine" }, deckId),
          await remove(buildId, deckId),
        ].map(async (response) => [response.status, await response.json()])
      );
    const theirs = await answers(id, DECK_ID);

    expect(theirs.map(([status]) => status)).toEqual([404, 404, 404]);
    expect(await answers("no-build", DECK_ID)).toEqual(theirs);
    expect(await answers("no-build", "no-deck")).toEqual(theirs);

    const creations = await Promise.all(
      [DECK_ID, "no-deck"].map(async (deckId) => {
        const response = await createBuild(ports())(
          sending("POST", {
            name: "Mine",
            source: FROM_MAIN,
            mainFingerprint: "0".repeat(64),
          }),
          inDeck(deckId)
        );
        return [response.status, await response.json()];
      })
    );
    expect(creations[0][0]).toBe(404);
    expect(creations[0]).toEqual(creations[1]);

    const lists = [await list(DECK_ID), await list("no-deck")];
    expect(lists.map(({ status }) => status)).toEqual([404, 404]);
    expect(await lists[0].json()).toEqual(await lists[1].json());
  });
});

describe("the cards of every build", () => {
  const cardsOf = async (id?: string) =>
    listBuildCards(ports())(new Request(url), inDeck(id));

  it("are the main list once, and what each build changes in it", async () => {
    const id = await created({
      source: pasted("1 Mystic Remora"),
      targetBracket: 2,
    });

    const { main, builds } = await (await cardsOf()).json();

    expect(main.map(({ name }: { name: string }) => name)).toEqual(
      MAIN.map(({ name }) => name)
    );
    expect(builds).toEqual([
      { id, name: "Table B2", targetBracket: 2, changes: expect.any(Array) },
    ]);
    expect(builds[0].changes).toHaveLength(3);
  });

  it("answer 404 for another player's deck, as for one that does not exist", async () => {
    expect((await cardsOf("no-deck")).status).toBe(404);
  });
});

it("lists the builds with the main build's format and brackets", async () => {
  expect(await (await list()).json()).toMatchObject({
    format: "commander",
    main: { targetBracket: 3, manualBracket: null },
    builds: [],
  });
});

it("lets no cache keep an answer, a refusal included", async () => {
  const id = await created();
  const answers = [await list(), await read(id), await list("no-deck")];

  expect(
    answers.map((response) => response.headers.get("cache-control"))
  ).toEqual(Array(3).fill("private, no-store"));
});
