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
import { BuildMissingNotice } from "@/components/deck/ShownBuilds";
import { TableDeckView } from "@/components/deck/TableDeckView";
import { pathOnBuild } from "@/lib/deck/builds/build-path";
import { buildAskedFor, type BuildQuery } from "@/lib/deck/deck-on-build";
import { fetchSharedDeckOnBuild } from "@/lib/deck/shared-deck-for-request";
import { tableDeckOf } from "@/lib/deck/table-deck";
import {
  sharedDeckTableMetadata,
  type SharedDeckParams,
} from "@/lib/seo/shared-deck-metadata";

interface PageProps {
  readonly params: Promise<SharedDeckParams>;
  readonly searchParams?: Promise<BuildQuery>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  return sharedDeckTableMetadata(await params);
}

export default async function ShareTablePage({
  params,
  searchParams,
}: PageProps) {
  const { token } = await params;
  const slug = buildAskedFor((await searchParams)?.build);
  const found = await fetchSharedDeckOnBuild(token, slug);
  if (!found) notFound();
  const { deck, isBuildMissing } = found;

  return (
    <TableDeckView
      deck={tableDeckOf(deck)}
      buildName={deck.shownBuild?.name}
      deckHref={pathOnBuild(`/share/${token}`, deck.shownBuild?.slug)}
      notice={isBuildMissing ? <BuildMissingNotice /> : null}
    />
  );
}
