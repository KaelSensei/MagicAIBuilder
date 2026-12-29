/**
 * What every route of the deck projects shares: the signed-in player, the budgets and the refusals.
 *
 * Deck building context, HTTP edge. A refusal carries a `reason` the page has words for; `error` is
 * English and never shown.
 *
 * @module api/projects/project-route-kit
 */
import { NextResponse } from "next/server";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
} from "@/lib/api/route-kit";
import type { requireAuth } from "@/lib/auth/helpers";
import { isMissingTable } from "@/lib/db/prisma-errors";
import type { DeckProjects } from "@/lib/deck/projects/deck-projects";
import type { SlotRefusal } from "@/lib/deck/projects/slot-changes";
import { logger } from "@/lib/logger";
import type { RateLimitDecision } from "@/lib/rate-limit";

/** Counts one request of an account against a budget. */
type Spend = (userId: string) => Promise<RateLimitDecision>;

/** What the handlers need of the app. */
export interface ProjectRoutePorts {
  readonly requireAuth: typeof requireAuth;
  readonly projects: DeckProjects;
  /** The budget of the reads, each of which computes projects from the player's decks. */
  readonly spendRead: Spend;
  /** The budget of the writes that ask nobody. */
  readonly spendEdit: Spend;
  /** The budget of a plan, which asks Scryfall for its commander. */
  readonly spendPlan: Spend;
}

/** Why nothing changed. */
type Refusal = SlotRefusal | { readonly why: "full" };

const REFUSED: Readonly<Record<Refusal["why"], readonly [number, string]>> = {
  notFound: [404, "No such project or slot"],
  full: [409, "The player has the most projects the site keeps"],
  deckGone: [404, "No such deck"],
  deckDoesNotFit: [409, "The deck has another identity than the slot"],
  cardGone: [404, "No such card"],
  cardUnknown: [424, "Scryfall gave no answer"],
  notACommander: [409, "The card cannot be a commander"],
  commanderDoesNotFit: [409, "The commander has another identity"],
};

/** The answer of a refusal, with the `reason` the page has words for. */
export function refuse({ why, ...details }: Refusal): NextResponse {
  const [status, message] = REFUSED[why];
  return jsonError(status, message, { reason: why, ...details });
}

/** An answer no cache keeps. */
export const answer = (body: object, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

/** A write that has nothing to tell. */
export const done = () => new NextResponse(null, { status: 204 });

/** A request of another shape than the route takes. */
export const invalid = () => jsonError(400, "Invalid request");

/** Runs a handler for the signed-in player, and answers for a store that fails or does not exist yet. */
export async function asPlayer(
  { requireAuth }: Pick<ProjectRoutePorts, "requireAuth">,
  label: string,
  handle: (userId: string) => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    return await handle(auth.session.user.id);
  } catch (error) {
    if (isMissingTable(error)) {
      logger.warn("The deck projects wait for their migration", label);
      return jsonError(503, "Deck projects are not open yet", {
        reason: "notReady",
      });
    }
    logRouteFailure(error, label);
    return jsonError(500, "The deck projects failed");
  }
}

/** @returns the 429 of a spent budget, or null */
export async function overBudget(
  spend: Spend,
  userId: string
): Promise<NextResponse | null> {
  const budget = await spend(userId);
  return budget.allowed ? null : rateLimitResponse(budget, "Too many requests");
}
