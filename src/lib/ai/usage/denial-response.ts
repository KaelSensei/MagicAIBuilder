/**
 * Reads an AI denial back from the response that carries it, in the browser.
 *
 * AI usage, client side. Zod parses the body here, at the boundary (ADR 0003).
 * The builder reaches this module through `refusal`, which loads it only once an
 * AI call has failed (I-71 slice 7).
 *
 * @module ai/usage/denial-response
 */
import { z } from "zod";
import type { AiCallDenial } from "./denial";
import { AI_ROUTES } from "./policy";

const RESETS_AT = z.iso.datetime().transform((value) => new Date(value));

const DENIAL_BODY = z.discriminatedUnion("code", [
  z.object({
    code: z.literal("allowance_exhausted"),
    route: z.enum(AI_ROUTES),
    limit: z.number().int().nonnegative(),
    resetsAt: RESETS_AT,
  }),
  z.object({
    code: z.literal("ai_spend_ceiling_reached"),
    resetsAt: RESETS_AT,
  }),
]);

/**
 * Reads a denial from a response body.
 *
 * @param body - the parsed JSON of a non-OK AI response
 * @returns the denial, or `undefined` when the body is any other error
 */
function readAiCallDenial(body: unknown): AiCallDenial | undefined {
  return DENIAL_BODY.safeParse(body).data;
}

/**
 * Reads a denial from a non-OK AI response, for the client hooks.
 *
 * @param response - the response to `/api/ai/build` or `/api/ai/suggest`
 * @returns the denial, or `undefined` when the body is not one (or not JSON)
 */
export async function readAiCallDenialResponse(
  response: Response
): Promise<AiCallDenial | undefined> {
  try {
    return readAiCallDenial(await response.json());
  } catch {
    return undefined;
  }
}
