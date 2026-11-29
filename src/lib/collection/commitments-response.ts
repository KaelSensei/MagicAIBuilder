/**
 * The commitment-index HTTP answer (I-16 slice 6).
 *
 * Kept out of the route module: Next.js only allows HTTP handlers and route
 * config to be exported from `route.ts`.
 *
 * @module collection/commitments-response
 */
import { NextResponse } from "next/server";
import {
  commitmentIndex,
  type CommitmentCollectionRow,
  type CommitmentDeckRow,
} from "./commitment-index";

/** The rows the index is built from. */
export interface CommitmentSourceRows {
  readonly decks: readonly CommitmentDeckRow[];
  readonly collection: readonly CommitmentCollectionRow[];
}

/** Signed in with an id, or the response that already refused the caller. */
type CommitmentAuth =
  | { readonly session: { readonly user: { readonly id: string } }; readonly error?: undefined }
  | { readonly error: NextResponse; readonly session?: undefined };

/**
 * Answer the commitment index for an authenticated player.
 *
 * @param auth - the result of `requireAuth`
 * @param loadRows - the player's deck rows and collection rows
 * @returns the index, 401 when signed out, or 500 when a quantity is not a copy count
 */
export async function commitmentsResponse(
  auth: CommitmentAuth,
  loadRows: (userId: string) => Promise<CommitmentSourceRows>
): Promise<NextResponse> {
  if (auth.error) return auth.error;
  const rows = await loadRows(auth.session.user.id);
  const index = commitmentIndex(rows.decks, rows.collection);
  if (index.kind === "rejected") {
    return NextResponse.json({ error: "commitments-unavailable" }, { status: 500 });
  }
  return NextResponse.json({ printings: index.printings });
}
