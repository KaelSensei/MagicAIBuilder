/**
 * The acquisition plan of a signed-in player, read from their decks, builds, collection and saved
 * "proxy now" / "buy later" choices.
 *
 * Collection context, infrastructure: the plan's route and the filling of the wanted list both call
 * it, so the two never disagree. It reads; `acquisition-plan.ts` decides what each deck needs, its
 * builds included (I-55), and which copies a choice defers. Every query names the player.
 *
 * @module collection/prisma-acquisition-plan
 */
import "server-only";
import type { PrismaClient } from "@prisma/client";
import { readCountedBuilds } from "@/lib/deck/builds/prisma-counted-builds";
import { groupAcquisitionIntentsByDeck } from "./acquisition-intent";
import {
  buildAcquisitionPlan,
  toAcquisitionPlanDeck,
  type AcquisitionPlanItem,
} from "./acquisition-plan";
import { planBuildOf } from "./acquisition-plan-builds";

/** The Prisma client members these reads call. */
type PlanClient = Pick<
  PrismaClient,
  "deck" | "deckBuild" | "collectionCard" | "acquisitionIntent"
>;

/** What a player's decks still miss. */
export interface PlayerAcquisitionPlan {
  /** The decks counted. */
  readonly deckCount: number;
  /** Every deck of the player, counted or not. */
  readonly decks: readonly { readonly id: string; readonly name: string }[];
  readonly items: readonly AcquisitionPlanItem[];
}

/**
 * @param deckIds - the decks to count, or null for all of them
 * @returns the plan, or null when one of these decks is not the player's: another player's deck
 *   answers as one that never existed
 */
export async function readAcquisitionPlan(
  client: PlanClient,
  userId: string,
  deckIds: readonly string[] | null
): Promise<PlayerAcquisitionPlan | null> {
  const [decks, ownedCards, intentRows] = await Promise.all([
    client.deck.findMany({
      where: { userId },
      select: {
        id: true,
        name: true,
        cards: {
          select: {
            id: true,
            scryfallId: true,
            name: true,
            quantity: true,
            price: true,
            typeLine: true,
            zone: true,
            isCommander: true,
            isPartner: true,
            category: true,
          },
        },
      },
    }),
    client.collectionCard.findMany({
      where: { userId },
      select: { scryfallId: true, quantity: true },
    }),
    client.acquisitionIntent.findMany({
      where: { userId },
      select: { deckId: true, scryfallId: true, mode: true },
    }),
  ]);

  const asked = deckIds && new Set(deckIds);
  const counted = asked ? decks.filter(({ id }) => asked.has(id)) : decks;
  if (asked && counted.length < asked.size) return null;

  const builds = await readCountedBuilds(
    client,
    userId,
    counted.map(({ id }) => id)
  );
  const buildsByDeck = Map.groupBy(builds, (build) => build.deckId);
  const intentsByDeck = groupAcquisitionIntentsByDeck(intentRows);
  const owned: Record<string, number> = {};
  for (const { scryfallId, quantity } of ownedCards) {
    owned[scryfallId] = (owned[scryfallId] ?? 0) + quantity;
  }

  return {
    deckCount: counted.length,
    decks: decks.map(({ id, name }) => ({ id, name })),
    items: buildAcquisitionPlan(
      counted.map((deck) => ({
        ...toAcquisitionPlanDeck(deck),
        intents: intentsByDeck.get(deck.id) ?? {},
        builds: buildsByDeck
          .get(deck.id)
          ?.map((build) => planBuildOf(deck.cards, build)),
      })),
      owned
    ),
  };
}
