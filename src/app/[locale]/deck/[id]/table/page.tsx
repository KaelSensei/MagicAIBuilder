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
import { BuildMissingNotice } from "@/components/deck/ShownBuilds";
import { TableDeckView } from "@/components/deck/TableDeckView";
import { pathOnBuild } from "@/lib/deck/builds/build-path";
import { fetchDeckOnBuild } from "@/lib/deck/deck-for-request";
import { buildAskedFor, type BuildQuery } from "@/lib/deck/deck-on-build";
import { tableDeckOf } from "@/lib/deck/table-deck";
import {
  publicDeckTableMetadata,
  type PublicDeckParams,
} from "@/lib/seo/public-deck-metadata";

interface PageProps {
  readonly params: Promise<PublicDeckParams>;
  readonly searchParams?: Promise<BuildQuery>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  return publicDeckTableMetadata(await params);
}

export default async function DeckTablePage({
  params,
  searchParams,
}: PageProps) {
  const { id } = await params;
  const slug = buildAskedFor((await searchParams)?.build);
  const found = await fetchDeckOnBuild(id, slug);
  if (!found) notFound();
  const { deck, isBuildMissing } = found;

  return (
    <TableDeckView
      deck={tableDeckOf(deck)}
      buildName={deck.shownBuild?.name}
      deckHref={pathOnBuild(`/deck/${id}`, deck.shownBuild?.slug)}
      notice={isBuildMissing ? <BuildMissingNotice /> : null}
    />
  );
}
