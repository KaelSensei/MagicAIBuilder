// @vitest-environment node
/**
 * The query budgets (I-71 slice 8, spec 2.3): how many SQL statements each main
 * read sends to PostgreSQL, and that the number does not follow the number of
 * decks, cards, players or collection rows.
 *
 * Each read runs on two seeded fixtures (`performance-fixture.ts`), a small one
 * and a full one. It fails when the full one costs more statements than the
 * small one (an N+1), or more than the budget below. A statement count does not
 * depend on timing, so nothing here needs a retry.
 *
 * A page is measured as one request: its metadata and its server render side
 * by side, sharing React's request cache, with Next's data cache empty. The
 * cookie is given, so decoding one costs nothing here; its session is a real
 * row, and the statement that checks it is counted. What the browser asks for afterwards is not part of the
 * page's budget: the library and the collection pages read nothing on the
 * server, so their API reads are measured instead.
 *
 * Opt-in, like the contract suites. It runs only when
 * `CONTRACT_TEST_DATABASE_URL` names a throwaway database with every migration
 * applied; the Lighthouse workflow gives it one. It never reads
 * `DATABASE_URL`, and deletes exactly the rows it created.
 *
 * ```sh
 * CONTRACT_TEST_DATABASE_URL=postgresql://… npx vitest run src/test/query-budgets.prisma.test.ts
 * ```
 *
 * To raise a budget, change its number here and say why in the pull request.
 */
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { CommanderDecksView } from "@/components/community/CommanderDecksView";
import { PublicDeckView } from "@/components/profile/PublicDeckView";
import { dataCache } from "@/test/data-cache-stand-in";
import { propsHandedTo } from "@/test/page-tree";
import {
  FULL_SIZE,
  removePerformanceFixture,
  seedPerformanceFixture,
  type FixtureSpec,
  type SeededFixture,
} from "@/test/performance-fixture";
import { queryCounter, type QueryCounter } from "@/test/query-counter";
import { startRequest } from "@/test/request-cache-stand-in";
import { getTranslations } from "@/test/server-intl";

const { mockAuth, mockGetTranslations } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockGetTranslations: vi.fn(),
}));

vi.mock(import("@/lib/auth/config"), () => ({ auth: mockAuth }));
vi.mock(import("next/cache"), () => import("@/test/data-cache-stand-in"));
vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
}));
vi.mock(import("react"), async (importOriginal) => {
  const { cache } = await import("@/test/request-cache-stand-in");
  return { ...(await importOriginal()), cache };
});

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL ?? "";

const SMALL: FixtureSpec = {
  key: "budget-small",
  commander: "Meren of Clan Nel Toth",
  size: {
    players: 2,
    publicDecks: 3,
    privateDecks: 1,
    singletons: 4,
    basicsPerColour: 1,
    collectionRows: 3,
  },
};
const FULL: FixtureSpec = {
  key: "budget-full",
  commander: "Atraxa, Praetors' Voice",
  size: FULL_SIZE,
};

/** One read under a budget. */
interface BudgetedRead {
  readonly name: string;
  /** The most statements one request may send. */
  readonly budget: number;
  /**
   * Makes the request.
   *
   * @returns how many items it answered with: an empty or failed answer costs
   *   few statements, and must not pass for a cheap one
   */
  readonly request: (fixture: SeededFixture) => Promise<number>;
}

/** The name of the one session a fixture's owner has. */
const sidOf = (userId: string) => `query-budget-${userId}`;

function signIn(userId: string | null): void {
  mockAuth.mockResolvedValue(
    userId === null
      ? null
      : { user: { id: userId }, registration: { sid: sidOf(userId) } }
  );
}

/** The answer's JSON; throws on any status but 200. */
async function jsonOf(response: Response): Promise<unknown> {
  if (response.status !== 200)
    throw new Error(`Answered ${response.status}: ${await response.text()}`);
  return response.json();
}

/** The length of the list `value` holds under `key`, or is. */
function lengthOf(value: unknown, key?: string): number {
  const list: unknown =
    key !== undefined && typeof value === "object" && value !== null
      ? Reflect.get(value, key)
      : value;
  if (!Array.isArray(list)) throw new Error(`No list under ${key ?? "root"}`);
  return list.length;
}

/** Opens `/deck/[id]`. @returns the cards its view shows */
async function openDeckPage(
  { featuredDeckId }: SeededFixture,
  viewerId: string | null
): Promise<number> {
  signIn(viewerId);
  const page = await import("@/app/[locale]/deck/[id]/page");
  const params = Promise.resolve({ locale: "en", id: featuredDeckId });
  const [, tree] = await Promise.all([
    page.generateMetadata({ params }),
    page.default({ params }),
  ]);
  return propsHandedTo(tree, PublicDeckView)?.deck.cards.length ?? 0;
}

/** Opens `/commanders/[slug]/decks`. @returns the decks its view lists */
async function openCommanderPage(
  { commanderSlug }: SeededFixture,
  viewerId: string | null
): Promise<number> {
  signIn(viewerId);
  const page = await import("@/app/[locale]/commanders/[slug]/decks/page");
  const params = Promise.resolve({ locale: "en", slug: commanderSlug });
  const [, tree] = await Promise.all([
    page.generateMetadata({ params }),
    page.default({ params }),
  ]);
  return propsHandedTo(tree, CommanderDecksView)?.decks.length ?? 0;
}

/**
 * The budgets are the counts measured on 2026-12-26, the day they were set. A
 * copied deck seen by the public costs one more since 2026-12-27: whether a
 * moderator hid its original, whose name the copy still holds (I-38 slice 9).
 * A page opened by a signed-in player costs one more since then too: it used to
 * believe the cookie, and now checks that its session stands (I-61 slice 2). The
 * API routes check it in the statement that already read the account.
 * A deck costs one more since 2026-12-28, the builds its owner shows, and the page of a copy
 * another, the build it was copied from (I-55 slice 11); no index could spare them, and each is
 * read beside the rest.
 */
const READS: readonly BudgetedRead[] = [
  {
    name: "/deck/[id], signed out",
    budget: 12,
    request: (fixture) => openDeckPage(fixture, null),
  },
  {
    name: "/deck/[id], opened by its owner",
    budget: 12,
    request: (fixture) => openDeckPage(fixture, fixture.ownerId),
  },
  {
    name: "GET /api/deck/[id]",
    budget: 6,
    request: async ({ featuredDeckId }) => {
      signIn(null);
      const { GET } = await import("@/app/api/deck/[id]/route");
      const response = await GET(new Request("http://localhost/api/deck"), {
        params: Promise.resolve({ id: featuredDeckId }),
      });
      return lengthOf(await jsonOf(response), "cards");
    },
  },
  {
    name: "/commanders/[slug]/decks, signed out",
    budget: 7,
    request: (fixture) => openCommanderPage(fixture, null),
  },
  {
    name: "/commanders/[slug]/decks, signed in",
    budget: 8,
    request: (fixture) => openCommanderPage(fixture, fixture.ownerId),
  },
  {
    name: "My Decks: GET /api/decks",
    // The sixth finds which decks of the page have another build (I-55 6.5). It is apart from the
    // deck query, so that the list still answers when it fails.
    budget: 6,
    request: async ({ ownerId }) => {
      signIn(ownerId);
      const { GET } = await import("@/app/api/decks/route");
      const url = "http://localhost/api/decks?page=0&limit=50";
      return lengthOf(await jsonOf(await GET(new NextRequest(url))), "decks");
    },
  },
  {
    name: "Collection: GET /api/collection",
    budget: 2,
    request: async ({ ownerId }) => {
      signIn(ownerId);
      const { GET } = await import("@/app/api/collection/route");
      return lengthOf(await jsonOf(await GET()));
    },
  },
  {
    name: "Collection: GET /api/collection/commitments",
    budget: 4,
    request: async ({ ownerId }) => {
      signIn(ownerId);
      const { GET } = await import("@/app/api/collection/commitments/route");
      return lengthOf(await jsonOf(await GET()), "printings");
    },
  },
];

describe.skipIf(databaseUrl === "")("Query budgets on PostgreSQL", () => {
  // Built in `beforeAll`: a skipped suite still runs this body to list its
  // cases, and must not build a client.
  let counter: QueryCounter;
  let small: SeededFixture;
  let full: SeededFixture;

  beforeAll(async () => {
    mockGetTranslations.mockImplementation(getTranslations);
    counter = queryCounter(databaseUrl);
    // Outside production the app takes the client it finds here instead of
    // building its own (`src/lib/db/prisma.ts`), so its reads are counted.
    // The routes and pages are imported by the first request, after this line.
    vi.stubGlobal("prisma", counter.client);
    small = await seedPerformanceFixture(counter.client, SMALL);
    full = await seedPerformanceFixture(counter.client, FULL);
    // Deleted with its account.
    await counter.client.userSession.createMany({
      data: [small, full].map(({ ownerId }) => ({
        userId: ownerId,
        sid: sidOf(ownerId),
        absoluteExpiresAt: new Date(Date.now() + 86_400_000),
      })),
    });
  }, 120_000);

  afterAll(async () => {
    await removePerformanceFixture(counter.client, SMALL);
    await removePerformanceFixture(counter.client, FULL);
    await counter.client.$disconnect();
    vi.unstubAllGlobals();
  }, 120_000);

  /** Sends one request, as the first visitor after a deployment would. */
  function measure(read: BudgetedRead, fixture: SeededFixture) {
    startRequest();
    dataCache.reset();
    return counter.record(() => read.request(fixture));
  }

  /** @returns what is wrong with the read's cost; empty when it holds its budget */
  async function breachesOf(read: BudgetedRead): Promise<readonly string[]> {
    const onSmall = await measure(read, small);
    const onFull = await measure(read, full);
    expect(onSmall.answer).toBeGreaterThan(0);
    expect(onFull.answer).toBeGreaterThan(onSmall.answer);

    const least = onSmall.statements.length;
    const most = onFull.statements.length;
    const costs = `${read.name}: ${least} statements for ${onSmall.answer} items, ${most} for ${onFull.answer}`;
    return [
      ...(most > least ? [`${costs}. It grows with the data.`] : []),
      ...(most > read.budget
        ? [`${costs}. Budget: ${read.budget}.`, ...onFull.statements]
        : []),
    ];
  }

  it.each(READS)("$name stays within its budget", async (read) => {
    expect(await breachesOf(read)).toEqual([]);
  });

  it("fails a read that sends one query per deck", async () => {
    const perDeck: BudgetedRead = {
      name: "one query per deck",
      budget: 1_000,
      request: async ({ ownerId }) => {
        const decks = await counter.client.deck.findMany({
          where: { userId: ownerId },
          select: { id: true },
        });
        const counts = await Promise.all(
          decks.map(({ id }) =>
            counter.client.deckCard.count({ where: { deckId: id } })
          )
        );
        return counts.length;
      },
    };

    expect(await breachesOf(perDeck)).toEqual([
      "one query per deck: 4 statements for 3 items, 43 for 42. It grows with the data.",
    ]);
  });
});
