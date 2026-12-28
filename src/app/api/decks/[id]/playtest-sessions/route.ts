/**
 * Recorded playtest sessions for a deck.
 *
 * GET  — the caller's own sessions plus the aggregate summary
 * POST — record one session
 *
 * Mounted under /api/decks rather than /api/community: a playtest record is
 * private practice data, not something other viewers of a public deck should
 * read. Both verbs therefore require a session and scope every query to the
 * caller, so two players practising the same public deck never see each other's
 * results.
 *
 * Every recorded run is filed under a deck snapshot, so the before/after
 * comparison can group runs by deck version. The server picks that snapshot
 * from the deck as saved when the run is recorded, rather than trusting a card
 * list from the client. The builder saves each edit as it is made and the
 * fullscreen playtest blocks the builder during a run, so the saved deck is the
 * deck that was played. The exceptions are an edit made in another tab during
 * the run, or one whose save had not finished or failed; those runs are filed
 * under the saved version. A run of a saved version names its snapshot instead.
 * Otherwise the choice is `snapshotOfSavedDeck`
 * (`lib/deck/snapshot-of-saved-deck.ts`), run inside the recording
 * transaction.
 *
 * A run of a build names it (`buildId`), and is filed the same way under a
 * snapshot of that build's list as stored now (I-55 7.6). GET answers the main
 * build's runs and only names the builds played; `?build=<id>` asks for one's.
 */

import { NextResponse } from "next/server";

import { prisma } from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/helpers";
import { logRouteFailure, type RouteParams } from "@/lib/api/route-kit";
import { readRecordedRuns } from "@/lib/playtest/recorded-runs";
import { parseSessionInput } from "@/lib/playtest/session-input";
import { readJsonBody } from "@/lib/api/json-body";
import { compareSessionGroups } from "@/lib/playtest/comparison";
import { prismaDeckVersionStore } from "@/lib/deck/prisma-snapshot-store";
import {
  snapshotOfBuild,
  snapshotOfSavedDeck,
} from "@/lib/deck/snapshot-of-saved-deck";
import { playedBuildList } from "@/lib/deck/builds/played-build-list";
import { prismaDeckBuildStore } from "@/lib/deck/builds/prisma-deck-build-store";

/**
 * Confirms the caller owns the deck.
 *
 * Ownership rather than visibility: you may read a public deck, but you may
 * only record playtests against your own.
 *
 * @param deckId Deck identifier from the route.
 * @param userId Signed-in user id.
 * @returns The deck when the caller owns it, otherwise null.
 */
async function findOwnedDeck(deckId: string, userId: string) {
  const deck = await prisma.deck.findUnique({
    where: { id: deckId },
    select: { id: true, userId: true, commanderId: true },
  });

  if (deck?.userId !== userId) return null;
  return deck;
}

// GET /api/decks/[id]/playtest-sessions
export async function GET(request: Request, { params }: RouteParams<"id">) {
  const { id } = await params;

  try {
    const authResult = await requireAuth();
    if (authResult.error) return authResult.error;
    const userId = authResult.session.user.id;
    const searchParams = new URL(request.url).searchParams;
    const beforeSnapshotId = searchParams.get("beforeSnapshotId")?.trim() ?? "";
    const buildId = searchParams.get("build")?.trim() || undefined;
    const afterSnapshotId = searchParams.get("afterSnapshotId")?.trim() ?? "";
    const hasBeforeSnapshot = beforeSnapshotId.length > 0;
    const hasAfterSnapshot = afterSnapshotId.length > 0;

    if (hasBeforeSnapshot !== hasAfterSnapshot) {
      return NextResponse.json(
        { error: "Both beforeSnapshotId and afterSnapshotId are required" },
        { status: 400 }
      );
    }
    if (hasBeforeSnapshot && beforeSnapshotId === afterSnapshotId) {
      return NextResponse.json(
        { error: "Choose two different snapshots" },
        { status: 400 }
      );
    }

    const deck = await findOwnedDeck(id, userId);
    if (!deck) {
      return NextResponse.json({ error: "Deck not found" }, { status: 404 });
    }

    const runs = await readRecordedRuns(prisma, {
      deckId: id,
      userId,
      buildId,
    });
    if (!hasBeforeSnapshot) return NextResponse.json(runs);

    const { sessions } = runs;
    const before = sessions.filter(
      (session) => session.snapshotId === beforeSnapshotId
    );
    const after = sessions.filter(
      (session) => session.snapshotId === afterSnapshotId
    );
    return NextResponse.json({
      ...runs,
      comparison: compareSessionGroups(before, after),
    });
  } catch (error) {
    logRouteFailure(error, "GET /api/decks/:id/playtest-sessions");
    return NextResponse.json(
      { error: "Failed to fetch playtest sessions" },
      { status: 500 }
    );
  }
}

// POST /api/decks/[id]/playtest-sessions
export async function POST(request: Request, { params }: RouteParams<"id">) {
  const { id } = await params;

  try {
    const authResult = await requireAuth();
    if (authResult.error) return authResult.error;
    const userId = authResult.session.user.id;

    const jsonBody = await readJsonBody(request);
    if (!jsonBody.ok) return jsonBody.response;
    const parsed = parseSessionInput(jsonBody.value);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const deck = await findOwnedDeck(id, userId);
    if (!deck) {
      return NextResponse.json({ error: "Deck not found" }, { status: 404 });
    }

    if (parsed.value.snapshotId) {
      const snapshot = await prisma.deckSnapshot.findFirst({
        where: { id: parsed.value.snapshotId, deckId: id },
        select: { id: true },
      });
      if (!snapshot) {
        return NextResponse.json(
          { error: "Snapshot not found for this deck" },
          { status: 400 }
        );
      }
    }

    const { buildId, ...run } = parsed.value;
    const playedBuild =
      buildId === undefined
        ? null
        : await playedBuildList(
            { userId, deckId: id, buildId },
            prismaDeckBuildStore(prisma)
          );
    if (buildId !== undefined && playedBuild === null) {
      return NextResponse.json({ error: "Build not found" }, { status: 404 });
    }
    if (playedBuild?.cards.length === 0) {
      return NextResponse.json(
        { error: "This build has no card" },
        { status: 422 }
      );
    }

    // One transaction, so a snapshot created for a run is never left behind
    // without it. An explicit snapshotId, validated above, is the saved version
    // that was played instead of the current deck (I-07, US-07-14-02).
    await prisma.$transaction(async (tx) => {
      const versions = prismaDeckVersionStore(tx);
      const snapshotId =
        run.snapshotId ??
        (playedBuild
          ? await snapshotOfBuild(versions, playedBuild, new Date())
          : await snapshotOfSavedDeck(versions, deck, new Date()));
      // No upsert: every run is its own row, which is the whole point of a trend.
      await tx.playtestSession.create({
        data: { ...run, snapshotId, deckId: id, userId },
      });
    });

    return NextResponse.json(
      await readRecordedRuns(prisma, { deckId: id, userId, buildId }),
      { status: 201 }
    );
  } catch (error) {
    logRouteFailure(error, "POST /api/decks/:id/playtest-sessions");
    return NextResponse.json(
      { error: "Failed to record playtest session" },
      { status: 500 }
    );
  }
}
