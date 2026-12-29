import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockFindUnique, mockUpdate, mockUserFindUnique, mockUserUpsert } = vi.hoisted(
  () => ({
    mockFindUnique: vi.fn(),
    mockUpdate: vi.fn(),
    mockUserFindUnique: vi.fn(),
    mockUserUpsert: vi.fn(),
  })
);

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const { privateDeckTransaction } = await import("@/test/no-search-row");
  return stubPrisma(await importOriginal(), {
    deck: { findUnique: mockFindUnique, update: mockUpdate },
    user: { findUnique: mockUserFindUnique, upsert: mockUserUpsert },
    $transaction: privateDeckTransaction({ deck: { update: mockUpdate } }),
  });
});

const { mockAuth } = vi.hoisted(() => ({ mockAuth: vi.fn() }));
vi.mock(import("@/lib/auth/config"), () => ({ auth: mockAuth }));

// `revalidateTag` needs Next's request store; outside a server it throws.
const { mockRevalidateTag } = vi.hoisted(() => ({
  mockRevalidateTag: vi.fn(),
}));
vi.mock(import("next/cache"), () => ({ revalidateTag: mockRevalidateTag }));

import { shareLinkCacheTag } from "@/lib/deck/share-link-cache";
import { DELETE, POST } from "./route";

const OWNER = "user-1";
const INTRUDER = "user-2";

/**
 * `requireAuth` resolves the session id against the database on every call -
 * it does not trust the JWT's id outright, because that id rides in a signed
 * cookie and outlives the row it points at. So `prisma.user.findUnique` is on
 * the path of every authenticated request here, and a mock that stubs only
 * `prisma.deck` makes each one throw before it reaches the route.
 */
function signedInAs(id: string): void {
  mockAuth.mockResolvedValue({ user: { id, name: "Someone", email: "s@test.com" } });
  mockUserFindUnique.mockResolvedValue({
    id,
    name: "Someone",
    email: "s@test.com",
    image: null,
  });
}

function params(id = "deck-1") {
  return { params: Promise.resolve({ id }) };
}

/**
 * The share-link endpoint.
 *
 * A share token is a capability: whoever holds the URL can read the deck, and
 * `/api/share/[token]` checks `shareEnabled` and never `isPublic` — which is
 * how listing those tokens in the sitemap turned "anyone with this link" into
 * "anyone at all" (#521). So the properties that matter here are who can mint a
 * token, whether minting one twice invalidates the first, and whether revoking
 * really revokes.
 */
describe("POST /api/decks/[id]/share", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdate.mockImplementation(({ data }: { data: { shareToken: string } }) =>
      Promise.resolve({ id: "deck-1", ...data })
    );
  });

  it("mints a token for the owner and enables sharing", async () => {
    signedInAs(OWNER);
    mockFindUnique
      .mockResolvedValueOnce({ id: "deck-1", userId: OWNER })
      .mockResolvedValueOnce({ id: "deck-1", userId: OWNER, shareToken: null });

    const response = await POST(new Request("http://localhost:3000"), params());
    const body = (await response.json()) as { shareToken?: string; shareUrl?: string };

    expect(response.status).toBe(200);
    expect(body.shareToken).toMatch(/^[\w-]{12}$/);
    expect(body.shareUrl).toContain(`/share/${body.shareToken}`);
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ shareEnabled: true }) })
    );
  });

  describe("the address of the link", () => {
    beforeEach(() => {
      signedInAs(OWNER);
      mockFindUnique.mockResolvedValue({
        id: "deck-1",
        userId: OWNER,
        shareToken: "abcdefghijkl",
      });
    });
    afterEach(() => {
      vi.unstubAllEnvs();
    });

    async function linkAskedFrom(request: Request): Promise<unknown> {
      const response = await POST(request, params());
      const body: unknown = await response.json();
      return body;
    }

    // The player copies this link into a chat: "/share/abc" alone opens nothing.
    it.each([
      ["unset", undefined],
      ["empty", ""],
    ])(
      "is a whole one on the site the player is on when the public address is %s",
      async (_case, configured) => {
        vi.stubEnv("NEXT_PUBLIC_APP_URL", configured);

        const link = await linkAskedFrom(
          new Request("https://decks.example.test/api/decks/deck-1/share", {
            method: "POST",
          })
        );

        expect(link).toMatchObject({
          shareUrl: "https://decks.example.test/share/abcdefghijkl",
        });
      }
    );

    it.each(["https://public.example.test", "https://public.example.test/"])(
      "names the configured public address, %s",
      async (configured) => {
        vi.stubEnv("NEXT_PUBLIC_APP_URL", configured);

        const link = await linkAskedFrom(
          new Request("https://internal.example.test/api/decks/deck-1/share", {
            method: "POST",
          })
        );

        expect(link).toMatchObject({
          shareUrl: "https://public.example.test/share/abcdefghijkl",
        });
      }
    );
  });

  /**
   * Re-opening the dialog must not silently break every link already handed
   * out. The existing token is reused rather than regenerated, and nothing in
   * the response would tell the owner if it were not.
   */
  it("reuses an existing token instead of rotating it", async () => {
    signedInAs(OWNER);
    mockFindUnique
      .mockResolvedValueOnce({ id: "deck-1", userId: OWNER })
      .mockResolvedValueOnce({ id: "deck-1", userId: OWNER, shareToken: "already-set1" });

    const response = await POST(new Request("http://localhost:3000"), params());

    await expect(response.json()).resolves.toMatchObject({ shareToken: "already-set1" });
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ shareToken: "already-set1" }),
      })
    );
  });

  it("refuses another account's deck and mints nothing", async () => {
    signedInAs(INTRUDER);
    mockFindUnique.mockResolvedValueOnce({ id: "deck-1", userId: OWNER });

    const response = await POST(new Request("http://localhost:3000"), params());
    const body = (await response.json()) as { shareToken?: string };

    expect(response.status).toBe(403);
    expect(body.shareToken).toBeUndefined();
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("refuses an ownerless deck", async () => {
    signedInAs(OWNER);
    mockFindUnique.mockResolvedValueOnce({ id: "deck-1", userId: null });

    const response = await POST(new Request("http://localhost:3000"), params());

    expect(response.status).toBe(403);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("returns 401 and mints nothing when unauthenticated", async () => {
    mockAuth.mockResolvedValue(null);

    const response = await POST(new Request("http://localhost:3000"), params());

    expect(response.status).toBe(401);
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});

describe("DELETE /api/decks/[id]/share", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdate.mockResolvedValue({ id: "deck-1" });
  });

  /**
   * Clearing `shareToken` as well as the flag is the point: leaving the token
   * behind would let a revoked link start working again the next time sharing
   * was switched on, for whoever still had it.
   */
  it("clears the token, not just the flag", async () => {
    signedInAs(OWNER);
    mockFindUnique.mockResolvedValueOnce({ id: "deck-1", userId: OWNER });

    const response = await DELETE(new Request("http://localhost:3000"), params());

    expect(response.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: "deck-1" },
      data: { shareToken: null, shareEnabled: false },
    });
  });

  /**
   * The share page keeps the deck behind a token in Next's data cache for a
   * minute (`share/[token]/page.tsx`). Clearing the row is not enough: a
   * visitor who reloads inside that minute would still see the deck. The
   * route purges the token's cache tag so the link dies with the row (OD-12).
   */
  it("purges the share page cached under the revoked token, so the link stops working at once", async () => {
    signedInAs(OWNER);
    mockFindUnique
      .mockResolvedValueOnce({ id: "deck-1", userId: OWNER })
      .mockResolvedValueOnce({ shareToken: "already-set1" });

    const response = await DELETE(new Request("http://localhost:3000"), params());

    expect(response.status).toBe(200);
    expect(mockRevalidateTag).toHaveBeenCalledWith(
      shareLinkCacheTag("already-set1")
    );
  });

  it("refuses another account's deck and revokes nothing", async () => {
    signedInAs(INTRUDER);
    mockFindUnique.mockResolvedValueOnce({ id: "deck-1", userId: OWNER });

    const response = await DELETE(new Request("http://localhost:3000"), params());

    expect(response.status).toBe(403);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("returns 404 for a deck that does not exist", async () => {
    signedInAs(OWNER);
    mockFindUnique.mockResolvedValueOnce(null);

    const response = await DELETE(new Request("http://localhost:3000"), params());

    expect(response.status).toBe(404);
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});
