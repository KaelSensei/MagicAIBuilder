/**
 * What a printing rule gives to three cards, before it is saved (I-57
 * requirement 7.2).
 *
 * Deck building. Signed-in players only, and counted per account: an uncached
 * rule costs Scryfall searches. A card Scryfall did not answer for is
 * `unavailable` in a 200, so one failure never empties the page. POST because
 * the body is the one `PUT /api/user/printing-preference` takes; it saves
 * nothing.
 *
 * @module api/printings/preview
 */
import { NextResponse } from "next/server";
import { readJsonBody } from "@/lib/api/json-body";
import { jsonError, rateLimitResponse } from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import { previewPrintings } from "@/lib/printing/preview-printings";
import { printingRuleSchema } from "@/lib/printing/printing-preference-schema";
import type { PrintingPreviewAnswer } from "@/lib/printing/printing-preview";
import { checkRateLimit } from "@/lib/rate-limit";

/** POST /api/printings/preview — the three cards under the rule of the body. */
export async function POST(request: Request) {
  const result = await requireAuth();
  if (result.error) return result.error;

  const budget = await checkRateLimit(
    "printing-preview",
    result.session.user.id
  );
  if (!budget.allowed) {
    return rateLimitResponse(budget, "Too many printing previews");
  }

  const jsonBody = await readJsonBody(request);
  if (!jsonBody.ok) return jsonBody.response;
  const parsed = printingRuleSchema.safeParse(jsonBody.value);
  if (!parsed.success) return jsonError(400, "Invalid printing preference");

  const answer: PrintingPreviewAnswer = {
    cards: await previewPrintings(parsed.data),
  };
  return NextResponse.json(answer);
}
