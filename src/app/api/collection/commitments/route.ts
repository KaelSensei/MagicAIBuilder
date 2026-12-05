/**
 * `GET /api/collection/commitments` — the signed-in player's commitment index
 * (I-16 slice 6). Deck rows and search read it to say how many copies are
 * free and how many are in other decks.
 *
 * The route checks the session, calls the use case with the session's user
 * id and maps the result (`commitments-response.ts`); the rows are read by
 * `prismaCommitmentRows`. It takes no input.
 *
 * @module api/collection/commitments
 */
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/helpers";
import { readCommitmentIndex } from "@/lib/collection/prisma-commitment-rows";
import { logger } from "@/lib/logger";
import { commitmentsResponse } from "./commitments-response";

/** The signed-in player's commitment index. */
export async function GET(): Promise<NextResponse> {
  try {
    return await commitmentsResponse(await requireAuth(), readCommitmentIndex);
  } catch (error) {
    logger.error(
      error instanceof Error ? error.message : "unknown",
      "GET /api/collection/commitments"
    );
    return NextResponse.json(
      { error: "commitments-unavailable" },
      { status: 500 }
    );
  }
}
