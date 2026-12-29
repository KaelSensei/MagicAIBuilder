import type { Metadata } from "next";
import { localePath, servedLocaleFor, siteUrl } from "@/lib/seo/alternates";
import { publicDeckStructuredData } from "@/lib/seo/deck-structured-data";
import {
  publicDeckMetadata,
  type PublicDeckParams,
} from "@/lib/seo/public-deck-metadata";
import { JsonLd } from "@/components/JsonLd";
import { notFound } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { ShownBuilds } from "@/components/deck/ShownBuilds";
import { PublicDeckView } from "@/components/profile/PublicDeckView";
import { fetchDeckOnBuild, fetchForkSource } from "@/lib/deck/deck-for-request";
import {
  buildAskedFor,
  creditedBuildOf,
  type BuildQuery,
} from "@/lib/deck/deck-on-build";
import { forkCreditOf } from "@/lib/deck/fork-credit";
import { findInspiredForks } from "@/lib/deck/public-fork-store";
import { readViewerId } from "@/lib/auth/session-registry/current-session";

interface PageProps {
  readonly params: Promise<PublicDeckParams>;
  readonly searchParams?: Promise<BuildQuery>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  return publicDeckMetadata(await params);
}

export default async function PublicDeckPage({
  params,
  searchParams,
}: PageProps) {
  const { id, locale } = await params;
  const slug = buildAskedFor((await searchParams)?.build);
  const [found, viewerId] = await Promise.all([
    fetchDeckOnBuild(id, slug),
    readViewerId(),
  ]);

  if (!found) notFound();
  const { deck, main, isBuildMissing } = found;
  // Read once the deck is found, not beside it: `forkedFromDeckId` has no
  // index, so a missing or hidden deck must not cost the scan. Neither rejects.
  const [inspiredForks, forkSource, forkedBuild] = await Promise.all([
    findInspiredForks(deck.id),
    fetchForkSource(deck.forkedFromDeckId),
    creditedBuildOf(deck.id, deck.forkedFromDeckId),
  ]);
  const path = localePath(servedLocaleFor(locale), `/deck/${id}`);
  const structuredData = publicDeckStructuredData(main, `${siteUrl()}${path}`);

  return (
    <div className="flex flex-col min-h-screen bg-[var(--background)] text-[var(--text-primary)]">
      {structuredData && <JsonLd data={structuredData} />}
      <Header />
      <PublicDeckView
        deck={deck}
        isSignedIn={viewerId !== null}
        forkCredit={forkCreditOf(deck, forkSource, forkedBuild)}
        inspiredForks={inspiredForks}
        builds={
          <ShownBuilds
            builds={deck.builds}
            shownBuild={deck.shownBuild}
            path={`/deck/${deck.id}`}
            isBuildMissing={isBuildMissing}
          />
        }
      />
    </div>
  );
}
