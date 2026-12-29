/**
 * One item of each kind on a throwaway PostgreSQL, for the tests that hide them.
 *
 * Community context, moderation (test support).
 *
 * @module community/moderation/testing/hideable-items
 */
import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@prisma/client";

const COMMANDER = "Atraxa, Praetors' Voice";

/** The seeded rows, and what deletes them. */
export type HideableItems = Awaited<ReturnType<typeof seedHideableItems>>;

/**
 * Seeds an author with a public, shared deck and a public package, a second
 * player's comment, review and copy of the deck, and a reader who saved it.
 */
export async function seedHideableItems(client: PrismaClient) {
  const key = randomUUID().slice(0, 8);
  const player = (name: string) =>
    client.user.create({
      data: {
        email: `${name}-${key}@hideable-items.test`,
        username: `${name}-${key}`,
        name: `${name} ${key}`,
        image: `https://example.test/${name}.png`,
      },
    });
  const [author, writer, reader] = await Promise.all([
    player("author"),
    player("writer"),
    player("reader"),
  ]);
  const deck = await client.deck.create({
    data: {
      name: `Deck ${key}`,
      userId: author.id,
      isPublic: true,
      shareEnabled: true,
      shareToken: `token-${key}`,
      commanderName: COMMANDER,
      cards: {
        create: { scryfallId: "card-1", name: COMMANDER, isCommander: true },
      },
    },
  });
  const fork = await client.deck.create({
    data: {
      name: `Fork ${key}`,
      userId: writer.id,
      isPublic: true,
      commanderName: COMMANDER,
      forkedFromDeckId: deck.id,
      forkedFromDeckName: deck.name,
      forkedFromUserName: author.name,
    },
  });
  const written = { deckId: deck.id, userId: writer.id };
  const comment = await client.deckComment.create({
    data: { ...written, body: `Comment ${key}` },
  });
  const review = await client.deckRating.create({
    data: { ...written, rating: 2, title: `Review ${key}`, body: "Words" },
  });
  const cardPackage = await client.cardPackage.create({
    data: { authorId: author.id, name: `Package ${key}`, isPublic: true },
  });
  await client.savedPublicDeck.create({
    data: { userId: reader.id, deckId: deck.id },
  });

  return {
    author,
    writer,
    reader,
    deck,
    fork,
    comment,
    review,
    cardPackage,
    remove: async () => {
      const ids = [author.id, writer.id, reader.id];
      await client.user.deleteMany({ where: { id: { in: ids } } });
      await client.decision.deleteMany({
        where: {
          targetId: {
            in: [deck.id, comment.id, review.id, cardPackage.id, ...ids],
          },
        },
      });
    },
  };
}
