/**
 * Moderators' decisions: `/api/moderation/decisions` (I-38 slice 9).
 *
 * GET — the items hidden now, with the reasons of each.
 * POST — hide or restore one item. 201 once it is done and recorded, 200 when
 * the item already was as asked, 403 on the moderator's own content, 404 for an
 * item that is gone.
 *
 * HTTP only, behind `requireModerator`: 401 signed out, 403 for anyone else.
 * The rules are in `decide`
 * (`@/lib/community/moderation/decision-use-cases`).
 *
 * @module api/moderation/decisions
 */
import { z } from "zod";
import { readJsonBody } from "@/lib/api/json-body";
import { jsonError, logRouteFailure } from "@/lib/api/route-kit";
import { requireModerator } from "@/lib/auth/require-moderator";
import {
  DECISION_GROUNDS,
  MAX_FACTS_LENGTH,
  MODERATED_TYPES,
  type DecisionResponse,
  type HiddenItemsResponse,
} from "@/lib/community/moderation/decision-contract";
import { decisionPorts } from "@/lib/community/moderation/decision-server";
import {
  decide,
  readHiddenItems,
  type DecideResult,
} from "@/lib/community/moderation/decision-use-cases";
import { MAX_TARGET_ID_LENGTH } from "@/lib/community/reports/report-contract";

/** As many reports as one case of the queue can hold (`prisma-report-store.ts`). */
const MAX_REPORTS_READ = 500;

const TargetSchema = z.strictObject({
  type: z.enum(MODERATED_TYPES),
  id: z.string().min(1).max(MAX_TARGET_ID_LENGTH),
});
const FactsSchema = z.string().trim().min(1).max(MAX_FACTS_LENGTH);

const DecisionSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("hide"),
    target: TargetSchema,
    ground: z.enum(DECISION_GROUNDS),
    facts: FactsSchema,
    reportIds: z.array(z.string().min(1)).max(MAX_REPORTS_READ),
  }),
  z.strictObject({
    action: z.literal("restore"),
    target: TargetSchema,
    facts: FactsSchema,
  }),
]);

function decisionResponse(result: DecideResult): Response {
  switch (result.kind) {
    case "done": {
      const answer: DecisionResponse = { changed: result.changed };
      return Response.json(answer, { status: result.changed ? 201 : 200 });
    }
    case "not-found":
      return jsonError(404, "Item not found");
    case "own-content":
      return jsonError(403, "You cannot decide about your own content");
    default: {
      const unreachable: never = result;
      return unreachable;
    }
  }
}

/** The items hidden now, the latest first. */
export async function GET(): Promise<Response> {
  try {
    const authorization = await requireModerator();
    if (authorization.error) return authorization.error;

    const answer: HiddenItemsResponse = {
      items: await readHiddenItems(authorization.moderatorId, decisionPorts),
    };
    return Response.json(answer);
  } catch (error) {
    logRouteFailure(error, "GET /api/moderation/decisions");
    return jsonError(500, "Failed to load hidden items");
  }
}

/** Hides or restores one item. */
export async function POST(request: Request): Promise<Response> {
  try {
    const authorization = await requireModerator();
    if (authorization.error) return authorization.error;

    const body = await readJsonBody(request);
    if (!body.ok) return body.response;
    const parsed = DecisionSchema.safeParse(body.value);
    if (!parsed.success) return jsonError(400, "Invalid decision");

    return decisionResponse(
      await decide(parsed.data, authorization.moderatorId, decisionPorts)
    );
  } catch (error) {
    logRouteFailure(error, "POST /api/moderation/decisions");
    return jsonError(500, "Failed to record the decision");
  }
}
