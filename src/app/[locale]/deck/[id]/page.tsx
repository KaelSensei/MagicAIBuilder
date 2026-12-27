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
import { PublicDeckView } from "@/components/profile/PublicDeckView";
import {
  fetchDeckForViewer,
  fetchForkSource,
} from "@/lib/deck/deck-for-request";
import { forkCreditOf } from "@/lib/deck/fork-credit";
import { findInspiredForks } from "@/lib/deck/public-fork-store";
import { readViewerId } from "@/lib/auth/session-registry/current-session";

interface Params {
  readonly params: Promise<PublicDeckParams>;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  return publicDeckMetadata(await params);
}

export default async function PublicDeckPage({ params }: Params) {
  const { id, locale } = await params;
  const [deck, viewerId] = await Promise.all([
    fetchDeckForViewer(id),
    readViewerId(),
  ]);

  if (!deck) notFound();
  // Read once the deck is found, not beside it: `forkedFromDeckId` has no
  // index, so a missing or hidden deck must not cost the scan. Neither rejects.
  const [inspiredForks, forkSource] = await Promise.all([
    findInspiredForks(deck.id),
    fetchForkSource(deck.forkedFromDeckId),
  ]);
  const path = localePath(servedLocaleFor(locale), `/deck/${id}`);
  const structuredData = publicDeckStructuredData(deck, `${siteUrl()}${path}`);

  return (
    <div className="flex flex-col min-h-screen bg-[var(--background)] text-[var(--text-primary)]">
      {structuredData && <JsonLd data={structuredData} />}
      <Header />
      <PublicDeckView
        deck={deck}
        isSignedIn={viewerId !== null}
        forkCredit={forkCreditOf(deck, forkSource)}
        inspiredForks={inspiredForks}
      />
    </div>
  );
}
