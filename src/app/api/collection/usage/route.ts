import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/helpers";
import { readPrintingUsage } from "@/lib/collection/prisma-printing-usage";
import { prisma } from "@/lib/db/prisma";
import { logger } from "@/lib/logger";

const querySchema = z.string().min(1).max(100);

/** Return only this player's decks using the requested printing, zone by zone, builds included (I-55). */
export async function GET(request: Request) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const scryfallId = querySchema.safeParse(new URL(request.url).searchParams.get("scryfallId"));
    if (!scryfallId.success) {
      return NextResponse.json({ error: "Invalid printing ID" }, { status: 400 });
    }

    const usages = await readPrintingUsage(prisma, {
      userId: auth.session.user.id,
      scryfallId: scryfallId.data,
    });
    return NextResponse.json({ usages });
  } catch (error) {
    logger.error(error instanceof Error ? error.message : "unknown", "GET /api/collection/usage");
    return NextResponse.json({ error: "Failed to fetch printing usage" }, { status: 500 });
  }
}
