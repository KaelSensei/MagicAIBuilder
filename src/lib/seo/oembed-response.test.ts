// @vitest-environment node
/**
 * What `GET /oembed` answers, over the real author lookup and an in-memory
 * database. The database keeps a deck's `isPublic` flag, so a lookup that forgot
 * to ask for public decks only would name a private deck's author here.
 */
import { PrismaClient } from "@prisma/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { likeMatches } from "@/test/postgres-like";
import { prismaQuery } from "@/test/prisma-query";
import { stubPrisma } from "@/test/prisma-stub";

import { getTranslations } from "@/test/server-intl";

const mockGetTranslations = vi.hoisted(() => vi.fn());
vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
}));

import { prismaLinkAuthorLookup } from "./link-author";
import { oembedResponse } from "./oembed-response";

mockGetTranslations.mockImplementation(getTranslations);

const SITE = "https://site.example";

interface StoredUser {
  readonly name: string | null;
  readonly username: string | null;
}

const KAEL: StoredUser = { name: "Kael Sensei", username: "kael" };
const NAMELESS: StoredUser = { name: "  ", username: "nameless" };
const ANONYMOUS: StoredUser = { name: null, username: null };
const DARK_ELF: StoredUser = { name: "Drizzt", username: "dark-elf" };

/** Decks by id. The private one is shared by link, which opens nothing here. */
const DECKS: ReadonlyMap<
  string,
  { readonly isPublic: boolean; readonly user: StoredUser | null }
> = new Map([
  ["public-deck", { isPublic: true, user: KAEL }],
  ["private-deck", { isPublic: false, user: KAEL }],
  ["nameless-deck", { isPublic: true, user: NAMELESS }],
  ["anonymous-deck", { isPublic: true, user: ANONYMOUS }],
  ["orphan-deck", { isPublic: true, user: null }],
]);

const findDeck = vi.fn(
  ({ where }: { where: { id: string; isPublic?: boolean } }) =>
    prismaQuery(() => {
      const deck = DECKS.get(where.id);
      // As Prisma does: a filter the query leaves out lets every row through.
      const passes = (where.isPublic ?? deck?.isPublic) === deck?.isPublic;
      return deck && passes ? { user: deck.user } : null;
    })
);

const findUser = vi.fn(
  ({ where }: { where: { username: { equals: string; mode: string } } }) =>
    prismaQuery(
      () =>
        [KAEL, NAMELESS, DARK_ELF].find(({ username }) =>
          likeMatches(username ?? "", where.username.equals, true)
        ) ?? null
    )
);

const { prisma } = stubPrisma(
  { prisma: new PrismaClient() },
  { deck: { findUnique: findDeck }, user: { findFirst: findUser } }
);

/** Asks the endpoint about `query`, the way a chat app does. */
async function ask(query: Readonly<Record<string, string>>) {
  const response = await oembedResponse(
    new URLSearchParams(query),
    prismaLinkAuthorLookup(prisma)
  );
  return {
    status: response.status,
    headers: Object.fromEntries(response.headers),
    body: await response.text(),
  };
}

/** The answer about one page of this site, parsed. */
async function askAbout(path: string): Promise<unknown> {
  const { status, body } = await ask({ url: `${SITE}${path}`, format: "json" });
  expect(status).toBe(200);
  return JSON.parse(body);
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_BASE_URL", SITE);
  findDeck.mockClear();
  findUser.mockClear();
});
afterEach(() => vi.unstubAllEnvs());

describe("GET /oembed for a deck", () => {
  it("names a public deck's author, their profile and the site", async () => {
    expect(await askAbout("/deck/public-deck")).toEqual({
      version: "1.0",
      type: "link",
      author_name: "Kael Sensei",
      author_url: "https://site.example/u/kael",
      provider_name: "MagicAIBuilder",
      provider_url: "https://site.example",
    });
  });

  it.each([
    ["/deck/anonymous-deck", "Unknown"],
    ["/fr/deck/anonymous-deck", "Inconnu"],
    ["/deck/orphan-deck", "Unknown"],
  ])(
    "gives %s the deck page's own fallback, and no profile to open",
    async (path, author) => {
      expect(await askAbout(path)).toEqual({
        version: "1.0",
        type: "link",
        author_name: author,
        provider_name: "MagicAIBuilder",
        provider_url: "https://site.example",
      });
    }
  );

  it("shows an author whose display name is blank under their username", async () => {
    expect(await askAbout("/deck/nameless-deck")).toMatchObject({
      author_name: "nameless",
      author_url: "https://site.example/u/nameless",
    });
  });

  it("sends the reader of a French page to the French profile", async () => {
    expect(await askAbout("/fr/deck/public-deck")).toMatchObject({
      author_url: "https://site.example/fr/u/kael",
    });
  });

  it("reads the author once, and no other column of the deck", async () => {
    await askAbout("/deck/public-deck");

    expect(findDeck.mock.calls).toEqual([
      [
        {
          where: {
            id: "public-deck",
            isPublic: true,
            moderationState: "visible",
          },
          select: {
            user: {
              select: { name: true, username: true, moderationState: true },
            },
          },
        },
      ],
    ]);
  });
});

describe("GET /oembed for a profile", () => {
  it("names the player under the username they registered, whatever casing the link has", async () => {
    expect(await askAbout("/u/KAEL")).toEqual({
      version: "1.0",
      type: "link",
      author_name: "Kael Sensei",
      author_url: "https://site.example/u/kael",
      provider_name: "MagicAIBuilder",
      provider_url: "https://site.example",
    });
    expect(findUser.mock.calls).toEqual([
      [
        {
          where: {
            username: { equals: "KAEL", mode: "insensitive" },
            moderationState: "visible",
          },
          select: { name: true, username: true, moderationState: true },
        },
      ],
    ]);
    expect(findDeck).not.toHaveBeenCalled();
  });

  it("answers 404 for /u/dark_elf when only dark-elf exists", async () => {
    const { status } = await ask({ url: `${SITE}/u/dark_elf` });

    expect(status).toBe(404);
  });
});

describe("GET /oembed for a page with no author to show", () => {
  it("answers a private deck exactly as an unknown one, so a stranger cannot tell them apart", async () => {
    const privateDeck = await ask({ url: `${SITE}/deck/private-deck` });
    const unknownDeck = await ask({ url: `${SITE}/deck/unknown-deck` });

    expect(privateDeck.status).toBe(404);
    expect(privateDeck).toEqual(unknownDeck);
  });

  it.each([
    ["an unknown profile", { url: `${SITE}/u/nobody` }],
    ["a share link", { url: `${SITE}/share/share-token` }],
    ["a builder link", { url: `${SITE}/builder/private-deck` }],
    ["another site's page", { url: "https://other.example/deck/public-deck" }],
    ["a request with no url", {}],
  ])("answers %s as it answers an unknown deck", async (_case, query) => {
    expect(await ask(query)).toEqual(
      await ask({ url: `${SITE}/deck/unknown-deck` })
    );
  });
});

describe("how long an answer of GET /oembed is kept", () => {
  it.each(["public-deck", "private-deck"])(
    "is a minute for %s, like the deck image, so a deck made private or public is seen so within a minute",
    async (id) => {
      const { headers } = await ask({ url: `${SITE}/deck/${id}` });

      expect(headers["cache-control"]).toBe("public, max-age=60, s-maxage=60");
    }
  );
});

describe("the format GET /oembed answers in", () => {
  it.each(["xml", "JSON", ""])(
    "answers 501 to format=%s and reads nothing, the site answering in JSON only",
    async (format) => {
      const { status } = await ask({
        url: `${SITE}/deck/public-deck`,
        format,
      });

      expect(status).toBe(501);
      expect(findDeck).not.toHaveBeenCalled();
    }
  );

  it("answers in JSON when the request names no format", async () => {
    const { status, headers } = await ask({ url: `${SITE}/deck/public-deck` });

    expect(status).toBe(200);
    expect(headers["content-type"]).toBe("application/json");
  });
});
