import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { readOptionalJsonBody } from "@/lib/api/json-body";
import {
  PUBLIC_DECK,
  publicNameOf,
} from "@/lib/community/moderation/public-content";
import { prisma } from "@/lib/db/prisma";
import { isForeignKeyViolation } from "@/lib/db/prisma-errors";
import { forkSourceOnBuild } from "@/lib/deck/builds/fork-of-build";
import { findShownBuild } from "@/lib/deck/builds/prisma-shown-builds";
import { withCurrentCommanderStatus } from "@/modules/format-rules";
import { requireAuth } from "@/lib/auth/helpers";
import {
  buildForkData,
  forkInPrintings,
  type ForkSourceDeck,
} from "@/lib/deck/fork";
import { namesToReview } from "@/lib/deck/printing-review";
import { FORK_SOURCE_SELECT } from "@/lib/deck/public-deck-select";
import { logger } from "@/lib/logger";
import { jsonError, type RouteParams } from "@/lib/api/route-kit";
import { copyUnderRule, ruleForCopy } from "@/lib/api/rule-for-copy";
import { forkDeckSchema } from "@/lib/validation/copied-printings";

/** Under the player's rule: up to three rounds of eight searches, 500 ms apart. */
export const maxDuration = 60;

type SourceDeck = Prisma.DeckGetPayload<{ select: typeof FORK_SOURCE_SELECT }>;

/** One answer for a build hidden, deleted or never there: it must not tell them apart (I-55 9.4). */
const buildNotShown = () =>
  jsonError(409, "This build is not shown", { reason: "build-not-shown" });

/** The source deck as a fork reads it, credited to the name its owner shows. */
function forkSourceOf(source: SourceDeck): ForkSourceDeck {
  const author = source.user && publicNameOf(source.user);
  return {
    id: source.id,
    name: source.name,
    description: source.description,
    format: source.format,
    targetBracket: source.targetBracket,
    commanderId: source.commanderId,
    commanderName: source.commanderName,
    partnerId: source.partnerId,
    companionId: source.companionId,
    pairingType: source.pairingType,
    userId: source.user?.id ?? null,
    userName: author?.name ?? author?.username ?? null,
    cards: source.cards.map((card) => ({
      ...card,
      zone:
        card.zone === "sideboard" || card.zone === "maybeboard"
          ? card.zone
          : "main",
    })),
  };
}

/** What to copy: the main build, or the build named and its id for the credit; else the refusal. */
type SourceRead =
  | { readonly deck: ForkSourceDeck; readonly buildId: string | null }
  | { readonly refusal: NextResponse };

async function readSource(
  id: string,
  slug: string | undefined
): Promise<SourceRead> {
  const source = await prisma.deck.findUnique({
    where: { id, ...PUBLIC_DECK },
    select: FORK_SOURCE_SELECT,
  });
  if (!source) return { refusal: jsonError(404, "Public deck not found") };
  const main = forkSourceOf(source);
  if (slug === undefined) return { deck: main, buildId: null };
  const build = await findShownBuild(
    prisma,
    { kind: "visitor", deckId: id },
    slug
  );
  return build
    ? { deck: forkSourceOnBuild(main, build), buildId: build.id }
    : { refusal: buildNotShown() };
}

function failureOf(
  error: unknown,
  id: string,
  slug: string | undefined
): NextResponse {
  // The build was deleted while the copy was made: its credit has nothing to name.
  if (slug && isForeignKeyViolation(error)) return buildNotShown();
  logger.error(
    error instanceof Error ? error.message : "unknown",
    "POST /api/decks/:id/fork",
    { id }
  );
  return jsonError(500, "Failed to fork deck");
}

/**
 * POST /api/decks/[id]/fork — create a private attributed copy of a public deck.
 *
 * The source is read through {@link FORK_SOURCE_SELECT}, so the owner's
 * private columns are never loaded, copied or returned.
 *
 * The copy keeps the source's printings, or takes those of the player's saved rule with
 * `{ printings: "rule" }` (I-57 requirement 3.3): the answer then says how they were chosen, in
 * `printings`. A printing Scryfall did not give is a 424, and nothing is written.
 *
 * `{ build: "<slug>" }` copies one of the builds the owner shows: its resolved list becomes the
 * copy's main build (I-55 9.5). A build that is not shown, whatever the reason, is a 409, and
 * nothing is written.
 */
export async function POST(request: Request, { params }: RouteParams<"id">) {
  const { id } = await params;
  if (!id || id.length > 50) {
    return NextResponse.json({ error: "Invalid deck id" }, { status: 400 });
  }

  const authentication = await requireAuth();
  if (authentication.error) return authentication.error;
  const userId = authentication.session.user.id;

  const body = await readOptionalJsonBody(request);
  if (!body.ok) return body.response;
  const options = forkDeckSchema.safeParse(body.value ?? {});
  if (!options.success) return jsonError(400, "Invalid request body");

  const { build: slug, printings } = options.data;

  try {
    const source = await readSource(id, slug);
    if ("refusal" in source) return source.refusal;
    const { deck, buildId } = source;
    const forkData = buildForkData(withCurrentCommanderStatus(deck), userId);

    const rule = await ruleForCopy(
      // The copy is a new deck: the source's own rule is its owner's affair, and stays unread.
      { userId, deckId: null },
      printings,
      namesToReview(forkData.cards)
    );
    if (!rule.ok) return rule.response;
    const copy = copyUnderRule(rule, forkData.cards);
    if (!copy.ok) return copy.response;
    const { ruled } = copy;
    const { cards, ...deckData } = ruled
      ? forkInPrintings(forkData, ruled)
      : forkData;

    const fork = await prisma.deck.create({
      data: {
        ...deckData,
        cards: { create: cards.map((card) => ({ ...card })) },
        ...(buildId && { forkedBuild: { create: { buildId } } }),
      },
      include: { cards: true },
    });

    return NextResponse.json(
      ruled ? { ...fork, printings: ruled.printings } : fork,
      { status: 201 }
    );
  } catch (error) {
    return failureOf(error, id, slug);
  }
}
