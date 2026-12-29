// @vitest-environment node
/**
 * Hides each kind of item on a real PostgreSQL and reads every public surface
 * the inventory names (`public-surfaces.test.ts`): the item is gone from all of
 * them, its author still reads it, and a restore brings it back.
 *
 * Opt-in: it runs only when `CONTRACT_TEST_DATABASE_URL` names a throwaway
 * database with every migration applied, and it never reads `DATABASE_URL`. It
 * deletes the rows it created.
 */
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const databaseUrl = process.env.CONTRACT_TEST_DATABASE_URL;

const session = vi.hoisted((): { userId: string | null } => ({ userId: null }));

vi.mock(import("@/lib/db/prisma"), async () => {
  const { PrismaClient: Client } = await import("@prisma/client");
  return {
    prisma: new Client({
      datasourceUrl:
        process.env.CONTRACT_TEST_DATABASE_URL ??
        "postgresql://none:none@127.0.0.1:1/none",
    }),
  };
});
vi.mock(import("@/lib/auth/config"), async (importOriginal) => {
  const original = await importOriginal();
  return Object.assign({}, original, {
    auth: async () =>
      session.userId === null ? null : { user: { id: session.userId } },
  });
});

import { GET as listPackages } from "@/app/api/community/card-packages/route";
import { POST as duplicateDeck } from "@/app/api/decks/[id]/duplicate/route";
import { POST as forkDeck } from "@/app/api/decks/[id]/fork/route";
import sitemap from "@/app/sitemap";
import { deckComments } from "@/lib/community/comment-use-cases.server";
import { findCommanderDecks } from "@/lib/community/commander-decks-lookup";
import { readDeckRatings } from "@/lib/community/deck-rating-use-cases";
import { prismaDeckFactsReader } from "@/lib/community/prisma-deck-facts-reader";
import { prismaRatingStore } from "@/lib/community/prisma-rating-store";
import { prismaSavedDeckLibraryReader } from "@/lib/community/prisma-saved-deck-library";
import { prismaDeckVisibilityReader } from "@/lib/community/visible-deck";
import { findDeckForViewer } from "@/lib/deck/deck-for-viewer";
import { findPublicForkSource } from "@/lib/deck/public-fork-source";
import { findInspiredForks } from "@/lib/deck/public-fork-store";
import { findSharedDeck } from "@/lib/deck/shared-deck-lookup";
import { loadPublicDeckImage } from "@/lib/deck/social-image";
import { findDiscordEmbedDeck } from "@/lib/seo/discord-embed-deck";
import { prismaLinkAuthorLookup } from "@/lib/seo/link-author";
import { prismaUserIdLookup } from "@/lib/social/prisma-follow-store";
import { findPublicProfile } from "@/lib/social/public-profile-lookup";
import type { ModeratedTarget } from "./decision-contract";
import { prismaDecisionStore } from "./prisma-decision-store";
import {
  seedHideableItems,
  type HideableItems,
} from "./testing/hideable-items";

const COMMANDER_SLUG = "atraxa-praetors-voice";

describe.skipIf(!databaseUrl)("every public surface", () => {
  const client = new PrismaClient({ datasourceUrl: databaseUrl });
  let items: HideableItems;

  beforeAll(async () => {
    items = await seedHideableItems(client);
  });
  afterAll(async () => {
    await items.remove();
    await client.$disconnect();
  });

  /** Everything `viewerId` can read of the seeded items, by surface. */
  async function surfaces(viewerId: string | null) {
    const { deck, fork, author, reader } = items;
    session.userId = viewerId;
    return {
      deckPage: await findDeckForViewer(deck.id, viewerId),
      forkPage: await findDeckForViewer(fork.id, viewerId),
      shareLink: await findSharedDeck(deck.shareToken ?? ""),
      image: await loadPublicDeckImage(deck.id),
      forkImage: await loadPublicDeckImage(fork.id),
      discordEmbed: await findDiscordEmbedDeck(client, deck.id),
      oembedDeck: await prismaLinkAuthorLookup(client)({
        locale: "en",
        kind: "deck",
        id: deck.id,
      }),
      oembedProfile: await prismaLinkAuthorLookup(client)({
        locale: "en",
        kind: "profile",
        username: author.username ?? "",
      }),
      forkCredit: await findPublicForkSource(deck.id),
      forksOfFork: await findInspiredForks(deck.id),
      commanderPage: await findCommanderDecks(COMMANDER_SLUG, viewerId),
      profile: await findPublicProfile(author.username ?? "", viewerId),
      follow: await prismaUserIdLookup(client).findUserIdByUsername(
        author.username ?? ""
      ),
      savedDecks: await prismaSavedDeckLibraryReader(client).readLibrary(
        reader.id
      ),
      saveFacts: await prismaDeckFactsReader(client).readDeckFacts(deck.id),
      comments: await deckComments.listComments({ deckId: deck.id, viewerId }),
      ratings: await readDeckRatings(
        { deckId: deck.id, viewerId },
        {
          decks: prismaDeckVisibilityReader,
          ratings: prismaRatingStore(client),
        }
      ),
      packages: await (
        await listPackages(new Request("http://localhost/api"))
      ).json(),
      sitemap: await sitemap(),
    };
  }

  function decide(action: "hide" | "restore", target: ModeratedTarget) {
    const draft = {
      target,
      authorId: items.author.id,
      moderatorId: items.reader.id,
      facts: "Because.",
    };
    return prismaDecisionStore(client).apply(
      action === "hide"
        ? { ...draft, action, ground: "rules", reportIds: [] }
        : { ...draft, action }
    );
  }

  /** The surfaces whose answer holds `text`. */
  async function surfacesHolding(text: string, viewerId: string | null) {
    return Object.entries(await surfaces(viewerId))
      .filter(([, answer]) => JSON.stringify(answer)?.includes(text))
      .map(([surface]) => surface);
  }

  it("shows a deck everywhere, then nowhere, then everywhere again", async () => {
    const { deck, author, reader } = items;
    const target = { type: "deck", id: deck.id } as const;
    const before = await surfacesHolding(deck.name, null);
    expect(before).toEqual([
      "deckPage",
      "forkPage",
      "shareLink",
      "image",
      "forkImage",
      "discordEmbed",
      "forkCredit",
      "commanderPage",
      "profile",
      "savedDecks",
    ]);
    expect(await surfacesHolding(`/deck/${deck.id}`, null)).toEqual([
      "sitemap",
    ]);

    await decide("hide", target);

    expect(await surfacesHolding(deck.name, null)).toEqual([]);
    expect(await surfacesHolding(deck.name, reader.id)).toEqual([]);
    expect(await surfacesHolding(`/deck/${deck.id}`, null)).toEqual([]);
    const hidden = await surfaces(null);
    expect(hidden.comments).toEqual({ status: "deck-not-found" });
    expect(hidden.ratings).toEqual({ kind: "not-found" });
    expect(hidden.oembedDeck).toBeNull();
    expect(hidden.saveFacts).toMatchObject({
      isPublic: false,
      shareEnabled: false,
    });
    // Its author still reads it by its address, and is told of its state.
    expect((await surfaces(author.id)).deckPage).toMatchObject({
      name: deck.name,
      isOwner: true,
      moderationState: "hidden",
    });

    await decide("restore", target);
    expect(await surfacesHolding(deck.name, null)).toEqual(before);
  });

  it("lets nobody copy a hidden deck, its author included", async () => {
    const { deck, author, reader } = items;
    const context = { params: Promise.resolve({ id: deck.id }) };
    const request = () => new Request("http://localhost", { method: "POST" });
    const decks = await client.deck.count();
    await decide("hide", { type: "deck", id: deck.id });

    session.userId = reader.id;
    expect((await forkDeck(request(), context)).status).toBe(404);
    session.userId = author.id;
    expect((await duplicateDeck(request(), context)).status).toBe(403);

    expect(await client.deck.count()).toBe(decks);
    await decide("restore", { type: "deck", id: deck.id });
  });

  it("hides a comment and a review from everyone but their author", async () => {
    const { comment, review, author, writer } = items;
    await decide("hide", { type: "comment", id: comment.id });
    await decide("hide", { type: "review", id: review.id });

    for (const viewerId of [null, author.id]) {
      expect(await surfacesHolding(comment.body, viewerId)).toEqual([]);
      expect(await surfacesHolding(review.title ?? "", viewerId)).toEqual([]);
    }
    const own = await surfaces(writer.id);
    expect(own.comments).toMatchObject({ comments: [{ isHidden: true }] });
    expect(own.ratings).toMatchObject({
      summary: { count: 1, reviews: [{ isHidden: true }] },
    });

    await decide("restore", { type: "comment", id: comment.id });
    await decide("restore", { type: "review", id: review.id });
    expect(await surfacesHolding(comment.body, null)).toEqual(["comments"]);
    expect(await surfacesHolding(review.title ?? "", null)).toEqual([
      "ratings",
    ]);
  });

  it("hides a package from the library, and marks it in its author's list", async () => {
    const { cardPackage, author } = items;
    const target = { type: "package", id: cardPackage.id } as const;
    expect(await surfacesHolding(cardPackage.name, null)).toEqual(["packages"]);

    await decide("hide", target);

    expect(await surfacesHolding(cardPackage.name, author.id)).toEqual([]);
    session.userId = author.id;
    const mine = await listPackages(
      new Request("http://localhost/api?scope=mine")
    );
    expect(await mine.json()).toEqual([
      expect.objectContaining({ name: cardPackage.name, isHidden: true }),
    ]);
    await decide("restore", target);
  });

  it("hides a profile, and its name, username and picture wherever they are printed", async () => {
    const { author } = items;
    const target = { type: "profile", id: author.id } as const;
    const words = [author.name, author.username, author.image];
    for (const word of words) {
      expect(await surfacesHolding(word ?? "", null)).not.toEqual([]);
    }

    await decide("hide", target);

    for (const word of words) {
      expect(await surfacesHolding(word ?? "", null)).toEqual([]);
    }
    expect((await surfaces(author.id)).profile).toMatchObject({
      username: author.username,
      isHidden: true,
    });
    await decide("restore", target);
  });

  it("does not make an item look edited", async () => {
    const { deck } = items;
    await decide("hide", { type: "deck", id: deck.id });
    await decide("restore", { type: "deck", id: deck.id });

    const after = await client.deck.findUniqueOrThrow({
      where: { id: deck.id },
    });
    expect(after.updatedAt).toEqual(deck.updatedAt);
  });
});
