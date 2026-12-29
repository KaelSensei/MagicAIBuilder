/**
 * The wanted list filled from the acquisition plan and refreshed (I-56 2.1 and 2.2), through the use
 * case, on the in-memory list, the real plan over in-memory decks and a stand-in for the catalogue.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { inMemoryPrintings } from "@/lib/collection/wanted/testing/in-memory-printings";
import { inMemoryWantedItemStore } from "@/lib/collection/wanted/testing/in-memory-wanted-item-store";
import {
  WANTED_DEFAULTS,
  type WantedFields,
} from "@/lib/collection/wanted/wanted-item";
import { makeWantedList } from "@/lib/collection/wanted/wanted-list";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { MAX_FILLED_LINES, type PlanChoice } from "./plan-choice";
import {
  inMemoryPlanReader,
  type InMemoryPlanReader,
} from "./testing/in-memory-plan-reader";
import type { PlanDeckSeed } from "./testing/plan-reader-contract";
import { makeWantedFill, type FillPreview } from "./wanted-fill";

const id = (nth: number) =>
  `00000000-0000-4000-8000-${String(nth).padStart(12, "0")}`;
const card = (nth: number, name: string, set = "cmm") =>
  aScryfallCard({
    id: id(nth),
    oracle_id: `oracle-${name}`,
    name,
    set,
    set_name: `Set ${set}`,
    collector_number: String(nth),
  });
const RING = card(1, "Sol Ring");
const BOLT = card(2, "Lightning Bolt");
const OPT = card(3, "Opt");
const DELVER = card(4, "Delver of Secrets // Insectile Aberration", "mid");
/** The same printing as RING, in French: Scryfall gives it an id of its own. */
const FRENCH_RING = { ...RING, id: id(5), lang: "fr" };
const OLD_RING = { ...card(6, "Sol Ring", "lea") };
/** Another art of RING in its set, and RING's number in another set. */
const SHOWCASE_RING = card(7, "Sol Ring");
const OTHER_SET_RING = {
  ...card(8, "Sol Ring", "ltr"),
  collector_number: RING.collector_number,
};
const MANY = Array.from({ length: MAX_FILLED_LINES + 5 }, (_, nth) =>
  card(1000 + nth, `Card ${nth}`)
);
const CARDS = [
  RING,
  BOLT,
  OPT,
  DELVER,
  FRENCH_RING,
  OLD_RING,
  SHOWCASE_RING,
  OTHER_SET_RING,
  ...MANY,
];
const GONE = id(99);
const UNKNOWN = id(98);
const ANA = "player-1";
const BO = "player-2";

let decks: InMemoryPlanReader;
let store: ReturnType<typeof inMemoryWantedItemStore>["store"];
/** The printings asked of the catalogue, request by request. */
let asked: (readonly string[])[];

beforeEach(async () => {
  const names = new Map(CARDS.map(({ id, name }) => [id, name]));
  decks = inMemoryPlanReader((printing) => names.get(printing) ?? printing);
  store = inMemoryWantedItemStore().store;
  asked = [];
  await decks.seedPlayer();
  await decks.seedPlayer();
});

function wired(over = store) {
  const catalogue = inMemoryPrintings(CARDS, [UNKNOWN]);
  const printings = {
    read: async (ids: readonly string[]) => {
      asked.push(ids);
      return catalogue.read(ids);
    },
  };
  return {
    list: makeWantedList({ store, printings: catalogue }),
    fill: makeWantedFill({ store: over, printings, plan: decks.reader }),
  };
}

const deck = (
  name: string,
  cards: readonly (readonly [ScryfallCard | string, number])[],
  choices: readonly (readonly [ScryfallCard, "proxy_now" | "buy_later"])[] = []
): PlanDeckSeed => ({
  ownerId: ANA,
  name,
  cards: Object.fromEntries(
    cards.map(([held, copies]) => [
      typeof held === "string" ? held : held.id,
      copies,
    ])
  ),
  choices: Object.fromEntries(choices.map(([{ id }, mode]) => [id, mode])),
});

async function preview(
  deckIds: readonly string[] | null = null
): Promise<FillPreview> {
  const outcome = await wired().fill.fill(ANA, { mode: "preview", deckIds });
  if (outcome.kind !== "preview") throw new Error(outcome.kind);
  return outcome.preview;
}
const apply = (
  chosen: readonly PlanChoice[],
  deckIds: readonly string[] | null = null
) => wired().fill.fill(ANA, { mode: "apply", deckIds, chosen });
const ticked = ({ lines }: FillPreview) =>
  lines.filter(({ isTicked }) => isTicked).map(({ choice }) => choice);
/** Confirms every line the preview ticks. */
const confirm = async (deckIds: readonly string[] | null = null) =>
  apply(ticked(await preview(deckIds)), deckIds);

/** The list as `[name, copies, source]`. */
const said = async (userId = ANA) =>
  (await store.all(userId)).map(({ cardName, quantity, source }) => [
    cardName,
    quantity,
    source,
  ]);
const wantByHand = (
  { id: scryfallId }: ScryfallCard,
  fields: Partial<WantedFields> = {}
) => wired().list.add(ANA, { ...WANTED_DEFAULTS, ...fields, scryfallId });
const itemId = async (name: string) =>
  (await store.all(ANA)).find(({ cardName }) => cardName === name)?.id ?? "";
const edit = async (name: string, fields: Partial<WantedFields>) =>
  wired().list.change(ANA, await itemId(name), { fields });

describe("filling the wanted list from the plan", () => {
  it("shows what the decks miss without writing, then adds what was ticked, on top and in order", async () => {
    await wantByHand(OPT);
    await decks.seedDeck(
      deck("Artifacts", [
        [BOLT, 1],
        [RING, 1],
      ])
    );
    await decks.seedDeck(deck("Spells", [[RING, 2]]));
    await decks.seedOwned(ANA, RING.id, 1);

    const seen = await preview();

    expect(seen).toEqual({
      lines: [
        {
          choice: { kind: "add", scryfallId: BOLT.id, quantity: 1 },
          isTicked: true,
          onList: null,
          printing: {
            scryfallId: BOLT.id,
            cardName: "Lightning Bolt",
            setCode: "cmm",
            collectorNumber: "2",
            facts: expect.objectContaining({ setName: "Set cmm" }),
          },
          need: {
            quantity: 1,
            isCut: false,
            isProxied: false,
            owned: 0,
            decks: [{ id: "deck-1", name: "Artifacts", quantity: 1 }],
            deferred: [],
          },
        },
        expect.objectContaining({
          choice: { kind: "add", scryfallId: RING.id, quantity: 2 },
          need: expect.objectContaining({
            quantity: 2,
            owned: 1,
            decks: [
              { id: "deck-1", name: "Artifacts", quantity: 1 },
              { id: "deck-2", name: "Spells", quantity: 2 },
            ],
          }),
        }),
      ],
      listed: [],
      gone: [],
      left: 0,
    });
    expect(await said()).toEqual([["Opt", 1, "manual"]]);

    expect(await apply(ticked(seen))).toEqual({
      kind: "filled",
      added: 2,
      recounted: 0,
      removed: 0,
    });
    expect(await said()).toEqual([
      ["Lightning Bolt", 1, "plan"],
      ["Sol Ring", 2, "plan"],
      ["Opt", 1, "manual"],
    ]);
    expect(await said(BO)).toEqual([]);
  });

  it("asks for the exact printing of the deck, and gives the rest the defaults", async () => {
    await decks.seedDeck(deck("Tempo", [[DELVER, 1]]));
    await confirm();
    expect(await store.all(ANA)).toMatchObject([
      {
        ...WANTED_DEFAULTS,
        strictness: "exact",
        scryfallId: DELVER.id,
        cardName: DELVER.name,
        setCode: "mid",
      },
    ]);
  });

  it("adds none of the lines left unticked", async () => {
    await decks.seedDeck(
      deck("Artifacts", [
        [BOLT, 1],
        [RING, 1],
      ])
    );
    const [first] = ticked(await preview());
    await apply([first]);
    expect(await said()).toEqual([["Lightning Bolt", 1, "plan"]]);
  });

  it("counts the copies to buy now or later, and leaves out those the player proxies", async () => {
    await decks.seedDeck(deck("Now", [[RING, 1]]));
    await decks.seedDeck(deck("Later", [[RING, 2]], [[RING, "buy_later"]]));
    await decks.seedDeck(deck("Proxy", [[RING, 4]], [[RING, "proxy_now"]]));

    const [line] = (await preview()).lines;

    expect(line).toMatchObject({
      choice: { quantity: 3 },
      isTicked: true,
      need: {
        quantity: 3,
        isProxied: false,
        deferred: [
          { name: "Later", mode: "buy_later", quantity: 2 },
          { name: "Proxy", mode: "proxy_now", quantity: 4 },
        ],
      },
    });
  });

  it("shows a card of which every missing copy is proxied, unticked and last, with those copies", async () => {
    await decks.seedDeck(
      deck(
        "Proxy",
        [
          [BOLT, 2],
          [RING, 1],
        ],
        [[BOLT, "proxy_now"]]
      )
    );

    const { lines } = await preview();

    expect(lines).toMatchObject([
      { choice: { scryfallId: RING.id }, isTicked: true },
      {
        choice: { scryfallId: BOLT.id, quantity: 2 },
        isTicked: false,
        need: { isProxied: true },
      },
    ]);
    // Ticked by hand, it goes on the list all the same.
    await apply([lines[1].choice]);
    expect(await said()).toEqual([["Lightning Bolt", 2, "plan"]]);
  });

  it.each([
    [99, 99, false],
    [100, 99, true],
  ])("asks for %i copies as %i, cut: %s", async (missing, quantity, isCut) => {
    await decks.seedDeck(deck("Rats", [[RING, missing]]));
    expect((await preview()).lines).toMatchObject([
      { choice: { quantity }, need: { quantity, isCut } },
    ]);
    await confirm();
    expect(await said()).toEqual([["Sol Ring", quantity, "plan"]]);
  });

  it("makes one wish of a printing that two decks hold in two languages", async () => {
    await decks.seedDeck(deck("English", [[RING, 1]], [[RING, "buy_later"]]));
    await decks.seedDeck(
      deck(
        "French",
        [
          [FRENCH_RING, 2],
          [BOLT, 1],
        ],
        [[RING, "buy_later"]]
      )
    );
    await decks.seedOwned(ANA, FRENCH_RING.id, 1);

    const { lines } = await preview();

    expect(lines.map(({ choice }) => choice)).toEqual([
      { kind: "add", scryfallId: BOLT.id, quantity: 1 },
      { kind: "add", scryfallId: RING.id, quantity: 2 },
    ]);
    expect(lines[1].need).toMatchObject({
      owned: 1,
      decks: [
        { name: "English", quantity: 1 },
        { name: "French", quantity: 2 },
      ],
      deferred: [{ name: "English", quantity: 1 }],
    });
  });

  it("adds up the copies one deck holds in two languages", async () => {
    await decks.seedDeck(
      deck("Both", [
        [RING, 1],
        [FRENCH_RING, 2],
      ])
    );
    const { lines } = await preview();
    expect(lines.map(({ need }) => need?.decks)).toMatchObject([
      [{ name: "Both", quantity: 3 }],
    ]);
  });

  it("names the printings that are on no paper, and adds the others", async () => {
    await decks.seedDeck(
      deck("Old", [
        [GONE, 1],
        ["row-7", 1],
        [RING, 1],
      ])
    );
    const seen = await preview();
    expect(seen.lines).toHaveLength(1);
    expect(seen.gone.toSorted()).toEqual([GONE, "row-7"].toSorted());
    // An id that is no printing's would make Scryfall refuse the whole request.
    expect(asked.flat()).not.toContain("row-7");
  });

  it("reads a printing whose id a deck keeps in capitals", async () => {
    const upper = { ...card(0xabc, "Shout"), id: `${id(1).slice(0, -3)}ABC` };
    CARDS.push({ ...upper, id: upper.id.toLowerCase() });
    await decks.seedDeck(deck("Loud", [[upper, 1]]));
    expect((await preview()).lines).toMatchObject([
      { printing: { cardName: "Shout" } },
    ]);
  });

  it("refuses the whole of it while Scryfall does not answer for a card to add", async () => {
    await decks.seedDeck(
      deck("Silent", [
        [UNKNOWN, 1],
        [RING, 1],
      ])
    );
    const { fill } = wired();
    for (const request of [
      { mode: "preview", deckIds: null },
      {
        mode: "apply",
        deckIds: null,
        chosen: [{ kind: "add", scryfallId: RING.id, quantity: 1 }],
      },
    ] as const) {
      expect(await fill.fill(ANA, request)).toEqual({
        kind: "refused",
        why: "unknown",
      });
    }
    expect(await said()).toEqual([]);
  });

  it("names the player's decks, and answers alike for another's deck and one that never was", async () => {
    await decks.seedDeck(deck("Mine", [[RING, 1]]));
    const theirs = await decks.seedDeck({
      ...deck("Theirs", [[BOLT, 1]]),
      ownerId: BO,
    });
    const { fill } = wired();

    expect(await fill.decks(ANA)).toEqual([{ id: "deck-1", name: "Mine" }]);
    for (const deckId of [theirs, "never-was"]) {
      const refusal = { kind: "refused", why: "notFound" };
      const deckIds = ["deck-1", deckId];
      expect(await fill.fill(ANA, { mode: "preview", deckIds })).toEqual(
        refusal
      );
      expect(
        await apply(
          [{ kind: "add", scryfallId: BOLT.id, quantity: 1 }],
          deckIds
        )
      ).toEqual(refusal);
    }
    expect(await said()).toEqual([]);
  });
});

describe("refreshing the list from the plan", () => {
  /** A list the plan filled: three rings, one bolt, one Opt. */
  async function filled() {
    const deckId = await decks.seedDeck(
      deck("Deck", [
        [RING, 3],
        [BOLT, 1],
        [OPT, 1],
      ])
    );
    await confirm();
    return deckId;
  }

  it("has nothing to say while nothing changed", async () => {
    await filled();
    expect(await preview()).toEqual({
      lines: [],
      listed: [
        { cardName: "Lightning Bolt", onList: 1, needed: 1 },
        { cardName: "Opt", onList: 1, needed: 1 },
        { cardName: "Sol Ring", onList: 3, needed: 3 },
      ],
      gone: [],
      left: 0,
    });
  });

  it("follows the plan for its own items: other copies, and cards no longer needed", async () => {
    const deckId = await filled();
    const [bolt, ring] = [
      await itemId("Lightning Bolt"),
      await itemId("Sol Ring"),
    ];
    decks.changeDeck(
      deckId,
      deck("Deck", [
        [RING, 1],
        [OPT, 2],
      ])
    );

    const seen = await preview();

    expect(seen.lines).toMatchObject([
      { choice: { kind: "recount", quantity: 2 }, onList: 1, isTicked: true },
      {
        choice: { kind: "recount", id: ring, quantity: 1 },
        onList: 3,
        isTicked: true,
        printing: { cardName: "Sol Ring", facts: { state: "served" } },
      },
      {
        choice: { kind: "remove", id: bolt },
        onList: 1,
        need: null,
        isTicked: true,
      },
    ]);
    expect(await apply(ticked(seen))).toEqual({
      kind: "filled",
      added: 0,
      recounted: 2,
      removed: 1,
    });
    expect(await said()).toEqual([
      ["Opt", 2, "plan"],
      ["Sol Ring", 1, "plan"],
    ]);
  });

  it("leaves an item as it is when its change is unticked", async () => {
    const deckId = await filled();
    decks.changeDeck(deckId, deck("Deck", [[OPT, 1]]));
    const chosen = ticked(await preview()).filter(
      (choice) => choice.kind === "remove"
    );
    await apply(chosen.slice(0, 1));
    expect(await said()).toHaveLength(2);
  });

  it("never touches what the player edited or asked for, and says it is on the list", async () => {
    const deckId = await filled();
    await edit("Lightning Bolt", { quantity: 4 });
    await edit("Opt", { strictness: "anyPrinting", finish: "foil" });
    decks.changeDeck(
      deckId,
      deck("Deck", [
        [RING, 3],
        [OPT, 2],
      ])
    );

    expect(await preview()).toMatchObject({
      lines: [],
      listed: [
        { cardName: "Opt", onList: 1, needed: 2 },
        { cardName: "Sol Ring" },
      ],
    });
    // The bolt left the deck, and stays on the list: it is the player's.
    expect(await said()).toContainEqual(["Lightning Bolt", 4, "manual"]);
  });

  it.each([
    ["another art in the set", SHOWCASE_RING],
    ["the same number in another set", OTHER_SET_RING],
  ])("does not take %s for the printing of the deck", async (_what, wanted) => {
    await wantByHand(wanted, { strictness: "exact" });
    await decks.seedDeck(deck("Deck", [[RING, 1]]));
    expect((await preview()).lines).toHaveLength(1);
  });

  it.each([
    ["any printing", OLD_RING, { strictness: "anyPrinting" }, true],
    ["another set", OLD_RING, { strictness: "set" }, false],
    ["its set", RING, { strictness: "set" }, true],
    ["that printing in French", FRENCH_RING, { strictness: "exact" }, true],
    ["another printing", OLD_RING, { strictness: "exact" }, false],
  ] as const)(
    "asks the list first: the player wants %s",
    async (_what, wanted, fields, isListed) => {
      await wantByHand(wanted, { ...fields, language: "fr" });
      await decks.seedDeck(deck("Deck", [[RING, 1]]));
      const { lines, listed } = await preview();
      expect([lines.length, listed.length]).toEqual(isListed ? [0, 1] : [1, 0]);
    }
  );

  it("follows its own item even beside a wish of the player's for the same card", async () => {
    const deckId = await filled();
    await wantByHand(RING);
    decks.changeDeck(
      deckId,
      deck("Deck", [
        [RING, 1],
        [BOLT, 1],
        [OPT, 1],
      ])
    );
    expect((await preview()).lines).toMatchObject([
      { choice: { kind: "recount", quantity: 1 } },
    ]);
  });

  it("lets the player decide of a card they proxy since: no longer needed, unticked", async () => {
    const deckId = await filled();
    decks.changeDeck(deckId, { choices: { [BOLT.id]: "proxy_now" } });
    expect((await preview()).lines).toMatchObject([
      {
        choice: { kind: "remove", id: await itemId("Lightning Bolt") },
        isTicked: false,
        need: { isProxied: true },
      },
    ]);
    expect((await preview([deckId])).lines).toEqual([]);
  });

  it("only adds and raises with chosen decks, whose list is not the whole need", async () => {
    await filled();
    const less = await decks.seedDeck(deck("Less", [[RING, 1]]));
    const more = await decks.seedDeck(
      deck("More", [
        [RING, 5],
        [DELVER, 1],
      ])
    );

    expect(await preview([less])).toMatchObject({
      lines: [],
      listed: [{ cardName: "Sol Ring", onList: 3, needed: 1 }],
    });
    expect((await preview([more])).lines).toMatchObject([
      { choice: { kind: "recount", quantity: 5 }, onList: 3 },
      { choice: { kind: "add", scryfallId: DELVER.id } },
    ]);
    // A removal asked for all the same is not on offer.
    const remove = { kind: "remove", id: await itemId("Opt") } as const;
    expect((await apply([remove], [more])).kind).toBe("changed");
    expect(await said()).toHaveLength(3);
  });

  it("keeps a card whose deck took the same printing in another language", async () => {
    const deckId = await filled();
    decks.changeDeck(
      deckId,
      deck("Deck", [
        [FRENCH_RING, 3],
        [BOLT, 1],
        [OPT, 1],
      ])
    );
    expect((await preview()).lines).toEqual([]);
  });
});

describe("confirming a preview", () => {
  it("writes nothing and shows the new preview when the plan changed meanwhile", async () => {
    const deckId = await decks.seedDeck(
      deck("Deck", [
        [RING, 1],
        [BOLT, 1],
      ])
    );
    const chosen = ticked(await preview());
    decks.changeDeck(
      deckId,
      deck("Deck", [
        [RING, 2],
        [BOLT, 1],
      ])
    );

    expect(await apply(chosen)).toEqual({
      kind: "changed",
      preview: await preview(),
    });
    expect(await said()).toEqual([]);
  });

  it("does not mind a change to a line the player left out", async () => {
    const deckId = await decks.seedDeck(
      deck("Deck", [
        [RING, 1],
        [BOLT, 1],
      ])
    );
    const [bolt] = ticked(await preview());
    decks.changeDeck(
      deckId,
      deck("Deck", [
        [RING, 2],
        [BOLT, 1],
      ])
    );
    expect((await apply([bolt])).kind).toBe("filled");
  });

  it("writes nothing when the player edited or removed an item meanwhile", async () => {
    const deckId = await decks.seedDeck(
      deck("Deck", [
        [RING, 1],
        [BOLT, 1],
      ])
    );
    await confirm();
    decks.changeDeck(deckId, deck("Deck", [[RING, 4]]));
    const chosen = ticked(await preview());
    await edit("Sol Ring", { priority: "high" });

    expect((await apply(chosen)).kind).toBe("changed");
    expect(await said()).toEqual([
      ["Lightning Bolt", 1, "plan"],
      ["Sol Ring", 1, "manual"],
    ]);
  });

  it("changes nothing twice when the answer got lost and it is sent again", async () => {
    const deckId = await decks.seedDeck(
      deck("Deck", [
        [RING, 1],
        [BOLT, 1],
      ])
    );
    await confirm();
    decks.changeDeck(
      deckId,
      deck("Deck", [
        [RING, 4],
        [OPT, 1],
      ])
    );
    const chosen = ticked(await preview());

    const first = await apply(chosen);
    const after = await store.held(ANA);

    expect(first).toEqual({
      kind: "filled",
      added: 1,
      recounted: 1,
      removed: 1,
    });
    expect(await apply(chosen)).toEqual(first);
    expect(await store.held(ANA)).toEqual(after);
  });

  it("is not taken for a retry when the list holds the card with other copies", async () => {
    await decks.seedDeck(deck("Deck", [[RING, 2]]));
    const [choice] = ticked(await preview());
    await wantByHand(RING, { strictness: "exact" });
    expect((await apply([choice])).kind).toBe("changed");
    await store.remove(ANA, await itemId("Sol Ring"));
    await wantByHand(RING, { strictness: "exact", quantity: 2 });
    expect((await apply([choice])).kind).toBe("changed");
  });

  it("weighs the list again when it moves under the write, and gives up when it never stops", async () => {
    await decks.seedDeck(deck("Deck", [[RING, 1]]));
    const chosen = ticked(await preview());
    let staleAnswers = 1;
    const busyStore: typeof store = {
      ...store,
      rewrite: async (...args) => {
        staleAnswers -= 1;
        return staleAnswers >= 0 ? "stale" : store.rewrite(...args);
      },
    };
    const request = { mode: "apply", deckIds: null, chosen } as const;

    const { fill } = wired(busyStore);
    expect((await fill.fill(ANA, request)).kind).toBe("filled");
    expect(await said()).toEqual([["Sol Ring", 1, "plan"]]);

    await store.remove(ANA, await itemId("Sol Ring"));
    staleAnswers = 1000;
    expect(await fill.fill(ANA, request)).toEqual({
      kind: "refused",
      why: "busy",
    });
    expect(await said()).toEqual([]);
  });
});

describe("a plan longer than one confirmation", () => {
  it("offers 200 lines, says how many wait, and gives the rest the next time", async () => {
    await decks.seedDeck(
      deck(
        "Pile",
        MANY.map((held) => [held, 1] as const)
      )
    );

    const first = await preview();
    expect(first.lines).toHaveLength(MAX_FILLED_LINES);
    expect(first.left).toBe(5);
    await apply(ticked(first));

    const rest = await preview();
    expect(rest.lines).toHaveLength(5);
    expect(rest.left).toBe(0);
    await apply(ticked(rest));
    expect(await store.all(ANA)).toHaveLength(MANY.length);
    // What the list holds is not asked of Scryfall again, but for the pictures of the lines shown.
    asked = [];
    await preview();
    expect(asked.flat()).toEqual([]);
  });

  it("asks the catalogue for no more than it shows", async () => {
    await decks.seedDeck(
      deck(
        "Pile",
        MANY.map((held) => [held, 1] as const)
      )
    );
    await preview();
    expect(new Set(asked.flat()).size).toBe(MAX_FILLED_LINES);
  });

  it("looks past the cards that no line can show", async () => {
    for (const held of MANY.slice(0, MAX_FILLED_LINES)) {
      await wantByHand(
        // Pictured in another printing, so that only the catalogue tells it is the same card.
        held,
        { strictness: "anyPrinting" }
      );
    }
    const others = MANY.map((held, nth) => ({
      ...held,
      id: id(5000 + nth),
      set: "tst",
    }));
    CARDS.push(...others);
    await decks.seedDeck(
      deck(
        "Pile",
        others.map((held) => [held, 1] as const)
      )
    );
    const seen = await preview();
    expect(seen.lines).toHaveLength(5);
    expect(seen.left).toBe(0);
  });

  it("puts other numbers of copies before cards to take off, whatever the decks' order", async () => {
    const deckId = await decks.seedDeck(
      deck("Deck", [
        [BOLT, 1],
        [RING, 1],
      ])
    );
    await confirm();
    decks.changeDeck(deckId, {
      cards: { [BOLT.id]: 1, [RING.id]: 2 },
      choices: { [BOLT.id]: "proxy_now" },
    });
    expect((await preview()).lines.map(({ choice }) => choice.kind)).toEqual([
      "recount",
      "remove",
    ]);
  });

  it("puts the changes to the list before the cards to add", async () => {
    const deckId = await decks.seedDeck(
      deck("Deck", [
        [RING, 1],
        [BOLT, 1],
      ])
    );
    await confirm();
    decks.changeDeck(deckId, {
      cards: {
        ...Object.fromEntries(MANY.map((held) => [held.id, 1])),
        [RING.id]: 2,
      },
    });
    const { left, lines } = await preview();
    expect(lines.slice(0, 3).map(({ choice }) => choice.kind)).toEqual([
      "recount",
      "remove",
      "add",
    ]);
    expect([lines.length, left]).toEqual([MAX_FILLED_LINES, 7]);
  });
});
