/**
 * What the deck build routes share: the signed-in player, the budgets, the bodies.
 *
 * Deck building, HTTP edge. Builds are private (I-55 9.1), so no answer is cached.
 *
 * @module api/decks/[id]/builds/build-http
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { readJsonBodyWithin } from "@/lib/api/json-body";
import {
  jsonError,
  logRouteFailure,
  rateLimitResponse,
} from "@/lib/api/route-kit";
import type { requireAuth } from "@/lib/auth/helpers";
import type { RefusedEdit } from "@/lib/deck/builds/build-edit";
import type { checkRateLimit } from "@/lib/rate-limit";

/** Spends one of the player's requests, and says whether they had one left. */
export type Budget = (userId: string) => ReturnType<typeof checkRateLimit>;

/** Who asks. */
export interface PlayerPorts {
  /** The signed-in account, or the answer that refuses a guest. */
  readonly requireAuth: typeof requireAuth;
}

/** Runs a handler for the signed-in player; the answer is never cached, whatever it is. */
export async function forPlayer(
  ports: PlayerPorts,
  route: string,
  handle: (userId: string) => Promise<NextResponse>
): Promise<NextResponse> {
  const answer = async () => {
    try {
      const auth = await ports.requireAuth();
      return auth.error ?? (await handle(auth.session.user.id));
    } catch (error) {
      logRouteFailure(error, route);
      return jsonError(500, "The build could not be read or saved");
    }
  };
  const response = await answer();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

/** The 429 when a budget is spent, else null. */
export async function overBudget(
  budget: Budget,
  userId: string
): Promise<NextResponse | null> {
  const spent = await budget(userId);
  return spent.allowed ? null : rateLimitResponse(spent, "Too many requests");
}

/** A body that passes its schema, or the answer that refuses it. */
export async function readBody<Body>(
  request: Request,
  schema: z.ZodType<Body>,
  maxBytes: number
): Promise<{ readonly body: Body } | { readonly refusal: NextResponse }> {
  const read = await readJsonBodyWithin(request, maxBytes);
  if (!read.ok) return { refusal: read.response };
  const parsed = schema.safeParse(read.value);
  if (parsed.success) return { body: parsed.data };
  const details = z.flattenError(parsed.error);
  return { refusal: jsonError(400, "Invalid request body", { details }) };
}

/** One answer for a build that does not exist and for another player's. */
export const buildNotFound = () => jsonError(404, "Build not found");

/** 409 while a change of the build waits for a review (I-55 4.4), 422 for what the rules refuse. */
export const editRefused = ({ reason, subject }: RefusedEdit) =>
  jsonError(reason === "held" ? 409 : 422, "The build cannot be edited so", {
    reason,
    subject,
  });
