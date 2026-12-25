/*
 * POST /api/ai/build: builds a Commander deck from a colour identity, a
 * strategy, a bracket and an optional commander, then streams the checked list.
 */
import { NextResponse } from "next/server";
import { flattenError } from "zod";
import { sanitizeForPrompt } from "@/lib/ai/prompt-text";
import { buildSchema } from "@/lib/validation/ai";
import { requireAuth } from "@/lib/auth/helpers";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { mockDeck } from "./mock-deck";
import { GeneratedDeckRejectedError } from "@/lib/ai/generated-deck-rejected";
import {
  isAIDeckResponse,
  validateGeneratedDeckCoded,
} from "@/lib/ai/generated-deck-validation";
import { verifyGeneratedDeck } from "@/lib/ai/generated-deck-legality";
import { describeRejectionRule } from "@/lib/ai/rejection-rule";
import type { RejectionRule } from "@/lib/ai/rejection-rule-code";
import {
  identityForModelCall,
  type ModelCallIdentity,
} from "@/lib/ai/reproduction-statement";
import { streamDeck } from "./stream-deck";
import {
  createDeckPlan,
  describeBracket,
  formatDeckPlanForPrompt,
} from "@/lib/ai/deck-plan";
import type { AIProvider, ModelCall } from "@/lib/ai/model-reply";
import {
  callModelMetered,
  chooseModelTarget,
  replyParseFailed,
  type ModelTarget,
  type ReplyInterpretation,
} from "@/lib/ai/metered-model";
import {
  recordPlaceholderAnswer,
  type AiCallTicket,
} from "@/lib/ai/usage/meter";
import { reserveAiCallForRoute } from "@/lib/ai/usage/route-gate";
import { statusEvent } from "./status-event";
import type {
  AIDeckResponse,
  Bracket,
  BuildEvent,
  BuildRequest,
  BuildSource,
} from "./types";

export const runtime = "nodejs";
/**
 * The provider call alone can take the better part of a minute. Without this the
 * platform default (10s) killed the response mid-stream, and the wizard sat on a
 * half-filled progress bar with no error.
 */
export const maxDuration = 60;

const RATE_LIMIT = 5; // max AI builds
const RATE_WINDOW = 60_000; // per 60 seconds per user

/**
 * Output-token cap for one decklist reply.
 *
 * The prompt asks for a commander, a partner and a "cards" array whose
 * quantities sum to 99, with basic lands grouped: about 70–95 entries of
 * three fields (name, quantity, category), roughly 1,400–2,900 tokens of JSON
 * depending on layout. 4,096 covers the top of that range. A reply that still
 * reaches the cap is reported as truncated rather than parsed.
 */
const BUILD_MAX_OUTPUT_TOKENS = 4096;

const BUILD_CALLS: Readonly<Record<AIProvider, ModelCall>> = {
  anthropic: {
    provider: "anthropic",
    model: "claude-haiku-4-5",
    maxTokens: BUILD_MAX_OUTPUT_TOKENS,
  },
  openai: {
    provider: "openai",
    model: "gpt-4o-mini",
    maxTokens: BUILD_MAX_OUTPUT_TOKENS,
  },
};

/**
 * Where this request's decklist comes from: a metered model call holding a
 * reserved build, or the placeholder when no provider key is set.
 */
type DeckOrigin =
  | {
      readonly kind: "model";
      readonly target: ModelTarget;
      readonly ticket: AiCallTicket;
    }
  | { readonly kind: "placeholder" };

export type { BuildEvent, BuildRequest, BuildSource } from "./types";

// ---------------------------------------------------------------------------
// Prompt builder
// ---------------------------------------------------------------------------
const COLOR_NAMES: Record<string, string> = {
  W: "White",
  U: "Blue",
  B: "Black",
  R: "Red",
  G: "Green",
  C: "Colorless",
};

function buildPrompt(req: BuildRequest): string {
  const colorStr =
    req.colors.length > 0
      ? req.colors.map((c) => COLOR_NAMES[c] ?? c).join(", ")
      : "Colorless";
  const colorSymbols = req.colors.filter((c) => c !== "C").join(""); // e.g. "UB" for Dimir
  const budgetStr = req.budget ? `$${req.budget} max per card` : "No limit";
  const bracketDesc = describeBracket(req.bracket);
  const deckPlan = formatDeckPlanForPrompt(createDeckPlan(req));

  // JSON encoding escapes the quotes inside a name such as
  // `Henzie "Toolbox" Torre`, so they cannot close the quoted value.
  const commanderStr = req.commanderName
    ? `Use exactly ${JSON.stringify(req.commanderName)} as the commander`
    : `Choose the best commander whose color identity is EXACTLY {${colorSymbols || "C"}} — meaning the commander uses ONLY these colors and no others`;

  return `You are a Magic: The Gathering Commander deck builder expert.

Build a complete Commander deck with these STRICT constraints:

COLOR IDENTITY (CRITICAL — DO NOT VIOLATE):
- Required colors: ${colorStr} (${colorSymbols || "Colorless"})
- The commander's color identity MUST be exactly {${colorSymbols || "C"}} — no more, no fewer colors
- Example: if colors are Blue + Black, use a Dimir commander (color identity UB), NOT a 4-color commander
- Every non-land card in the deck must be castable within the ${colorStr} color identity

STRATEGY: ${req.strategy}
BUDGET: ${budgetStr}
POWER LEVEL: ${bracketDesc}
COMMANDER: ${commanderStr}

PLAYER-REVIEWED DECK PLAN (FOLLOW THIS STRUCTURE):
${deckPlan}

Return a complete Commander decklist as ONLY valid JSON (no markdown, no text outside JSON):
{
  "commander": "Exact Commander Name",
  "partner": null,
  "cards": [
    { "name": "Exact Card Name", "quantity": 1, "category": "ramp|draw|removal|boardWipe|land|creature|protection|winCondition|other" }
  ]
}

STRICT RULES:
- The quantities in "cards" must sum to EXACTLY 99 — this is mandatory
- Every card except basic lands is singleton: give them "quantity": 1
- Group basic lands into a single entry each with the right quantity, e.g. { "name": "Island", "quantity": 12 }
- If using a partner commander, set "partner" and make the quantities sum to EXACTLY 98
- Include approximately 36-38 lands
- Use basic lands matching your color identity only (Plains/Island/Swamp/Mountain/Forest)
- All cards must be legal in Commander format
- No cards outside the commander's color identity
- Respect budget (skip expensive staples if over budget)
- Return ONLY the JSON object, nothing else`;
}

// ---------------------------------------------------------------------------
// Model reply
// ---------------------------------------------------------------------------
/**
 * Reads a complete model reply as a decklist.
 *
 * @param text - the reply's text
 * @returns the deck, or why it cannot be used: not JSON, or structurally
 *   invalid
 */
function interpretDeckReply(text: string): ReplyInterpretation<AIDeckResponse> {
  // Strip markdown fences if the model wrapped output anyway
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, "")
    .trimEnd()
    .replace(/```$/, "")
    .trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (error) {
    return replyParseFailed(error);
  }
  const issues = validateGeneratedDeckCoded(parsed);
  if (issues.length > 0 || !isAIDeckResponse(parsed)) {
    return {
      ok: false,
      outcome: "rejectedByValidator",
      error: new GeneratedDeckRejectedError(issues),
    };
  }
  return { ok: true, value: parsed };
}

/**
 * Produces the decklist, from the model or from the placeholder.
 *
 * @param origin - the metered model call, or the placeholder
 * @param body - the sanitized build request
 * @param userId - the caller, recorded with a placeholder answer
 * @param emit - sends a progress event
 * @returns a structurally valid deck
 */
async function generateDeck(
  origin: DeckOrigin,
  body: BuildRequest,
  userId: string,
  emit: (event: BuildEvent) => void
): Promise<AIDeckResponse> {
  switch (origin.kind) {
    case "model":
      emit(statusEvent("consulting"));
      return callModelMetered({
        ticket: origin.ticket,
        target: origin.target,
        prompt: buildPrompt(body),
        interpret: interpretDeckReply,
      });
    case "placeholder": {
      // No provider key configured: fall back to a colour-correct
      // placeholder list, and flag it on "done" so the UI can say so.
      const deck = mockDeck(body);
      await recordPlaceholderAnswer(userId, "build");
      const issues = validateGeneratedDeckCoded(deck);
      if (issues.length > 0) {
        throw new GeneratedDeckRejectedError(issues);
      }
      return deck;
    }
    default: {
      const unreachable: never = origin;
      return unreachable;
    }
  }
}

/**
 * Streams the validator's refusal as the verdict, and logs it at warn: a
 * model's list the validator caught is the product working, not an incident
 * for Sentry. The log keeps the codes and the English sentences; only the
 * codes leave the server, for the wizard to word in the player's language.
 * A card name the model wrote is already cut where the rule was built
 * (`rejection-rule-card-name`), so the log and the stream carry the same one.
 * The refusal names the call that produced the list, as a built deck does
 * (I-02 3.1).
 *
 * @param rules - the rules the validator named; empty when it named none
 * @param reproduction - the call that produced the refused list
 * @param emit - sends one event on the build stream
 */
function emitRejection(
  rules: readonly RejectionRule[],
  reproduction: ModelCallIdentity,
  emit: (event: BuildEvent) => void
): void {
  logger.warn("AI deck build rejected", "POST /api/ai/build", {
    codes: rules.map((rule) => rule.code),
    reasons: rules.map((rule) => describeRejectionRule(rule)),
  });
  emit({ type: "rejected", rules, reproduction });
}

/** Narrows the validated bracket number to the Bracket union without a cast. */
function toBracket(value: number): Bracket {
  switch (value) {
    case 1:
    case 2:
    case 3:
    case 4:
    case 5:
      return value;
    default:
      return 2;
  }
}

// ---------------------------------------------------------------------------
// Route handler
// ---------------------------------------------------------------------------
export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const rl = checkRateLimit(
    `ai-build:${auth.session.user.id}`,
    RATE_LIMIT,
    RATE_WINDOW
  );
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Too many requests. Please wait ${Math.ceil(rl.retryAfterMs / 1000)}s before retrying.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(rl.retryAfterMs / 1000)) },
      }
    );
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = buildSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request body", details: flattenError(parsed.error) },
      { status: 400 }
    );
  }

  // Sanitize user-provided strings before injecting into prompts (prompt injection prevention)
  const body: BuildRequest = {
    budget: parsed.data.budget,
    colors: parsed.data.colors,
    strategy: sanitizeForPrompt(parsed.data.strategy, 50),
    commanderName: parsed.data.commanderName
      ? sanitizeForPrompt(parsed.data.commanderName, 200)
      : null,
    bracket: toBracket(parsed.data.bracket),
  };

  // A model call needs a build from this month's allowance before the stream
  // starts, so a refusal can still be an HTTP status.
  const userId = auth.session.user.id;
  const target = chooseModelTarget(BUILD_CALLS);
  let origin: DeckOrigin = { kind: "placeholder" };
  if (target) {
    const gate = await reserveAiCallForRoute(
      userId,
      "build",
      "POST /api/ai/build"
    );
    if (!gate.ok) return gate.response;
    origin = { kind: "model", target, ticket: gate.ticket };
  }

  const encoder = new TextEncoder();
  const reproduction = identityForModelCall(
    origin.kind === "model" ? origin.target.call : null
  );

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (event: BuildEvent) =>
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));

      try {
        emit(statusEvent("thinking"));
        const deck = await generateDeck(origin, body, userId, emit);
        const source: BuildSource = origin.kind === "model" ? "ai" : "demo";

        // Card data, not the model, decides what reaches the player: illegal
        // cards, and Game Changers beyond the requested bracket's limit, are
        // repaired and every change rides on the "done" event.
        const verdict = await verifyGeneratedDeck(deck, {
          bracket: body.bracket,
        });
        if (verdict.status === "rejected") {
          throw new GeneratedDeckRejectedError(verdict.reasons);
        }

        streamDeck(emit, verdict.deck, {
          source,
          corrections: verdict.corrections,
          reproduction,
        });
      } catch (error) {
        // A validator refusal is the verdict, not a broken build: the panel
        // shows its rules. Anything else stays a fixed line, so provider
        // errors never reach the UI. The Error is logged so a typed failure
        // such as a reply cut off at the token cap keeps its name.
        if (error instanceof GeneratedDeckRejectedError) {
          emitRejection(error.rules, reproduction, emit);
        } else {
          logger.error(
            error instanceof Error ? error : String(error),
            "POST /api/ai/build"
          );
          emit({ type: "error", message: "AI deck build failed" });
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
