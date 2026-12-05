/**
 * The HTTP answer of `GET /api/collection/commitments` (I-16 slice 6).
 *
 * Maps the session check and the commitment index use case to a response.
 * Kept out of `route.ts`, which Next.js lets export HTTP handlers and route
 * config only, so a test can hand it a session and an index reader.
 *
 * @module api/collection/commitments/commitments-response
 */
import { NextResponse } from "next/server";
import type { requireAuth } from "@/lib/auth/helpers";
import type { CommitmentIndex } from "@/lib/collection/commitment-index";

/** What `requireAuth` resolves to: a session with a user id, or the 401 to return. */
export type CommitmentAuth = Awaited<ReturnType<typeof requireAuth>>;

/**
 * Answers the commitment index of the signed-in player.
 *
 * @param auth - the result of `requireAuth`
 * @param readIndex - the use case, given the session's user id
 * @returns the index; the 401 of `requireAuth` when signed out, before any
 *   row is read; 500 when a stored quantity is not a copy count
 * @throws whatever `readIndex` throws; the route answers 500
 */
export async function commitmentsResponse(
  auth: CommitmentAuth,
  readIndex: (userId: string) => Promise<CommitmentIndex>
): Promise<NextResponse> {
  if (auth.error) return auth.error;
  return indexResponse(await readIndex(auth.session.user.id));
}

/** @returns the printings, or a 500 that names no row when the index was refused */
function indexResponse(index: CommitmentIndex): NextResponse {
  switch (index.kind) {
    case "indexed":
      return NextResponse.json({ printings: index.printings });
    case "rejected":
      return NextResponse.json(
        { error: "commitments-unavailable" },
        { status: 500 }
      );
    default: {
      const unhandled: never = index;
      throw new Error(`Unhandled commitment index: ${String(unhandled)}`);
    }
  }
}
