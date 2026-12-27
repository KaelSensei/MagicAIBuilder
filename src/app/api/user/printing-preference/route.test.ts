// @vitest-environment node
/**
 * `GET` and `PUT /api/user/printing-preference` (I-57 slice 4): a player's
 * printing rule, the product's default until they save one.
 *
 * Sociable: the real route, schema and store, over a table of rows in memory.
 * The session is faked; the 401 without one is also pinned, with every other
 * route's, by `src/app/api/route-policy.test.ts`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { logger } from "@/lib/logger";
import type { PrintingPreferenceFields } from "@/lib/printing/printing-preference";

interface Row {
  readonly userId: string;
  readonly [column: string]: unknown;
}

const fake = vi.hoisted(() => ({
  auth: vi.fn(),
  findUnique: vi.fn(),
  upsert: vi.fn(),
}));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    // The guard reads the account behind the session: any signed-in one exists.
    user: {
      findUnique: async ({ where }: { where: { id: string } }) => where,
    },
    printingPreference: { findUnique: fake.findUnique, upsert: fake.upsert },
  });
});
vi.mock(import("@/lib/auth/config"), () => ({
  auth: fake.auth,
  handlers: {
    GET: async () => new Response(null, { status: 200 }),
    POST: async () => new Response(null, { status: 200 }),
  },
}));

import { GET, PUT } from "./route";

const rows = new Map<string, Row>();

const DEFAULT: PrintingPreferenceFields = {
  order: "newest",
  frame: null,
  excludeUniversesBeyond: true,
  excludeSecretLair: true,
  excludeTheList: true,
  excludePromo: true,
  ownedFirst: true,
};

const CLASSIC: PrintingPreferenceFields = {
  order: "frame",
  frame: "classic",
  excludeUniversesBeyond: true,
  excludeSecretLair: false,
  excludeTheList: false,
  excludePromo: false,
  ownedFirst: false,
};

function signInAs(userId: string): void {
  fake.auth.mockResolvedValue({ user: { id: userId } });
}

const put = (body: unknown) =>
  PUT(
    new Request("http://localhost/api/user/printing-preference", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
  );

const read = async (): Promise<unknown> => (await GET()).json();

beforeEach(() => {
  rows.clear();
  signInAs("kael");
  fake.findUnique.mockImplementation(
    async ({ where }: { where: { userId: string } }) =>
      rows.get(where.userId) ?? null
  );
  fake.upsert.mockImplementation(
    async ({
      where,
      create,
      update,
    }: {
      where: { userId: string };
      create: Row;
      update: Partial<Row>;
    }) => {
      const stored = rows.get(where.userId);
      rows.set(where.userId, stored ? { ...stored, ...update } : create);
      return { id: "row" };
    }
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("a player's printing rule", () => {
  it("is the product's default until they save one, and reading writes nothing", async () => {
    expect(await read()).toEqual({ isSaved: false, preference: DEFAULT });
    expect(rows.size).toBe(0);
  });

  it("is the one they saved, and nobody else's", async () => {
    const answer = await put(CLASSIC);

    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ isSaved: true, preference: CLASSIC });
    expect(await read()).toEqual({ isSaved: true, preference: CLASSIC });

    signInAs("rival");
    expect(await read()).toEqual({ isSaved: false, preference: DEFAULT });
  });

  it("is replaced whole by the next one, the frame included", async () => {
    await put(CLASSIC);
    await put({ ...DEFAULT, order: "cheapest" });

    expect(await read()).toEqual({
      isSaved: true,
      preference: { ...DEFAULT, order: "cheapest" },
    });
    expect(rows.size).toBe(1);
  });

  it.each([
    [
      "an order a later version stored",
      { order: "mostExpensive", frame: null },
    ],
    ["a frame a later version stored", { order: "frame", frame: "retro" }],
    ["a frame order without its frame", { order: "frame", frame: null }],
  ])("falls back to the default order for %s", async (_label, words) => {
    rows.set("kael", { userId: "kael", ...CLASSIC, ...words });

    expect(await read()).toEqual({
      isSaved: true,
      preference: { ...CLASSIC, order: "newest", frame: null },
    });
  });
});

describe("a body that is not a whole rule", () => {
  const { ownedFirst: _ownedFirst, ...withoutOwnedFirst } = DEFAULT;

  it.each<[string, unknown]>([
    ["not JSON", "{"],
    ["a list", []],
    ["an unknown order", { ...DEFAULT, order: "shiniest" }],
    ["a frame order without a frame", { ...DEFAULT, order: "frame" }],
    ["an unknown frame", { ...CLASSIC, frame: "retro" }],
    ["a frame with another order", { ...DEFAULT, frame: "classic" }],
    ["a missing switch", withoutOwnedFirst],
    ["a switch that is a word", { ...DEFAULT, excludePromo: "true" }],
    ["somebody else's id", { ...DEFAULT, userId: "rival" }],
  ])("is refused, and nothing is saved: %s", async (_label, body) => {
    const answer = await put(body);

    expect(answer.status).toBe(400);
    expect(rows.size).toBe(0);
  });
});

describe("without a session", () => {
  it("nothing is read or written", async () => {
    fake.auth.mockResolvedValue(null);

    expect((await GET()).status).toBe(401);
    expect((await put(CLASSIC)).status).toBe(401);
    expect(fake.findUnique).not.toHaveBeenCalled();
    expect(fake.upsert).not.toHaveBeenCalled();
  });
});

describe("when the database fails", () => {
  it("answers a JSON 500 and logs it, on a read and on a write", async () => {
    const logged = vi
      .spyOn(logger, "error")
      .mockImplementation(() => undefined);
    fake.findUnique.mockRejectedValue(new Error("db down"));
    fake.upsert.mockRejectedValue(new Error("db down"));

    const [onRead, onWrite] = [await GET(), await put(CLASSIC)];

    expect([onRead.status, onWrite.status]).toEqual([500, 500]);
    expect(await onRead.json()).toEqual({
      error: "Failed to read the printing preference",
    });
    expect(await onWrite.json()).toEqual({
      error: "Failed to save the printing preference",
    });
    expect(logged).toHaveBeenCalledTimes(2);
  });
});
