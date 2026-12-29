// GET /api/collection/acquisition-plan: what the signed-in user still has to buy for their decks.
// The route authorises and answers; `@/lib/collection/prisma-acquisition-plan` reads the decks, and
// `@/lib/collection/acquisition-plan` decides what each one needs.
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/helpers";
import { prisma } from "@/lib/db/prisma";
import { readAcquisitionPlan } from "@/lib/collection/prisma-acquisition-plan";
import { logger } from "@/lib/logger";

/** Private, read-only purchase plan across the signed-in user's decks. */
export async function GET(request: Request) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const selectedId = new URL(request.url).searchParams.get("deckId");
    if (selectedId !== null && !z.string().min(1).max(100).safeParse(selectedId).success) {
      return NextResponse.json({ error: "Invalid deck ID" }, { status: 400 });
    }
    const plan = await readAcquisitionPlan(
      prisma,
      auth.session.user.id,
      selectedId === null ? null : [selectedId]
    );
    if (plan === null) {
      return NextResponse.json({ error: "Deck not found" }, { status: 404 });
    }
    return NextResponse.json(plan);
  } catch (error) {
    logger.error(error instanceof Error ? error.message : "unknown", "GET /api/collection/acquisition-plan");
    return NextResponse.json({ error: "Failed to build acquisition plan" }, { status: 500 });
  }
}
