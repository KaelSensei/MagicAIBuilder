/**
 * The signed-in player's printing rule (I-57 slice 4, requirements 1.1 and 1.6).
 *
 * Deck building. A thin adapter over `lib/printing`: it parses, calls the store
 * and maps the answer to HTTP. It only keeps the rule: cards added by name
 * follow it through `api/printings/resolve` (slice 5).
 *
 * @module api/user/printing-preference
 */
import { NextResponse } from "next/server";
import { readJsonBody } from "@/lib/api/json-body";
import { jsonError, logRouteFailure } from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import {
  preferenceOf,
  type PrintingPreferenceAnswer,
} from "@/lib/printing/printing-preference";
import { printingRuleSchema } from "@/lib/printing/printing-preference-schema";
import {
  readPrintingRule,
  savePrintingRule,
} from "@/lib/printing/printing-preference-store";
import {
  DEFAULT_PRINTING_RULE,
  type PrintingRule,
} from "@/lib/printing/printing-rule";

function answer(
  rule: PrintingRule,
  isSaved: boolean
): NextResponse<PrintingPreferenceAnswer> {
  return NextResponse.json({ isSaved, preference: preferenceOf(rule) });
}

/** GET /api/user/printing-preference — the rule saved, or the product's default. Writes nothing. */
export async function GET() {
  const result = await requireAuth();
  if (result.error) return result.error;

  try {
    const saved = await readPrintingRule(result.session.user.id);
    return answer(saved ?? DEFAULT_PRINTING_RULE, saved !== null);
  } catch (error) {
    logRouteFailure(error, "GET /api/user/printing-preference");
    return jsonError(500, "Failed to read the printing preference");
  }
}

/** PUT /api/user/printing-preference — saves a whole rule in place of the previous one. */
export async function PUT(request: Request) {
  const result = await requireAuth();
  if (result.error) return result.error;

  const jsonBody = await readJsonBody(request);
  if (!jsonBody.ok) return jsonBody.response;
  const parsed = printingRuleSchema.safeParse(jsonBody.value);
  if (!parsed.success) return jsonError(400, "Invalid printing preference");

  try {
    await savePrintingRule(result.session.user.id, parsed.data);
    return answer(parsed.data, true);
  } catch (error) {
    logRouteFailure(error, "PUT /api/user/printing-preference");
    return jsonError(500, "Failed to save the printing preference");
  }
}
