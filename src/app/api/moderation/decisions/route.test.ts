// @vitest-environment node
/**
 * `/api/moderation/decisions` and `/api/user/moderation-decisions` over
 * in-memory tables (I-38 slice 9). The moderator gate, the rules and the
 * adapters are the real ones; only the session, Next's cache and the database
 * are replaced. The SQL itself runs in `prisma-decision-store.prisma.test.ts`.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

/** The rows of one kind of item; a decision is about one of them. */
interface PackageRow {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly authorId: string;
  readonly isPublic: boolean;
  moderationState: string;
}

const fake = vi.hoisted(() => ({
  auth: vi.fn(),
  isModerator: true,
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));
const tables = vi.hoisted(
  (): {
    packages: PackageRow[];
    decisions: Record<string, unknown>[];
  } => ({ packages: [], decisions: [] })
);

vi.mock(import("next/cache"), async (importOriginal) => ({
  ...(await importOriginal()),
  revalidateTag: fake.revalidateTag,
  revalidatePath: fake.revalidatePath,
}));
vi.mock(import("@/lib/auth/config"), () => ({ auth: fake.auth }));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const none = { findMany: async () => [] };
  const members = {
    user: {
      findUnique: async ({ where }: { where: { id: string } }) => ({
        id: where.id,
        isModerator: fake.isModerator,
      }),
      findMany: async ({ where }: { where: { id?: unknown } }) =>
        where.id
          ? [
              {
                id: "ana",
                username: "ana",
                name: "Ana",
                moderationState: "visible",
              },
            ]
          : [],
    },
    deck: none,
    deckComment: none,
    deckRating: none,
    cardPackage: {
      findMany: async ({
        where: { id, moderationState },
      }: {
        where: { id?: { in: string[] }; moderationState?: string };
      }) =>
        tables.packages.filter(
          (row) =>
            (id?.in.includes(row.id) ?? true) &&
            (moderationState ?? row.moderationState) === row.moderationState
        ),
    },
    report: {
      findFirst: async () => null,
      updateMany: async () => ({ count: 0 }),
    },
    decision: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const id = `decision-${tables.decisions.length + 1}`;
        tables.decisions.unshift({ ...data, id, decidedAt: new Date() });
      },
      findMany: async ({ where }: { where: { authorId?: string } }) =>
        tables.decisions.filter(
          ({ authorId }) => (where.authorId ?? authorId) === authorId
        ),
    },
    // The state's conditional UPDATE: its values are the table, the state, the id.
    $executeRaw: async (
      _sql: unknown,
      _table: unknown,
      state: string,
      id: string
    ) => {
      const row = tables.packages.find((stored) => stored.id === id);
      if (!row || row.moderationState === state) return 0;
      row.moderationState = state;
      return 1;
    },
  };
  return stubPrisma(await importOriginal(), {
    ...members,
    $transaction: async (work: (tx: typeof members) => unknown) =>
      work(members),
  });
});

import { GET as readOwn } from "@/app/api/user/moderation-decisions/route";
import { GET, POST } from "./route";

const PACKAGE = { type: "package", id: "package-1" } as const;
const HIDE = {
  action: "hide",
  target: PACKAGE,
  ground: "rules",
  facts: " It is an advert. ",
  reportIds: [],
};

function decide(body: unknown): Promise<Response> {
  return POST(
    new Request("http://localhost/api/moderation/decisions", {
      method: "POST",
      body: JSON.stringify(body),
    })
  );
}

function signIn(id: string): void {
  fake.auth.mockResolvedValue({ user: { id } });
}

beforeEach(() => {
  fake.isModerator = true;
  signIn("moderator-1");
  fake.revalidateTag.mockClear();
  tables.decisions = [];
  tables.packages = [
    {
      id: PACKAGE.id,
      name: "Ramp",
      description: "Buy my cards",
      authorId: "ana",
      isPublic: true,
      moderationState: "visible",
    },
  ];
});

describe("POST /api/moderation/decisions", () => {
  it("answers 201 for a decision, then 200 for the same one again", async () => {
    const first = await decide(HIDE);
    expect(first.status).toBe(201);
    expect(await first.json()).toEqual({ changed: true });
    expect(fake.revalidateTag).toHaveBeenCalledWith("public-content");

    const second = await decide(HIDE);
    expect(second.status).toBe(200);
    expect(await second.json()).toEqual({ changed: false });
  });

  it("refuses a visitor, a player and the author", async () => {
    signIn("ana");
    expect((await decide(HIDE)).status).toBe(403);
    signIn("ben");
    fake.isModerator = false;
    expect((await decide(HIDE)).status).toBe(403);
    expect((await GET()).status).toBe(403);
    fake.auth.mockResolvedValue(null);
    expect((await decide(HIDE)).status).toBe(401);
    expect((await readOwn()).status).toBe(401);
  });

  it("answers 404 for an item that is gone", async () => {
    const target = { type: "deck", id: "gone" };
    expect((await decide({ ...HIDE, target })).status).toBe(404);
  });

  it.each([
    ["no ground", { ...HIDE, ground: undefined }],
    ["an unknown ground", { ...HIDE, ground: "taste" }],
    ["blank facts", { ...HIDE, facts: "  " }],
    ["facts too long", { ...HIDE, facts: "a".repeat(2001) }],
    ["a share link", { ...HIDE, target: { type: "shareLink", id: "d" } }],
    ["an unknown action", { ...HIDE, action: "delete" }],
    [
      "a ground on a restore",
      { action: "restore", target: PACKAGE, facts: "x", ground: "rules" },
    ],
  ])("refuses %s with 400", async (_why, body) => {
    expect((await decide(body)).status).toBe(400);
    expect(await (await GET()).json()).toEqual({ items: [] });
  });
});

it("lists the hidden item with its reasons to moderators, and tells the author why without naming anyone", async () => {
  await decide(HIDE);

  expect(await (await GET()).json()).toMatchObject({
    items: [
      {
        target: PACKAGE,
        reasons: { ground: "rules", facts: "It is an advert." },
        isOwn: false,
      },
    ],
  });

  signIn("ana");
  fake.isModerator = false;
  const own: unknown = await (await readOwn()).json();
  expect(own).toEqual({
    statements: [
      {
        id: "decision-1",
        target: PACKAGE,
        name: "Ramp",
        action: "hide",
        origin: "ownReview",
        ground: "rules",
        facts: "It is an advert.",
        decidedAt: expect.any(String),
        isInForce: true,
      },
    ],
  });

  signIn("ben");
  expect(await (await readOwn()).json()).toEqual({ statements: [] });
});
