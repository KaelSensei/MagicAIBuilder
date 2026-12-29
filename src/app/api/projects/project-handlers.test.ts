// @vitest-environment node
/**
 * Deck projects over HTTP (I-113 slice 2): the real use cases on the in-memory store, behind the
 * handlers of the three routes. `route-policy.test.ts` pins that the wired routes refuse a guest.
 */
import { NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_PROJECTS } from "@/lib/deck/projects/deck-project";
import type { DeckProjectStore } from "@/lib/deck/projects/deck-project-store";
import { makeDeckProjects } from "@/lib/deck/projects/deck-projects";
import { inMemoryDeckProjectStore } from "@/lib/deck/projects/testing/in-memory-deck-project-store";
import {
  anOwnedDeck,
  inMemoryProjectCommanders,
  inMemoryProjectDecks,
} from "@/lib/deck/projects/testing/in-memory-project-decks";
import { logger } from "@/lib/logger";
import { aScryfallCard } from "@/test/builders/scryfall";
import {
  projectHandlers,
  projectsHandlers,
  projectSlotHandlers,
} from "./project-handlers";
import type { ProjectRoutePorts } from "./project-route-kit";

/** An Oracle id with letters in it, since one may be sent in capitals. */
const id = (nth: number) =>
  `abcdef00-0000-4000-8000-${String(nth).padStart(12, "0")}`;
const TALRAND = aScryfallCard({
  oracle_id: id(1),
  name: "Talrand, Sky Summoner",
  type_line: "Legendary Creature — Merfolk Wizard",
  color_identity: ["U"],
});
const COUNTERSPELL = aScryfallCard({
  oracle_id: id(2),
  name: "Counterspell",
  type_line: "Instant",
  color_identity: ["U"],
});
const NOWHERE = id(97);
const UNANSWERED = id(98);

/** The routes with one session, over projects that others may share. */
function routes(
  store: DeckProjectStore,
  {
    userId = "ana",
    ...ports
  }: Partial<ProjectRoutePorts> & { readonly userId?: string } = {}
) {
  const spent: string[] = [];
  const spend = (name: string) => async (subject: string) => {
    spent.push(`${name} ${subject}`);
    return { allowed: true } as const;
  };
  const user = {
    id: userId,
    createdAt: new Date("2026-12-25T09:00:00.000Z"),
    onboardingDone: true,
  };
  const all: ProjectRoutePorts = {
    requireAuth: async () => ({ session: { user } }),
    projects: makeDeckProjects({
      store,
      decks: inMemoryProjectDecks((asked) =>
        asked === "ana" ? [anOwnedDeck()] : []
      ),
      commanders: inMemoryProjectCommanders(
        [TALRAND, COUNTERSPELL],
        [UNANSWERED]
      ),
    }),
    spendRead: spend("read"),
    spendEdit: spend("edit"),
    spendPlan: spend("plan"),
    ...ports,
  };
  const send = (method: string, body?: unknown) =>
    new Request("http://localhost/api/projects", {
      method,
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  const answer = async (response: Response) => ({
    status: response.status,
    body: response.status === 204 ? null : await response.json(),
    cache: response.headers.get("Cache-Control"),
  });
  const at = (projectId: string) => ({
    params: Promise.resolve({ id: projectId }),
  });
  return {
    spent,
    list: async () => answer(await projectsHandlers(all).GET()),
    post: async (body: unknown) =>
      answer(await projectsHandlers(all).POST(send("POST", body))),
    get: async (projectId: string) =>
      answer(await projectHandlers(all).GET(send("GET"), at(projectId))),
    rename: async (projectId: string, body: unknown) =>
      answer(
        await projectHandlers(all).PATCH(send("PATCH", body), at(projectId))
      ),
    remove: async (projectId: string) =>
      answer(await projectHandlers(all).DELETE(send("DELETE"), at(projectId))),
    decide: async (projectId: string, key: string, body: unknown) =>
      answer(
        await projectSlotHandlers(all).PATCH(send("PATCH", body), {
          params: Promise.resolve({ id: projectId, key }),
        })
      ),
  };
}

const NEW = { name: "One of each", template: "identities32" } as const;

let store: DeckProjectStore;
beforeEach(() => {
  store = inMemoryDeckProjectStore().store;
});
afterEach(() => {
  vi.restoreAllMocks();
});

async function created(): Promise<string> {
  const { body } = await routes(store).post(NEW);
  return String(body.id);
}
const decisionsOf = async (projectId: string) =>
  (await store.find("ana", projectId))?.decisions;

describe("deck projects over HTTP", () => {
  it("creates, lists, opens, renames and deletes a project, for no cache to keep", async () => {
    const { get, list, post, remove, rename } = routes(store);

    const made = await post({ ...NEW, name: "  One \n of   each " });
    expect(made).toMatchObject({
      status: 201,
      body: { id: expect.any(String) },
    });
    const { id: projectId } = made.body;
    expect(await list()).toMatchObject({
      status: 200,
      body: {
        projects: [
          { id: projectId, name: "One of each", progress: { built: 1 } },
        ],
      },
      cache: "private, no-store",
    });
    expect(await get(projectId)).toMatchObject({
      status: 200,
      body: { id: projectId, slots: { length: 32 } },
      cache: "private, no-store",
    });

    expect((await rename(projectId, { name: "Thirty-two" })).status).toBe(204);
    expect((await get(projectId)).body.name).toBe("Thirty-two");
    expect((await remove(projectId)).status).toBe(204);
    expect((await remove(projectId)).status).toBe(204);
    expect(await get(projectId)).toMatchObject({
      status: 404,
      body: { reason: "notFound" },
    });
  });

  it.each([
    {},
    { ...NEW, name: "" },
    { ...NEW, name: " \n\u0000 " },
    { ...NEW, name: "x".repeat(81) },
    { ...NEW, template: "guilds" },
    { ...NEW, userId: "bo" },
    { name: "One of each" },
  ])("refuses to create %j", async (bad) => {
    expect((await routes(store).post(bad)).status).toBe(400);
    expect(await store.list("ana")).toEqual([]);
  });

  it("takes a name of 80 characters, and refuses a new name of none", async () => {
    const { post, rename } = routes(store);
    expect((await post({ ...NEW, name: "x".repeat(80) })).status).toBe(201);
    const [project] = await store.list("ana");
    expect((await rename(project.id, { name: " " })).status).toBe(400);
    expect((await store.find("ana", project.id))?.name).toHaveLength(80);
  });

  it("says when the player has as many projects as the site keeps", async () => {
    for (let nth = 0; nth < MAX_PROJECTS; nth += 1) await created();

    expect(await routes(store).post(NEW)).toMatchObject({
      status: 409,
      body: { reason: "full" },
    });
  });

  it("answers a decision with the whole project", async () => {
    const projectId = await created();
    const { decide } = routes(store);

    expect(
      await decide(projectId, "WU", { kind: "pin", deckId: "deck-1" })
    ).toMatchObject({ status: 200, body: { id: projectId, name: NEW.name } });
    await decide(projectId, "UB", { kind: "skip", skipped: true });
    await decide(projectId, "U", {
      kind: "plan",
      plan: {
        commanderOracleId: id(1).toUpperCase(),
        note: "  draw\n spells ",
      },
    });

    expect(await decisionsOf(projectId)).toEqual([
      { key: "WU", pinnedDeckId: "deck-1", skipped: false },
      { key: "UB", skipped: true },
      {
        key: "U",
        skipped: false,
        plan: {
          commanderOracleId: id(1),
          commanderName: "Talrand, Sky Summoner",
          note: "draw spells",
        },
      },
    ]);
  });

  it.each([
    {},
    { kind: "build", deckId: "deck-1" },
    { kind: "pin" },
    { kind: "pin", deckId: "../deck" },
    { kind: "pin", deckId: "deck-1/.." },
    { kind: "pin", deckId: "deck-1", skipped: true },
    { kind: "skip", skipped: "yes" },
    { kind: "plan", plan: { commanderOracleId: "talrand" } },
    { kind: "plan", plan: { commanderOracleId: id(1), note: "x".repeat(201) } },
    {
      kind: "plan",
      plan: { commanderOracleId: id(1), commanderName: "Black Lotus" },
    },
    { kind: "plan", plan: { commanderOracleId: id(1), identity: ["W", "U"] } },
  ])("refuses the decision %j, and stores nothing of it", async (bad) => {
    const projectId = await created();

    expect((await routes(store).decide(projectId, "U", bad)).status).toBe(400);
    expect(await decisionsOf(projectId)).toEqual([]);
  });

  it.each([
    [404, { reason: "deckGone" }, { kind: "pin", deckId: "deck-9" }],
    [409, { reason: "deckDoesNotFit" }, { kind: "pin", deckId: "deck-1" }],
    [404, { reason: "cardGone" }, planOf(NOWHERE)],
    [424, { reason: "cardUnknown" }, planOf(UNANSWERED)],
    [409, { reason: "notACommander" }, planOf(id(2))],
    [409, { reason: "commanderDoesNotFit", identity: ["U"] }, planOf(id(1))],
  ])("answers %i, %j, for %j in the red slot", async (status, body, asked) => {
    const projectId = await created();

    expect(await routes(store).decide(projectId, "R", asked)).toMatchObject({
      status,
      body,
    });
    expect(await decisionsOf(projectId)).toEqual([]);
  });

  it("answers alike for another player's project, one that never was and an id of no shape", async () => {
    const projectId = await created();
    const bo = routes(store, { userId: "bo" });
    const skip = { kind: "skip", skipped: true };
    const gone = { status: 404, body: { reason: "notFound" } };

    for (const asked of [projectId, "never-was", "%00 ../"]) {
      expect(await bo.get(asked)).toMatchObject(gone);
      expect(await bo.rename(asked, { name: "Mine" })).toMatchObject(gone);
      expect(await bo.decide(asked, "WU", skip)).toMatchObject(gone);
      expect((await bo.remove(asked)).status).toBe(204);
    }
    expect(await routes(store).decide(projectId, "WX", skip)).toMatchObject(
      gone
    );
    expect(await store.find("ana", projectId)).toMatchObject({
      name: NEW.name,
      decisions: [],
    });
  });

  it("counts what asks Scryfall apart from the reads and the plain edits", async () => {
    const { decide, get, list, post, remove, rename, spent } = routes(store);
    const { id: projectId } = (await post(NEW)).body;
    await list();
    await get(projectId);
    await rename(projectId, { name: "Again" });
    await decide(projectId, "U", { kind: "skip", skipped: true });
    await decide(projectId, "U", planOf(id(1)));
    await decide(projectId, "U", { kind: "plan", plan: null });
    await remove(projectId);

    expect(spent.map((line) => line.replace(" ana", ""))).toEqual([
      "edit",
      "read",
      "read",
      "edit",
      "edit",
      "plan",
      "edit",
      "edit",
    ]);
  });

  it("answers 429 over a budget, and does nothing", async () => {
    const projectId = await created();
    const over = async () => ({ allowed: false, retryAfterMs: 2000 }) as const;
    const { decide, get, list, post, remove, rename } = routes(store, {
      spendRead: over,
      spendEdit: over,
      spendPlan: over,
    });

    for (const { status } of [
      await list(),
      await post(NEW),
      await get(projectId),
      await rename(projectId, { name: "Again" }),
      await decide(projectId, "U", { kind: "skip", skipped: true }),
      await decide(projectId, "U", planOf(id(1))),
      await remove(projectId),
    ]) {
      expect(status).toBe(429);
    }
    expect(await store.list("ana")).toMatchObject([
      { name: NEW.name, decisions: [] },
    ]);
  });

  it("refuses a visitor who is not signed in", async () => {
    const guest = routes(store, {
      requireAuth: async () => ({
        error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
      }),
    });

    expect((await guest.list()).status).toBe(401);
    expect((await guest.post(NEW)).status).toBe(401);
    expect((await guest.get("a")).status).toBe(401);
    expect((await guest.rename("a", { name: "b" })).status).toBe(401);
    expect((await guest.decide("a", "U", planOf(id(1)))).status).toBe(401);
    expect((await guest.remove("a")).status).toBe(401);
    expect(guest.spent).toEqual([]);
  });

  it.each([
    [503, { reason: "notReady" }, "P2021"],
    [500, {}, "P1001"],
  ])(
    "answers %i, %j, when the database says %s",
    async (status, body, code) => {
      const logged = vi.spyOn(logger, "error").mockReturnValue();
      vi.spyOn(logger, "warn").mockReturnValue();
      const fail = async () => {
        throw Object.assign(new Error("database"), { code });
      };

      const answer = await routes({ ...store, list: fail }).list();

      expect(answer).toMatchObject({ status, body });
      expect(logged).toHaveBeenCalledTimes(status === 500 ? 1 : 0);
    }
  );
});

function planOf(commanderOracleId: string) {
  return { kind: "plan", plan: { commanderOracleId } };
}
