// Public read-only deck view — accessible without authentication
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShareDeckView } from "@/components/deck/ShareDeckView";
import { fetchSharedDeck } from "@/lib/deck/shared-deck-for-request";
import {
  sharedDeckMetadata,
  type SharedDeckParams,
} from "@/lib/seo/shared-deck-metadata";

interface Params {
  readonly params: Promise<SharedDeckParams>;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  return sharedDeckMetadata(await params);
}

export default async function SharePage({ params }: Params) {
  const { token } = await params;
  const deck = await fetchSharedDeck(token);

  if (!deck) {
    notFound();
  }

  return <ShareDeckView deck={deck} tableHref={`/share/${token}/table`} />;
}
