/**
 * The table view of a public deck: its list, read only, for a player on a
 * webcam call (I-50 requirement 6.1).
 *
 * It opens for whoever may open the deck page, through the same read. The view
 * is another look at that page's deck, so it names the deck page as its
 * canonical address.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TableDeckView } from "@/components/deck/TableDeckView";
import { fetchDeckForViewer } from "@/lib/deck/deck-for-request";
import { tableDeckOf } from "@/lib/deck/table-deck";
import {
  publicDeckTableMetadata,
  type PublicDeckParams,
} from "@/lib/seo/public-deck-metadata";

interface Params {
  readonly params: Promise<PublicDeckParams>;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  return publicDeckTableMetadata(await params);
}

export default async function DeckTablePage({ params }: Params) {
  const { id } = await params;
  const deck = await fetchDeckForViewer(id);
  if (!deck) notFound();

  return <TableDeckView deck={tableDeckOf(deck)} deckHref={`/deck/${id}`} />;
}
