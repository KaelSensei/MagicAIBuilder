/**
 * What a player does with their deck projects (I-113 slice 2): the numbered scenarios of the spec,
 * on the in-memory store, decks and commanders.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { aScryfallCard } from "@/test/builders/scryfall";
import { makeDeckProjects, type DeckProjects } from "./deck-projects";
import type { OwnedDeck } from "./project-decks";
import type { ProjectView, SlotView } from "./project-view";
import {
  inMemoryDeckProjectStore,
  type InMemoryDeckProjectStore,
} from "./testing/in-memory-deck-project-store";
import {
  anOwnedDeck,
  inMemoryProjectCommanders,
  inMemoryProjectDecks,
} from "./testing/in-memory-project-decks";

const TALRAND = aScryfallCard({
  oracle_id: "oracle-talrand",
  name: "Talrand, Sky Summoner",
  type_line: "Legendary Creature — Merfolk Wizard",
  color_identity: ["U"],
});
/** Its identity in the order Scryfall writes it, which is not WUBRG's. */
const BRAGO = aScryfallCard({
  oracle_id: "oracle-brago",
  name: "Brago, King Eternal",
  type_line: "Legendary Creature — Spirit Noble",
  color_identity: ["U", "W"],
});
const COUNTERSPELL = aScryfallCard({
  oracle_id: "oracle-counterspell",
  name: "Counterspell",
  type_line: "Instant",
  color_identity: ["U"],
});

const FIRST = anOwnedDeck({
  deckId: "first",
  name: "Skies",
  createdAt: new Date("2026-01-10T00:00:00Z"),
});
const SECOND = anOwnedDeck({
  deckId: "second",
  name: "Blink",
  createdAt: new Date("2026-05-10T00:00:00Z"),
});

let memory: InMemoryDeckProjectStore;
let owned: Map<string, readonly OwnedDeck[]>;
let projects: DeckProjects;

beforeEach(() => {
  memory = inMemoryDeckProjectStore();
  owned = new Map([["ana", [SECOND, FIRST]]]);
  projects = makeDeckProjects({
    store: memory.store,
    decks: inMemoryProjectDecks((userId) => owned.get(userId) ?? []),
    commanders: inMemoryProjectCommanders(
      [TALRAND, BRAGO, COUNTERSPELL],
      ["oracle-unanswered"]
    ),
  });
});

async function aProject(userId = "ana"): Promise<string> {
  const id = await projects.create(userId, {
    name: "One of each",
    template: "identities32",
  });
  if (id === null) throw new Error("the project was refused");
  return id;
}

function slotOf(project: ProjectView | null, key: string): SlotView {
  const slot = project?.slots.find((candidate) => candidate.key === key);
  if (slot === undefined) throw new Error(`no slot ${key}`);
  return slot;
}

const readSlot = async (id: string, key: string) =>
  slotOf(await projects.read("ana", id), key);
const pin = (id: string, key: string, deckId: string | null) =>
  projects.decide("ana", { projectId: id, key }, { kind: "pin", deckId });
const plan = (id: string, key: string, commanderOracleId: string, note = "") =>
  projects.decide(
    "ana",
    { projectId: id, key },
    {
      kind: "plan",
      plan: { commanderOracleId, note },
    }
  );

describe("a new project", () => {
  it("fills its slots from the player's own decks, each count with its denominator", async () => {
    owned.set("ana", [
      SECOND,
      FIRST,
      anOwnedDeck({ deckId: "kozilek", name: "Void", colorIdentity: [] }),
    ]);
    const id = await aProject();

    const project = await projects.read("ana", id);

    expect(project).toMatchObject({
      id,
      name: "One of each",
      template: "identities32",
      progress: { built: 2, planned: 0, empty: 30, skipped: 0, counted: 32 },
    });
    expect(project?.slots).toHaveLength(32);
    expect(slotOf(project, "WU")).toEqual({
      key: "WU",
      identity: ["W", "U"],
      state: "built",
      deck: {
        id: "first",
        name: "Skies",
        commanders: ["Brago, King Eternal"],
      },
      isPinned: false,
      misfit: null,
      alsoFits: [
        { id: "second", name: "Blink", commanders: ["Brago, King Eternal"] },
      ],
    });
    expect(slotOf(project, "C")).toMatchObject({
      identity: [],
      deck: { name: "Void" },
    });
    expect(slotOf(project, "UB")).toEqual({
      key: "UB",
      identity: ["U", "B"],
      state: "empty",
    });
  });

  it("counts neither a deck of a format without a commander, nor one with no card yet", async () => {
    owned.set("ana", [
      anOwnedDeck({ deckId: "modern", isCommanderDeck: false }),
      anOwnedDeck({ deckId: "new", colorIdentity: [], hasCards: false }),
    ]);

    const project = await projects.read("ana", await aProject());

    expect(project?.progress).toMatchObject({ built: 0, empty: 32 });
  });

  it("stands in the list with its progress, and nobody else's is there", async () => {
    const id = await aProject();
    await pin(id, "WU", "second");
    await aProject("bo");

    expect(await projects.list("ana")).toEqual([
      {
        id,
        name: "One of each",
        template: "identities32",
        progress: { built: 1, planned: 0, empty: 31, skipped: 0, counted: 32 },
      },
    ]);
    expect(await projects.list("cy")).toEqual([]);
  });
});

describe("a deck put in a slot", () => {
  it("takes the default deck's place, until the player goes back to the default", async () => {
    const id = await aProject();

    const pinned = await pin(id, "WU", "second");

    if (pinned.kind !== "decided") throw new Error(pinned.why);
    expect(slotOf(pinned.project, "WU")).toMatchObject({
      deck: { id: "second" },
      isPinned: true,
      misfit: null,
      alsoFits: [{ id: "first" }],
    });

    await pin(id, "WU", null);
    expect(await readSlot(id, "WU")).toMatchObject({
      deck: { id: "first" },
      isPinned: false,
    });
  });

  it("has to be one of the player's own Commander decks of exactly the slot's identity", async () => {
    owned.set("bo", [anOwnedDeck({ deckId: "theirs" })]);
    owned.set("ana", [
      FIRST,
      anOwnedDeck({ deckId: "modern", isCommanderDeck: false }),
      anOwnedDeck({ deckId: "new", colorIdentity: [], hasCards: false }),
    ]);
    const id = await aProject();

    for (const [key, deckId, why] of [
      ["WU", "theirs", "deckGone"],
      ["WU", "never-was", "deckGone"],
      ["UB", "first", "deckDoesNotFit"],
      ["WU", "modern", "deckDoesNotFit"],
      ["C", "new", "deckDoesNotFit"],
    ] as const) {
      expect(await pin(id, key, deckId)).toEqual({ kind: "refused", why });
    }
    expect((await memory.store.find("ana", id))?.decisions).toEqual([]);
  });

  it("stays there, with the reason, once it no longer fits", async () => {
    const id = await aProject();
    await pin(id, "WU", "first");

    owned.set("ana", [{ ...FIRST, colorIdentity: ["G", "B"] }]);
    const project = await projects.read("ana", id);
    expect(slotOf(project, "WU")).toMatchObject({
      state: "built",
      deck: { id: "first" },
      misfit: { kind: "otherIdentity", identity: ["B", "G"] },
    });
    // It stands in one slot only.
    expect(slotOf(project, "BG")).toMatchObject({ state: "empty" });

    owned.set("ana", [{ ...FIRST, isCommanderDeck: false }]);
    expect(await readSlot(id, "WU")).toMatchObject({
      deck: { id: "first" },
      misfit: { kind: "otherFormat" },
    });
  });

  it("empties its slot when it is deleted, and changes nothing else", async () => {
    const id = await aProject();
    await pin(id, "WU", "second");
    await projects.decide(
      "ana",
      { projectId: id, key: "UB" },
      { kind: "skip", skipped: true }
    );

    memory.deleteDeck("second");
    owned.set("ana", []);

    const project = await projects.read("ana", id);
    expect(slotOf(project, "WU")).toMatchObject({ state: "empty" });
    expect(slotOf(project, "UB")).toMatchObject({ state: "skipped" });
  });

  it("is refused when it is deleted while it is put there", async () => {
    const id = await aProject();
    memory.deleteDeck("second");

    expect(await pin(id, "WU", "second")).toEqual({
      kind: "refused",
      why: "deckGone",
    });
  });
});

describe("a planned commander", () => {
  it("is what Scryfall says of the card, and reads as planned until a deck fills the slot", async () => {
    owned.set("ana", []);
    const id = await aProject();

    const planned = await plan(id, "WU", "oracle-brago", "blink");

    if (planned.kind !== "decided") throw new Error(planned.why);
    expect(slotOf(planned.project, "WU")).toEqual({
      key: "WU",
      identity: ["W", "U"],
      state: "planned",
      plan: {
        commanderOracleId: "oracle-brago",
        commanderName: "Brago, King Eternal",
        note: "blink",
      },
    });
    expect(planned.project.progress).toMatchObject({ planned: 1, empty: 31 });

    owned.set("ana", [FIRST]);
    expect(await readSlot(id, "WU")).toMatchObject({ state: "built" });
  });

  it("needs no note, and can be forgotten", async () => {
    const id = await aProject();
    await plan(id, "U", "oracle-talrand");
    expect(await readSlot(id, "U")).toMatchObject({
      plan: {
        commanderOracleId: "oracle-talrand",
        commanderName: "Talrand, Sky Summoner",
      },
    });
    expect(await readSlot(id, "U")).not.toHaveProperty("plan.note");

    await projects.decide(
      "ana",
      { projectId: id, key: "U" },
      { kind: "plan", plan: null }
    );
    expect(await readSlot(id, "U")).toMatchObject({ state: "empty" });
  });

  it.each([
    ["WU", "oracle-talrand", { why: "commanderDoesNotFit", identity: ["U"] }],
    ["U", "oracle-brago", { why: "commanderDoesNotFit", identity: ["W", "U"] }],
    ["U", "oracle-counterspell", { why: "notACommander" }],
    ["U", "oracle-nowhere", { why: "cardGone" }],
    ["U", "oracle-unanswered", { why: "cardUnknown" }],
  ] as const)(
    "is refused in the slot %s for %s, and nothing is stored",
    async (key, card, refusal) => {
      const id = await aProject();

      expect(await plan(id, key, card)).toEqual({
        kind: "refused",
        ...refusal,
      });
      expect((await memory.store.find("ana", id))?.decisions).toEqual([]);
    }
  );
});

describe("a skipped slot", () => {
  it("leaves the count, and comes back with what was decided for it", async () => {
    const id = await aProject();
    await pin(id, "WU", "second");

    await projects.decide(
      "ana",
      { projectId: id, key: "WU" },
      { kind: "skip", skipped: true }
    );
    const project = await projects.read("ana", id);
    expect(slotOf(project, "WU")).toEqual({
      key: "WU",
      identity: ["W", "U"],
      state: "skipped",
    });
    expect(project?.progress).toEqual({
      built: 0,
      planned: 0,
      empty: 31,
      skipped: 1,
      counted: 31,
    });

    await projects.decide(
      "ana",
      { projectId: id, key: "WU" },
      { kind: "skip", skipped: false }
    );
    expect(await readSlot(id, "WU")).toMatchObject({ deck: { id: "second" } });
  });
});

describe("a project that is not the player's", () => {
  it("answers as one that never was, asks Scryfall nothing and does not change", async () => {
    const id = await aProject();
    const asked: string[] = [];
    const bo = makeDeckProjects({
      store: memory.store,
      decks: inMemoryProjectDecks(() => []),
      commanders: {
        read: async (oracleId) => {
          asked.push(oracleId);
          return { state: "gone" };
        },
      },
    });
    const talrand = {
      kind: "plan",
      plan: { commanderOracleId: "oracle-talrand" },
    } as const;

    expect(await bo.read("bo", id)).toBeNull();
    expect(await bo.decide("bo", { projectId: id, key: "U" }, talrand)).toEqual(
      {
        kind: "refused",
        why: "notFound",
      }
    );
    expect(await bo.rename("bo", id, "Mine")).toBe(false);
    await bo.remove("bo", id);
    expect(asked).toEqual([]);
    expect((await projects.read("ana", id))?.name).toBe("One of each");
  });

  it("has only the slots of its template", async () => {
    const id = await projects.create("ana", {
      name: "Pairs",
      template: "pairs10",
    });

    expect(
      await projects.decide(
        "ana",
        { projectId: id ?? "", key: "WUBRG" },
        {
          kind: "skip",
          skipped: true,
        }
      )
    ).toEqual({ kind: "refused", why: "notFound" });
  });
});
