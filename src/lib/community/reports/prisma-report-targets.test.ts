// @vitest-environment node
/**
 * Which items a report finds, and where a moderator is sent, over in-memory
 * tables that honour each query's `where` and `select`.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import {
  inMemoryPrisma,
  type InMemoryTables,
} from "@/test/in-memory-prisma-tables";
import type { ReportTarget } from "./report-contract";
import { prismaReportTargets } from "./prisma-report-targets";

const TOKEN = "live-token";

const deck = {
  id: "deck-1",
  name: "Atraxa",
  description: "  My primer.  ",
  userId: "ana",
  isPublic: true,
  shareEnabled: true,
  shareToken: TOKEN,
  moderationState: "visible",
};

const tables: InMemoryTables = new Map();

function targets() {
  // Never connected: the client is only the Proxy's target.
  const prisma = new PrismaClient({
    datasourceUrl: "postgresql://none:none@127.0.0.1:1/none",
  });
  return prismaReportTargets(inMemoryPrisma({ prisma }, tables).prisma);
}

beforeAll(() => {
  tables.set("deck", [
    deck,
    {
      ...deck,
      id: "deck-private",
      name: "Secret brew",
      isPublic: false,
      shareEnabled: false,
      shareToken: "dead-token",
    },
  ]);
  const onDeck = {
    userId: "ben",
    deckId: "deck-1",
    moderationState: "visible",
  };
  tables.set("deckComment", [
    { ...onDeck, id: "comment-1", body: "Rude words" },
    { ...onDeck, id: "comment-3", body: "Gone", moderationState: "hidden" },
    {
      ...onDeck,
      id: "comment-2",
      deckId: "deck-private",
      body: "Hidden words",
    },
  ]);
  tables.set("deckRating", [
    { ...onDeck, id: "review-1", title: "Bad", body: "x".repeat(700) },
    { ...onDeck, id: "stars-1", title: null, body: null },
  ]);
  tables.set("user", [
    ...[
      { id: "ana", username: "ana", name: "Ana" },
      { id: "ben", username: "ben", name: null },
      { id: "nameless", username: null, name: "No profile" },
    ].map((user) => ({ ...user, moderationState: "visible" })),
  ]);
  const wishlist = { giftAudience: "link", shareToken: null };
  tables.set("wishlistSettings", [
    { ...wishlist, id: "list-1", userId: "ana", shareToken: "gift-token" },
    { ...wishlist, id: "list-2", userId: "ben", giftAudience: "private" },
  ]);
  const cardPackage = {
    authorId: "ben",
    name: "Ramp",
    description: "Fast",
    moderationState: "visible",
  };
  tables.set("cardPackage", [
    { ...cardPackage, id: "package-1", isPublic: true },
    { ...cardPackage, id: "package-2", isPublic: false },
  ]);
});

describe("finding the item a reader named", () => {
  it.each<[ReportTarget, string, boolean, string | null]>([
    [{ type: "deck", id: "deck-1" }, "ana", true, null],
    [{ type: "deck", id: "deck-private" }, "ana", false, null],
    [{ type: "comment", id: "comment-1" }, "ben", true, "ana"],
    [{ type: "comment", id: "comment-2" }, "ben", false, "ana"],
    // Hidden by a moderator: nobody can report it a second time.
    [{ type: "comment", id: "comment-3" }, "ben", false, null],
    [{ type: "review", id: "review-1" }, "ben", true, "ana"],
    [{ type: "profile", id: "ben" }, "ben", true, null],
    [{ type: "profile", id: "nameless" }, "nameless", false, null],
    [{ type: "package", id: "package-1" }, "ben", true, null],
    [{ type: "package", id: "package-2" }, "ben", false, null],
  ])("%o", async (target, authorId, isPublic, alsoSeenBy) => {
    expect(await targets().find(target)).toEqual({
      target,
      facts: { authorId, isPublic, alsoSeenBy },
    });
  });

  it("names a shared deck by its id, not by the link's token", async () => {
    expect(await targets().find({ type: "shareLink", id: TOKEN })).toEqual({
      target: { type: "shareLink", id: "deck-1" },
      facts: { authorId: "ana", isPublic: true, alsoSeenBy: null },
    });
  });

  it("names a wishlist by an id that tells neither its token nor its owner", async () => {
    expect(
      await targets().find({ type: "wishlist", id: "gift-token" })
    ).toEqual({
      target: { type: "wishlist", id: "list-1" },
      facts: { authorId: "ana", isPublic: true, alsoSeenBy: null },
    });
  });

  it.each<[string, ReportTarget]>([
    ["a wishlist named by its id", { type: "wishlist", id: "list-1" }],
    ["a share link turned off", { type: "shareLink", id: "dead-token" }],
    ["a shared deck named by its id", { type: "shareLink", id: "deck-1" }],
    ["stars with no written review", { type: "review", id: "stars-1" }],
    ["an id of another kind", { type: "comment", id: "deck-1" }],
    ["an unknown deck", { type: "deck", id: "nowhere" }],
  ])("finds nothing for %s", async (_case, target) => {
    expect(await targets().find(target)).toBeNull();
  });
});

describe("describing an item to a moderator", () => {
  async function describeOne(target: ReportTarget) {
    const items = await targets().describe([target]);
    return items.get(`${target.type}:${target.id}`)?.item;
  }

  it.each<[ReportTarget, string | null]>([
    [{ type: "deck", id: "deck-1" }, "/deck/deck-1"],
    [{ type: "comment", id: "comment-1" }, "/deck/deck-1#comment-comment-1"],
    [{ type: "review", id: "review-1" }, "/deck/deck-1#review-review-1"],
    [{ type: "profile", id: "ben" }, "/u/ben"],
    [{ type: "shareLink", id: "deck-1" }, `/share/${TOKEN}`],
    [{ type: "wishlist", id: "list-1" }, "/wishlist/gift-token"],
    [{ type: "package", id: "package-1" }, null],
  ])("links %o to its page", async (target, path) => {
    expect(await describeOne(target)).toMatchObject({ path, isPublic: true });
  });

  it("shows what the item says and who wrote it", async () => {
    expect(await describeOne({ type: "comment", id: "comment-1" })).toEqual({
      name: "Atraxa",
      text: "Rude words",
      author: "ben",
      authorLabel: "ben",
      path: "/deck/deck-1#comment-comment-1",
      isPublic: true,
      isHidden: false,
    });
    expect(await describeOne({ type: "deck", id: "deck-1" })).toMatchObject({
      text: "My primer.",
      author: "ana",
      authorLabel: "Ana (@ana)",
    });
  });

  it("names an author who has no username", async () => {
    expect(
      await describeOne({ type: "profile", id: "nameless" })
    ).toMatchObject({ author: null, authorLabel: "No profile" });
  });

  it("cuts a long text short", async () => {
    const review = await describeOne({ type: "review", id: "review-1" });

    expect(review?.text?.startsWith("Bad\nxxx")).toBe(true);
    expect(review?.text).toHaveLength(601);
  });

  it("gives no address and no description of a deck that is private now", async () => {
    expect(await describeOne({ type: "deck", id: "deck-private" })).toEqual({
      name: "Secret brew",
      text: null,
      author: "ana",
      authorLabel: "Ana (@ana)",
      path: null,
      isPublic: false,
      isHidden: false,
    });
  });

  it("gives no address for a comment on a private deck, but keeps its words", async () => {
    expect(await describeOne({ type: "comment", id: "comment-2" })).toEqual({
      name: "Secret brew",
      text: "Hidden words",
      author: "ben",
      authorLabel: "ben",
      path: null,
      isPublic: false,
      isHidden: false,
    });
  });

  it("gives no address for a share link that was turned off", async () => {
    expect(
      await describeOne({ type: "shareLink", id: "deck-private" })
    ).toMatchObject({ path: null, isPublic: false });
  });

  it("gives no address for a wishlist whose link is off, but says whose it is", async () => {
    expect(await describeOne({ type: "wishlist", id: "list-2" })).toEqual({
      name: "",
      text: null,
      author: "ben",
      authorLabel: "ben",
      path: null,
      isPublic: false,
      isHidden: false,
    });
  });

  it("asks nothing of the wishlists for a queue that holds none, as before their table existed", async () => {
    const wishlists = tables.get("wishlistSettings") ?? [];
    tables.delete("wishlistSettings");
    try {
      expect(await describeOne({ type: "deck", id: "deck-1" })).toMatchObject({
        name: "Atraxa",
      });
    } finally {
      tables.set("wishlistSettings", wishlists);
    }
  });

  it("keeps the words of a hidden item, so a moderator can restore it", async () => {
    expect(await describeOne({ type: "comment", id: "comment-3" })).toEqual({
      name: "Atraxa",
      text: "Gone",
      author: "ben",
      authorLabel: "ben",
      path: "/deck/deck-1#comment-comment-3",
      isPublic: false,
      isHidden: true,
    });
  });

  it.each<[ReportTarget, string]>([
    [{ type: "deck", id: "deck-1" }, "ana"],
    [{ type: "comment", id: "comment-1" }, "ben"],
    [{ type: "review", id: "review-1" }, "ben"],
    [{ type: "profile", id: "ana" }, "ana"],
    [{ type: "package", id: "package-1" }, "ben"],
    [{ type: "wishlist", id: "list-1" }, "ana"],
  ])("says whose %o is", async (target, authorId) => {
    const items = await targets().describe([target]);
    expect([...items.values()].map((item) => item.authorId)).toEqual([
      authorId,
    ]);
  });

  it("leaves out an item that was deleted", async () => {
    expect(await describeOne({ type: "deck", id: "gone" })).toBeUndefined();
  });
});
