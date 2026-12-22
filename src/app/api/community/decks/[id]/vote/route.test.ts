import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Mock Prisma ──────────────────────────────────────────────────────────────

const {
  mockDeckFindUnique,
  mockVoteFindMany,
  mockVoteUpsert,
  mockVoteDeleteMany,
} = vi.hoisted(() => ({
  mockDeckFindUnique: vi.fn(),
  mockVoteFindMany: vi.fn(),
  mockVoteUpsert: vi.fn(),
  mockVoteDeleteMany: vi.fn(),
}));

// requireAuth resolves the session id against the database, so authenticated
// route tests need that row to exist. These routes never query prisma.user
// themselves, so one persistent echo stub covers every case.
const { mockUserFindUnique } = vi.hoisted(() => ({
  mockUserFindUnique: vi.fn(async ({ where }: { where: { id?: string } }) => ({
    id: where.id ?? "user-1",
    name: null,
    email: null,
    image: null,
  })),
}));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    user: { findUnique: mockUserFindUnique },
    deck: { findUnique: mockDeckFindUnique },
    deckVote: {
      findMany: mockVoteFindMany,
      upsert: mockVoteUpsert,
      deleteMany: mockVoteDeleteMany,
    },
  });
});

// ─── Mock NextAuth auth() ─────────────────────────────────────────────────────

const { mockAuth } = vi.hoisted(() => ({ mockAuth: vi.fn() }));
vi.mock(import("@/lib/auth/config"), () => ({ auth: mockAuth }));

// ─── Import after mocks ───────────────────────────────────────────────────────

import { GET, POST, DELETE } from "./route";
import { answerPastTheLimit } from "@/test/route-budget";

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const PUBLIC_DECK = { id: "deck-1", userId: "owner-1", isPublic: true };
const PRIVATE_DECK = { id: "deck-1", userId: "owner-1", isPublic: false };

function params() {
  return { params: Promise.resolve({ id: "deck-1" }) };
}

function voteRequest(body: unknown) {
  return new Request("http://localhost/api/community/decks/deck-1/vote", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

function signedInAs(userId: string) {
  mockAuth.mockResolvedValue({ user: { id: userId } });
}

describe("GET /api/community/decks/[id]/vote", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue(null);
  });

  it("tallies votes for an anonymous viewer", async () => {
    mockDeckFindUnique.mockResolvedValue(PUBLIC_DECK);
    mockVoteFindMany.mockResolvedValue([
      { userId: "a", deckId: "deck-1", value: 1 },
      { userId: "b", deckId: "deck-1", value: 1 },
      { userId: "c", deckId: "deck-1", value: -1 },
    ]);

    const body = await (
      await GET(new Request("http://localhost"), params())
    ).json();

    expect(body).toMatchObject({
      score: 1,
      upvotes: 2,
      downvotes: 1,
      viewerVote: null,
    });
  });

  it("reports the viewer's own vote when signed in", async () => {
    signedInAs("voter-1");
    mockDeckFindUnique.mockResolvedValue(PUBLIC_DECK);
    mockVoteFindMany.mockResolvedValue([
      { userId: "voter-1", deckId: "deck-1", value: -1 },
    ]);

    const body = await (
      await GET(new Request("http://localhost"), params())
    ).json();

    expect(body.viewerVote).toBe(-1);
  });

  it("404s a private deck for anyone but its owner", async () => {
    mockDeckFindUnique.mockResolvedValue(PRIVATE_DECK);

    const response = await GET(new Request("http://localhost"), params());

    expect(response.status).toBe(404);
  });
});

describe("POST /api/community/decks/[id]/vote", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockVoteFindMany.mockResolvedValue([]);
  });

  it("rejects an anonymous caller", async () => {
    mockAuth.mockResolvedValue(null);

    const response = await POST(voteRequest({ value: 1 }), params());

    expect(response.status).toBe(401);
    expect(mockVoteUpsert).not.toHaveBeenCalled();
  });

  it("stores an upvote", async () => {
    signedInAs("voter-1");
    mockDeckFindUnique.mockResolvedValue(PUBLIC_DECK);

    const response = await POST(voteRequest({ value: 1 }), params());

    expect(response.status).toBe(201);
    expect(mockVoteUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId_deckId: { userId: "voter-1", deckId: "deck-1" } },
        update: { value: 1 },
      })
    );
  });

  it("upserts so flipping a vote replaces it instead of stacking a second row", async () => {
    signedInAs("voter-1");
    mockDeckFindUnique.mockResolvedValue(PUBLIC_DECK);

    await POST(voteRequest({ value: 1 }), params());
    await POST(voteRequest({ value: -1 }), params());

    expect(mockVoteUpsert).toHaveBeenCalledTimes(2);
    expect(mockVoteUpsert.mock.calls[1][0].update).toEqual({ value: -1 });
  });

  it("rejects a value that is neither 1 nor -1", async () => {
    signedInAs("voter-1");
    mockDeckFindUnique.mockResolvedValue(PUBLIC_DECK);

    for (const value of [0, 2, -5]) {
      const response = await POST(voteRequest({ value }), params());
      expect(response.status).toBe(400);
    }
    expect(mockVoteUpsert).not.toHaveBeenCalled();
  });

  it("forbids voting on your own deck", async () => {
    signedInAs("owner-1");
    mockDeckFindUnique.mockResolvedValue(PUBLIC_DECK);

    const response = await POST(voteRequest({ value: 1 }), params());

    expect(response.status).toBe(403);
    expect(mockVoteUpsert).not.toHaveBeenCalled();
  });

  it("404s a deck the caller cannot see", async () => {
    signedInAs("voter-1");
    mockDeckFindUnique.mockResolvedValue(PRIVATE_DECK);

    const response = await POST(voteRequest({ value: 1 }), params());

    expect(response.status).toBe(404);
  });
});

describe("DELETE /api/community/decks/[id]/vote", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockVoteFindMany.mockResolvedValue([]);
  });

  it("rejects an anonymous caller", async () => {
    mockAuth.mockResolvedValue(null);

    const response = await DELETE(new Request("http://localhost"), params());

    expect(response.status).toBe(401);
  });

  it("clears only the caller's own vote", async () => {
    signedInAs("voter-1");
    mockDeckFindUnique.mockResolvedValue(PUBLIC_DECK);

    await DELETE(new Request("http://localhost"), params());

    expect(mockVoteDeleteMany).toHaveBeenCalledWith({
      where: { userId: "voter-1", deckId: "deck-1" },
    });
  });

  it("is idempotent when no vote exists", async () => {
    signedInAs("voter-1");
    mockDeckFindUnique.mockResolvedValue(PUBLIC_DECK);
    mockVoteDeleteMany.mockResolvedValue({ count: 0 });

    const response = await DELETE(new Request("http://localhost"), params());

    expect(response.status).toBe(200);
  });

  it("does not reveal the tally of a deck the caller cannot see", async () => {
    signedInAs("voter-1");
    mockDeckFindUnique.mockResolvedValue(PRIVATE_DECK);
    mockVoteFindMany.mockResolvedValue([
      { userId: "owner-1", deckId: "deck-1", value: 1 },
      { userId: "someone", deckId: "deck-1", value: 1 },
    ]);

    const response = await DELETE(new Request("http://localhost"), params());

    expect(response.status).toBe(404);
    expect(mockVoteDeleteMany).not.toHaveBeenCalled();
    expect(mockVoteFindMany).not.toHaveBeenCalled();
  });
});

describe("the rate limit on votes (I-38 requirement 5.3)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDeckFindUnique.mockResolvedValue(null);
  });

  it("refuses a player's vote past the limit before it reads the deck, and nobody else's", async () => {
    signedInAs("flooder-1");
    const refused = await answerPastTheLimit("community/decks/[id]/vote", () =>
      POST(voteRequest({ value: 1 }), params())
    );

    expect(refused).toEqual({ status: 429, retryAfter: "60" });
    expect(mockDeckFindUnique).toHaveBeenCalledTimes(30);

    signedInAs("neighbour-1");
    expect((await POST(voteRequest({ value: 1 }), params())).status).toBe(404);
  });

  it("counts a cleared vote with the votes", async () => {
    signedInAs("flooder-2");
    await answerPastTheLimit("community/decks/[id]/vote", () =>
      POST(voteRequest({ value: 1 }), params())
    );

    const clearing = await DELETE(new Request("http://localhost"), params());

    expect(clearing.status).toBe(429);
    expect(mockVoteDeleteMany).not.toHaveBeenCalled();
  });
});
