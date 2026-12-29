/**
 * What every route of the wanted list shares: the signed-in player, the budgets and the refusals.
 *
 * Collection context, HTTP edge. A refusal carries a `reason` the page has words for; `error` is
 * English and never shown.
 *
 * @module api/wishlist/wanted-route-kit
 */
import { NextResponse } from "next/server";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
} from "@/lib/api/route-kit";
import type { requireAuth } from "@/lib/auth/helpers";
import type { ChangeOutcome } from "@/lib/collection/wanted/wanted-list";
import { isMissingColumn, isMissingTable } from "@/lib/db/prisma-errors";
import { logger } from "@/lib/logger";
import type { RateLimitDecision } from "@/lib/rate-limit";

/** Counts one request of an account against a budget. */
export type Spend = (userId: string) => Promise<RateLimitDecision>;

/** The signed-in account, or the answer that refuses a guest. */
export interface SessionPort {
  readonly requireAuth: typeof requireAuth;
}

/** Why the list is not changed. */
export type Refusal = Extract<
  ChangeOutcome,
  { readonly kind: "refused" }
>["why"];

const REFUSED: Readonly<Record<Refusal, readonly [number, string]>> = {
  gone: [404, "No such printing on paper"],
  notFound: [404, "No such item"],
  unknown: [424, "Scryfall gave no answer"],
  sameWish: [409, "Another item says the same"],
  otherCard: [409, "The printing is another card's"],
  busy: [409, "The item keeps changing"],
};

/** The answer of a refusal, with the `reason` the page has words for. */
export function refuse(reason: Refusal): NextResponse {
  const [status, message] = REFUSED[reason];
  return jsonError(status, message, { reason });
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

/** Runs a handler for the signed-in player, and answers for a list that fails or does not exist yet. */
export async function asPlayer(
  { requireAuth }: SessionPort,
  label: string,
  handle: (userId: string) => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;
    return await handle(auth.session.user.id);
  } catch (error) {
    if (isMissingTable(error) || isMissingColumn(error)) {
      logger.warn("The wanted list waits for its migration", label);
      return jsonError(503, "The wanted list is not open yet", {
        reason: "notReady",
      });
    }
    logRouteFailure(error, label);
    return jsonError(500, "The wanted list failed");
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
