/**
 * The table view behind a share link: the deck's list, read only, for a player
 * on a webcam call (I-50 requirement 6.1).
 *
 * The token opens it and closes it exactly as it does the share page, through
 * the same cached read, and it asks search engines to stay out as that page
 * does.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TableDeckView } from "@/components/deck/TableDeckView";
import { fetchSharedDeck } from "@/lib/deck/shared-deck-for-request";
import { tableDeckOf } from "@/lib/deck/table-deck";
import {
  sharedDeckTableMetadata,
  type SharedDeckParams,
} from "@/lib/seo/shared-deck-metadata";

interface Params {
  readonly params: Promise<SharedDeckParams>;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  return sharedDeckTableMetadata(await params);
}

export default async function ShareTablePage({ params }: Params) {
  const { token } = await params;
  const deck = await fetchSharedDeck(token);
  if (!deck) notFound();

  return (
    <TableDeckView deck={tableDeckOf(deck)} deckHref={`/share/${token}`} />
  );
}
