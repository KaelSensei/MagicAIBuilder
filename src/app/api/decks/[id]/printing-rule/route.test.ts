// @vitest-environment node
/**
 * The printing rule of one deck through its route (I-57 slice 10, requirements 5.1 and 5.3).
 *
 * Sociable: the real route, schema and stores, over tables in memory. The stub answers no other
 * table, so a write to the deck or to one of its cards would throw. The session is faked; the 401
 * without one is pinned by `src/app/api/route-policy.test.ts`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { logger } from "@/lib/logger";
import type { PrintingPreferenceFields } from "@/lib/printing/printing-preference";

const fake = vi.hoisted(() => ({
  auth: vi.fn(),
  accountRules: new Map<string, unknown>(),
  /** The owner of each deck. */
  decks: new Map<string, string>(),
  deckRules: new Map<string, object>(),
  /** The code of the error every use of the table throws; "" for none. */
  failure: { current: "" },
}));

interface OwnedWhere {
  readonly deckId: string;
  readonly deck: { readonly userId: string };
}

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const table = () => {
    const code = fake.failure.current;
    if (code) throw Object.assign(new Error("no table"), { code });
    return fake.deckRules;
  };
  const isOwned = ({ deckId, deck }: OwnedWhere) =>
    fake.decks.get(deckId) === deck.userId;
  return stubPrisma(await importOriginal(), {
    user: {
      findUnique: async ({ where }: { where: { id: string } }) => where,
    },
    deck: {
      findFirst: async ({
        where,
      }: {
        where: { id: string; userId: string };
      }) =>
        fake.decks.get(where.id) === where.userId ? { id: where.id } : null,
    },
    printingPreference: {
      findUnique: async ({ where }: { where: { userId: string } }) =>
        fake.accountRules.get(where.userId) ?? null,
    },
    deckPrintingRule: {
      findFirst: async ({ where }: { where: OwnedWhere }) =>
        (isOwned(where) && table().get(where.deckId)) || null,
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { deckId: string };
        create: object;
        update: object;
      }) => {
        const stored = table().get(where.deckId);
        table().set(where.deckId, stored ? { ...stored, ...update } : create);
        return where;
      },
      deleteMany: async ({ where }: { where: OwnedWhere }) => {
        if (isOwned(where)) table().delete(where.deckId);
      },
    },
  });
});
vi.mock(import("@/lib/auth/config"), () => ({ auth: fake.auth }));

import { DELETE, GET, PUT } from "./route";

const NEWEST: PrintingPreferenceFields = {
  order: "newest",
  frame: null,
  excludeUniversesBeyond: true,
  excludeSecretLair: true,
  excludeTheList: true,
  excludePromo: true,
  ownedFirst: true,
};
const CLASSIC: PrintingPreferenceFields = {
  ...NEWEST,
  order: "frame",
  frame: "classic",
  ownedFirst: false,
};

const pathOf = (id: string) => ({ params: Promise.resolve({ id }) });
const requestOf = (method: string, body?: unknown) =>
  new Request("http://localhost/api/decks/showcase/printing-rule", {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const read = (deckId = "showcase") => GET(requestOf("GET"), pathOf(deckId));
const rules = async (deckId?: string): Promise<unknown> =>
  (await read(deckId)).json();
const save = (body: unknown, deckId = "showcase") =>
  PUT(requestOf("PUT", body), pathOf(deckId));
const remove = (deckId = "showcase") =>
  DELETE(requestOf("DELETE"), pathOf(deckId));
const signInAs = (id: string) => fake.auth.mockResolvedValue({ user: { id } });

beforeEach(() => {
  fake.accountRules.clear();
  fake.deckRules.clear();
  fake.failure.current = "";
  fake.decks.clear();
  fake.decks.set("showcase", "kael").set("budget", "kael");
  signInAs("kael");
});
afterEach(() => vi.restoreAllMocks());

describe("the rules a deck may follow", () => {
  it("are none for a player who saved none: no default is shown as theirs (D-46)", async () => {
    expect(await rules()).toEqual({ deck: null, account: null });
  });

  it("are its own and its owner's, and its own is no other deck's", async () => {
    fake.accountRules.set("kael", NEWEST);

    const saved = await save(CLASSIC);

    expect(saved.status).toBe(204);
    expect(await rules()).toEqual({ deck: CLASSIC, account: NEWEST });
    expect(await rules("budget")).toEqual({ deck: null, account: NEWEST });
  });

  it("are replaced whole, the frame included, and removed without a trace", async () => {
    await save(CLASSIC);
    await save(NEWEST);
    expect(await rules()).toEqual({ deck: NEWEST, account: null });

    expect((await remove()).status).toBe(204);
    expect((await remove()).status).toBe(204);
    expect(await rules()).toEqual({ deck: null, account: null });
  });
});

describe("another player", () => {
  it("finds no such deck, and changes nothing", async () => {
    await save(CLASSIC);
    signInAs("rival");

    const answers = await Promise.all([read(), save(NEWEST), remove()]);
    const missing = await read("nowhere");

    expect(answers.map(({ status }) => status)).toEqual([404, 404, 404]);
    expect(await answers[0]?.json()).toEqual(await missing.json());
    signInAs("kael");
    expect(await rules()).toMatchObject({ deck: CLASSIC });
  });
});

it.each([
  ["half a rule", { order: "newest" }],
  ["a frame without its order", { ...NEWEST, frame: "classic" }],
  ["an unknown field", { ...NEWEST, deckId: "budget" }],
])("refuses %s, and keeps the rule saved", async (_label, body) => {
  await save(CLASSIC);

  expect((await save(body)).status).toBe(400);
  expect(await rules()).toMatchObject({ deck: CLASSIC });
});

it("before the table exists, reads as no rule of its own and refuses to save one", async () => {
  vi.spyOn(logger, "error").mockImplementation(() => undefined);
  fake.failure.current = "P2021";
  fake.accountRules.set("kael", NEWEST);

  expect(await rules()).toEqual({ deck: null, account: NEWEST });
  expect((await save(CLASSIC)).status).toBe(500);
});

it("a database that fails is an error, not a deck without a rule", async () => {
  vi.spyOn(logger, "error").mockImplementation(() => undefined);
  fake.failure.current = "P1001";

  expect((await read()).status).toBe(500);
});
