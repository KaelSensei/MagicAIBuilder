import { NextResponse } from "next/server";
import { forEachSequential } from "@/lib/async/sequential";
import { sanitizeForPrompt } from "@/lib/ai/prompt-text";
import {
  MAX_BRACKET_WARNING_LENGTH,
  MAX_THEME_NAME_LENGTH,
  suggestSchema,
  type SuggestBody,
} from "@/lib/validation/ai";
import { ARCHETYPE_PROMPT_HINTS, ARCHETYPES } from "@/lib/ai/archetypes";
import type { Archetype } from "@/lib/ai/archetypes";
import { logger } from "@/lib/logger";
import {
  identityForModelCall,
  type ModelCallIdentity,
} from "@/lib/ai/reproduction-statement";
import { requireAuth } from "@/lib/auth/helpers";
import { checkRateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/db/prisma";
import { playedBuildsOf, runsOfMain } from "@/lib/deck/prisma-played-builds";
import { formatPlaytestEvidenceForPrompt } from "@/lib/ai/playtest-context";
import {
  formatDeckBriefForPrompt,
  normalizeDeckBrief,
} from "@/lib/ai/deck-brief";
import { formatPrompt, type FormatPrompt } from "@/lib/ai/format-prompt";
import { getCardCollection } from "@/lib/scryfall/client";
import { logScryfallLookupFailure } from "@/lib/scryfall/log-lookup-failure";
import {
  attachSuggestionEvidence,
  suggestionLookupNames,
  type SuggestionEvidence,
} from "@/lib/ai/suggestion-evidence";
import {
  withSuggestionClaims,
  type CopilotClaim,
} from "@/lib/ai/suggestion-claims";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { isNonEmptyString } from "@/lib/guards";
import {
  formatDeckQuestionTask,
  readDeckQuestion,
  type DeckQuestion,
} from "@/lib/ai/deck-question";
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
import {
  countUnreadableSuggestions,
  readSuggestReply,
} from "@/lib/ai/suggest-reply-validation";

export const runtime = "nodejs";

/**
 * Output-token cap for one suggestion reply.
 *
 * The default task asks for an analysis, exactly 8 additions (2–4 sentences
 * of rationale and up to 3 alternatives each) and exactly 4 removals: 113
 * string values, 37 of them free text. A reply in that shape runs to roughly
 * 1,500–3,750 tokens depending on sentence length and layout, so the former
 * 2,048 cut long replies off mid-JSON. 4,096 covers the top of that range.
 * The cap is a ceiling, not a charge: only generated tokens are billed.
 */
const SUGGEST_MAX_OUTPUT_TOKENS = 4096;

const SUGGEST_CALLS: Readonly<Record<AIProvider, ModelCall>> = {
  anthropic: {
    provider: "anthropic",
    model: "claude-haiku-4-5",
    maxTokens: SUGGEST_MAX_OUTPUT_TOKENS,
  },
  openai: {
    provider: "openai",
    model: "gpt-4o-mini",
    maxTokens: SUGGEST_MAX_OUTPUT_TOKENS,
  },
};

/**
 * Where this request's suggestions come from: a metered model call holding a
 * reserved call, or the built-in suggestions when no provider key is set.
 */
type SuggestionOrigin =
  | {
      readonly kind: "model";
      readonly target: ModelTarget;
      readonly ticket: AiCallTicket;
    }
  | { readonly kind: "placeholder" };

/**
 * A suggestion request as the prompt quotes it: its deck question has been
 * read, and every client text is on one bounded line.
 */
type SuggestRequest = Omit<SuggestBody, "question"> & {
  question?: DeckQuestion;
};

/** The longest card name the prompt quotes; a longer one is cut. */
const PROMPT_CARD_NAME_LENGTH = 200;

/**
 * Puts every client text of a parsed request on one bounded line before the
 * prompt quotes it: card, commander, partner and Game Changer names are cut
 * at {@link PROMPT_CARD_NAME_LENGTH}; warnings and themes keep the length
 * `suggestSchema` already allowed.
 *
 * @param body - a body that passed `suggestSchema`
 * @param question - its deck question, read against the raw card names
 * @returns a new request; `body` is left as it was
 */
function promptSafeRequest(
  body: SuggestBody,
  question: DeckQuestion | undefined
): SuggestRequest {
  const cardName = (name: string): string =>
    sanitizeForPrompt(name, PROMPT_CARD_NAME_LENGTH);
  return {
    ...body,
    commanderName: body.commanderName && cardName(body.commanderName),
    partnerName: body.partnerName && cardName(body.partnerName),
    cardNames: body.cardNames.map(cardName),
    gameChangersList: body.gameChangersList?.map(cardName),
    bracketWarnings: body.bracketWarnings?.map((warning) =>
      sanitizeForPrompt(warning, MAX_BRACKET_WARNING_LENGTH)
    ),
    detectedThemes: body.detectedThemes?.map((theme) =>
      sanitizeForPrompt(theme, MAX_THEME_NAME_LENGTH)
    ),
    question:
      question?.type === "why-card"
        ? { type: "why-card", cardName: cardName(question.cardName) }
        : question,
  };
}

export interface CardSuggestion {
  name: string;
  reason: string;
  category: string;
  priority: "high" | "medium" | "low";
  evidence?: SuggestionEvidence;
  /** Checked facts and the model's sentences, typed. Absent on a reply that never reached card data. */
  claims?: readonly CopilotClaim[];
  alternatives?: CardAlternative[];
}

export interface CardAlternative {
  name: string;
  reason: string;
  dimension: "budget" | "power" | "playstyle";
  evidence?: SuggestionEvidence;
  /** Checked facts and the model's sentence for this alternative. */
  claims?: readonly CopilotClaim[];
}

export interface CardRemoval {
  name: string;
  reason: string;
}

export interface SuggestResponse {
  suggestions: CardSuggestion[];
  removals: CardRemoval[];
  analysis: string;
  provider: "anthropic" | "openai" | "mock";
  /** The entries of the reply's suggestions that could not be read; absent when none. */
  unreadable?: number;
}

export type StreamEvent =
  | {
      type: "analysis";
      content: string;
      provider: "anthropic" | "openai" | "mock";
    }
  | { type: "suggestion"; data: CardSuggestion }
  | { type: "removal"; data: CardRemoval }
  | {
      type: "done";
      /** The call behind the suggestions (I-02 slice 5). */
      reproduction: ModelCallIdentity;
      /**
       * How many suggested entries could not be read, so that the panel says so (I-02 slice 4).
       * Absent when every one was, and on a server that predates it.
       */
      unreadable?: number;
    }
  | { type: "error"; message: string };

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function resolveCommanderLabel(req: SuggestRequest): string {
  if (!req.commanderName) return "No commander set";
  if (req.partnerName) return `${req.commanderName} + ${req.partnerName}`;
  return req.commanderName;
}

function resolveBudgetConstraint(req: SuggestRequest): string {
  if (req.budgetPerCard != null) {
    return `$${req.budgetPerCard.toFixed(2)} max per card — NEVER suggest a card above this price. If the ideal card exceeds budget, suggest a budget alternative and say why.`;
  }
  return req.budget
    ? `$${req.budget} total deck budget`
    : "No per-card budget limit";
}

function resolveArchetype(req: SuggestRequest): Archetype | undefined {
  return req.archetype &&
    (ARCHETYPES as readonly string[]).includes(req.archetype)
    ? (req.archetype as Archetype)
    : undefined;
}

async function loadPlaytestEvidence(
  deckId: string,
  userId: string
): Promise<string> {
  try {
    const sessions = await prisma.playtestSession.findMany({
      where: {
        deckId,
        userId,
        OR: [{ notes: { not: null } }, { proposedChange: { not: null } }],
        // The suggestions are for the main build: a run of another build is about other cards.
        AND: runsOfMain(await playedBuildsOf(prisma, deckId)),
      },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        result: true,
        turns: true,
        mulliganCount: true,
        difficulty: true,
        notes: true,
        proposedChange: true,
      },
    });

    return formatPlaytestEvidenceForPrompt(
      sessions.map((session) => ({
        result:
          session.result === "win" || session.result === "draw"
            ? session.result
            : "loss",
        turns: session.turns,
        mulliganCount: session.mulliganCount,
        difficulty:
          session.difficulty === "budget" ||
          session.difficulty === "mid-range" ||
          session.difficulty === "cedh"
            ? session.difficulty
            : undefined,
        notes: session.notes ?? undefined,
        proposedChange: session.proposedChange ?? undefined,
      }))
    );
  } catch (error) {
    logger.error(
      "Playtest evidence unavailable",
      "POST /api/ai/suggest",
      error
    );
    return formatPlaytestEvidenceForPrompt([]);
  }
}

/** The items in one string, or `whenNone` for a list that is absent or empty. */
function joinedOr(
  items: readonly string[] | undefined,
  separator: string,
  whenNone: string
): string {
  return items && items.length > 0 ? items.join(separator) : whenNone;
}

/** One line per category that holds a card. */
function formatCategoryBreakdown(req: SuggestRequest): string {
  const lines = Object.entries(req.categories)
    .filter(([, count]) => count > 0)
    .map(([category, count]) => `  ${category}: ${count}`);
  return joinedOr(lines, "\n", "  (empty deck)");
}

/** The deck's bracket and its target; empty in a format without brackets. */
function formatBracketLines(req: SuggestRequest, format: FormatPrompt): string {
  if (!format.hasBrackets) return "";
  return `
- Current Bracket: ${req.bracket}/5
- Target Bracket: ${req.targetBracket}/5`;
}

/** The dimension scores and the Game Changers; empty in a format without brackets. */
function formatBracketSections(
  req: SuggestRequest,
  format: FormatPrompt
): string {
  if (!format.hasBrackets) return "";
  const scores = Object.entries(req.bracketDimensions ?? {}).map(
    ([dimension, score]) => `  ${dimension}: ${score}/4`
  );
  return `
BRACKET DIMENSION SCORES (1=weak, 5=strong):
${joinedOr(scores, "\n", "  (not available)")}

GAME CHANGERS IN DECK (${req.gameChangersCount}):
  ${joinedOr(req.gameChangersList, ", ", "None")}
`;
}

/** The task of a request without a question: 8 additions, 4 removals, and the reply's shape. */
function formatSuggestionTask(
  req: SuggestRequest,
  format: FormatPrompt
): string {
  const commander = resolveCommanderLabel(req);
  const bracketFit = format.hasBrackets
    ? `match bracket ${req.targetBracket}, `
    : "";
  const weakness = format.hasBrackets
    ? "have low synergy with the archetype, are redundant, or push the bracket too high"
    : "have low synergy with the archetype or are redundant";
  return `1. Suggest exactly 8 cards to ADD. They should synergize with ${commander}, align with the archetype above, fill the gaps, ${bracketFit}respect budget, and NOT already be in the deck. Include 2–4 sentences of rationale per card. For each card, include up to 3 distinct alternatives: a cheaper budget option, a different power-level option, and a different playstyle option. Never repeat a main suggestion or a card already in the deck.
2. Suggest exactly 4 cards to REMOVE. They must be actual cards from the deck above that ${weakness}. Include an explanation per removal.

Respond ONLY in this JSON format (no markdown):
{
  "analysis": "2-3 sentences on current state, strengths, and main gaps",
  "suggestions": [
    {
      "name": "Exact Card Name",
      "reason": "One sentence explaining synergy with ${commander}",
      "category": "ramp|draw|removal|boardWipe|creature|land|protection|winCondition|other",
      "priority": "high|medium|low",
      "alternatives": [
        {
          "name": "Exact Alternative Card Name",
          "reason": "Why this is a meaningful alternative",
          "dimension": "budget|power|playstyle"
        }
      ]
    }
  ],
  "removals": [
    {
      "name": "Exact Card Name From Deck",
      "reason": "One sentence explaining why it underperforms"
    }
  ]
}`;
}

/**
 * The prompt the model answers. Approved byte for byte by
 * `route.prompt.test.ts`.
 */
function buildPrompt(req: SuggestRequest, playtestEvidence: string): string {
  const commander = resolveCommanderLabel(req);
  const commandZone = [req.commanderName, req.partnerName].filter(
    isNonEmptyString
  );
  const format = formatPrompt(req.format);
  const formatLine = format.rulesLine ? `\n- Format: ${format.rulesLine}` : "";
  const archetype = resolveArchetype(req);
  const warnings = req.bracketWarnings?.map((warning) => `  - ${warning}`);
  const deckBrief = formatDeckBriefForPrompt(normalizeDeckBrief(req.brief));
  const task = req.question
    ? formatDeckQuestionTask(req.question, format.hasBrackets)
    : formatSuggestionTask(req, format);

  return `You are a Magic: The Gathering ${format.name} expert. Analyze this deck and suggest targeted improvements.

DECK INFO:${formatLine}
- Commander: ${commander}
- Color Identity: ${joinedOr(req.colorIdentity, "", "Colorless")}
- Total cards: ${req.cardNames.length + commandZone.length}
- Average CMC: ${req.avgCmc.toFixed(2)}${formatBracketLines(req, format)}
- Budget: ${resolveBudgetConstraint(req)}
- Archetype: ${archetype ?? "Auto-detect from deck composition"}
- Detected Themes: ${joinedOr(req.detectedThemes, ", ", "None detected")}

${deckBrief}

CATEGORY BREAKDOWN:
${formatCategoryBreakdown(req)}
${formatBracketSections(req, format)}
IDENTIFIED GAPS / WARNINGS:
${joinedOr(warnings, "\n", "  None")}

ALL CURRENT CARDS (${req.cardNames.length}):
${req.cardNames.join(", ") || "(none)"}

${playtestEvidence}

ARCHETYPE GUIDANCE (${archetype ?? "Goodstuff"}):
${ARCHETYPE_PROMPT_HINTS[archetype ?? "Goodstuff"]}

TASK:
${task}`;
}

/**
 * Reads a complete model reply as suggestions.
 *
 * @param provider - the provider that answered, shown in the panel
 * @returns an interpreter that fails with `parseFailed` on text that is not
 *   JSON, and with `rejectedByValidator` on JSON that is not a usable reply
 *   (`readSuggestReply`), so that either failure gives the call back
 */
function interpretSuggestReply(
  provider: AIProvider
): (text: string) => ReplyInterpretation<SuggestResponse> {
  return (text) => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      return replyParseFailed(error);
    }
    const reading = readSuggestReply(parsed);
    if (!reading.ok) {
      return {
        ok: false,
        outcome: "rejectedByValidator",
        error: new Error(`Suggestion reply rejected: ${reading.reason}`),
      };
    }
    const unreadable = countUnreadableSuggestions(parsed);
    return {
      ok: true,
      value: {
        ...reading.content,
        provider,
        ...(unreadable > 0 && { unreadable }),
      },
    };
  };
}

function mockSuggestions(req: SuggestRequest): SuggestResponse {
  if (req.question?.type === "why-card") {
    return {
      suggestions: [],
      removals: [],
      analysis: `Configure an AI provider to explain why ${req.question.cardName} belongs in this deck.`,
      provider: "mock",
    };
  }
  if (req.question?.type === "weakest-card") {
    const weakest = req.cardNames[0];
    return {
      suggestions: [],
      removals: weakest
        ? [
            {
              name: weakest,
              reason:
                "Configure an AI provider for a deck-specific weakness analysis.",
            },
          ]
        : [],
      analysis:
        "Configure an AI provider to identify the weakest card in this deck.",
      provider: "mock",
    };
  }
  const suggestions: CardSuggestion[] = (
    [
      {
        name: "Sol Ring",
        reason: "Staple ramp in any Commander deck",
        category: "ramp",
        priority: "high" as const,
      },
      {
        name: "Arcane Signet",
        reason: "Efficient mana rock for your color identity",
        category: "ramp",
        priority: "high" as const,
      },
      {
        name: "Command Tower",
        reason: "Dual land for all your colors",
        category: "land",
        priority: "high" as const,
      },
      {
        name: "Rhystic Study",
        reason: "Powerful card draw engine",
        category: "draw",
        priority: "medium" as const,
      },
      {
        name: "Swords to Plowshares",
        reason: "Efficient single-target removal",
        category: "removal",
        priority: "medium" as const,
      },
      {
        name: "Cyclonic Rift",
        reason: "One-sided board reset",
        category: "boardWipe",
        priority: "medium" as const,
      },
      {
        name: "Swiftfoot Boots",
        reason: "Protects your commander from removal",
        category: "protection",
        priority: "low" as const,
      },
      {
        name: "Cultivate",
        reason: "Ramp + land smoothing",
        category: "ramp",
        priority: "low" as const,
      },
    ] as CardSuggestion[]
  )
    .filter((s) => !req.cardNames.includes(s.name))
    .slice(0, 8);

  const removalCandidates = req.cardNames
    .filter((n) => !suggestions.some((s) => s.name === n))
    .slice(0, 4);
  const removals: CardRemoval[] = removalCandidates.map((name) => ({
    name,
    reason:
      "Configure ANTHROPIC_API_KEY or OPENAI_API_KEY for personalized removal suggestions.",
  }));

  return {
    suggestions,
    removals,
    analysis: `Configure ANTHROPIC_API_KEY or OPENAI_API_KEY in your environment to get personalized AI suggestions for ${req.commanderName ?? "your deck"}.`,
    provider: "mock",
  };
}

async function enrichSuggestionEvidence(
  result: SuggestResponse,
  req: SuggestRequest
): Promise<SuggestResponse> {
  if (result.suggestions.length === 0) return result;

  let cards: readonly ScryfallCard[] = [];
  let notFoundNames: readonly string[] = [];
  try {
    const collection = await getCardCollection(
      suggestionLookupNames(result.suggestions).map((name) => ({ name }))
    );
    cards = collection.data;
    notFoundNames = collection.not_found.flatMap(({ name }) => name ?? []);
  } catch (error) {
    logScryfallLookupFailure(error, "POST /api/ai/suggest", {
      blocked: "Suggestion evidence not looked up during a Scryfall 429 block",
      failed: "Suggestion evidence unavailable",
    });
  }

  // CR 903.5e: only the command zone's rulebreaker widens the colour fit.
  const deck = {
    deckColors: req.colorIdentity,
    averageCmc: req.avgCmc,
    format: req.format ?? "commander",
    commandZoneNames: [req.commanderName, req.partnerName].filter(
      isNonEmptyString
    ),
    notFoundNames,
    today: new Date(),
  };
  const evidenced = attachSuggestionEvidence(result.suggestions, cards, deck);
  return {
    ...result,
    suggestions: withSuggestionClaims(evidenced, cards, {
      ...deck,
      observedAt: new Date().toISOString(),
      deckCardNames: req.cardNames,
    }),
  };
}

async function streamResponse(
  controller: ReadableStreamDefaultController<Uint8Array>,
  result: SuggestResponse,
  reproduction: ModelCallIdentity
): Promise<void> {
  const encoder = new TextEncoder();
  const emit = (event: StreamEvent) =>
    controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));

  emit({
    type: "analysis",
    content: result.analysis,
    provider: result.provider,
  });
  await forEachSequential(result.suggestions, async (suggestion) => {
    await delay(80);
    emit({ type: "suggestion", data: suggestion });
  });
  await forEachSequential(result.removals, async (removal) => {
    await delay(80);
    emit({ type: "removal", data: removal });
  });
  const { unreadable } = result;
  emit({
    type: "done",
    reproduction,
    ...(unreadable !== undefined && { unreadable }),
  });
}

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const rl = await checkRateLimit("ai-suggest", auth.session.user.id);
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
  const parsed = suggestSchema.safeParse(raw);
  if (!parsed.success)
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const question = readDeckQuestion(
    parsed.data.question,
    parsed.data.cardNames
  );
  if (parsed.data.question !== undefined && question === undefined) {
    return NextResponse.json(
      { error: "Invalid deck question" },
      { status: 400 }
    );
  }
  const body = promptSafeRequest(parsed.data, question);

  // A model call needs a call from this month's allowance before anything
  // else is loaded, so a refusal is cheap and can still be an HTTP status.
  const userId = auth.session.user.id;
  const target = chooseModelTarget(SUGGEST_CALLS);
  let origin: SuggestionOrigin = { kind: "placeholder" };
  if (target) {
    const gate = await reserveAiCallForRoute(
      userId,
      "suggest",
      "POST /api/ai/suggest"
    );
    if (!gate.ok) return gate.response;
    origin = { kind: "model", target, ticket: gate.ticket };
  }

  const playtestEvidence = await loadPlaytestEvidence(body.deckId, userId);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        const prompt = buildPrompt(body, playtestEvidence);
        let result: SuggestResponse;
        if (origin.kind === "model") {
          result = await callModelMetered({
            ticket: origin.ticket,
            target: origin.target,
            prompt,
            interpret: interpretSuggestReply(origin.target.call.provider),
          });
        } else {
          result = mockSuggestions(body);
          await recordPlaceholderAnswer(userId, "suggest");
        }
        await streamResponse(
          controller,
          await enrichSuggestionEvidence(result, body),
          identityForModelCall(
            origin.kind === "model" ? origin.target.call : null
          )
        );
      } catch (error) {
        // Logged in full, sent generic — provider errors stay server-side.
        // The Error itself is logged so a typed failure such as a reply cut
        // off at the token cap keeps its name and fields in the log line.
        logger.error(
          error instanceof Error ? error : String(error),
          "POST /api/ai/suggest"
        );
        const event: StreamEvent = {
          type: "error",
          message: "AI suggestion failed",
        };
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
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
