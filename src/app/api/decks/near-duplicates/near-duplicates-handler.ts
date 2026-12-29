/**
 * The handler of the search for near duplicates, on the ports the route gives it, so that its tests
 * run the real use case on decks in memory.
 *
 * Deck building, HTTP edge. The player's own decks only.
 *
 * @module api/decks/near-duplicates/near-duplicates-handler
 */
import { NextResponse } from "next/server";
import {
  forPlayer,
  overBudget,
  type Budget,
  type PlayerPorts,
} from "@/app/api/decks/[id]/builds/build-http";
import {
  findNearDuplicates,
  type ComparedDecks,
} from "@/lib/deck/builds/find-near-duplicates";

/** What the handler needs of the app. */
export interface NearDuplicatesPorts extends PlayerPorts {
  readonly decks: ComparedDecks;
  /** Spent by every search. */
  readonly budget: Budget;
}

/** GET /api/decks/near-duplicates — a `NearDuplicates`, never cached; 429 past the budget. */
export const findNearDuplicatesRoute = (ports: NearDuplicatesPorts) => () =>
  forPlayer(ports, "GET /api/decks/near-duplicates", async (userId) => {
    const tooMany = await overBudget(ports.budget, userId);
    if (tooMany) return tooMany;
    return NextResponse.json(await findNearDuplicates(userId, ports.decks));
  });
