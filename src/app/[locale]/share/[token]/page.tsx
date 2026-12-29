// Public read-only deck view — accessible without authentication
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShareDeckView } from "@/components/deck/ShareDeckView";
import { ShownBuilds } from "@/components/deck/ShownBuilds";
import { buildAskedFor, type BuildQuery } from "@/lib/deck/deck-on-build";
import { fetchSharedDeckOnBuild } from "@/lib/deck/shared-deck-for-request";
import {
  sharedDeckMetadata,
  type SharedDeckParams,
} from "@/lib/seo/shared-deck-metadata";

interface PageProps {
  readonly params: Promise<SharedDeckParams>;
  readonly searchParams?: Promise<BuildQuery>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  return sharedDeckMetadata(await params);
}

export default async function SharePage({ params, searchParams }: PageProps) {
  const { token } = await params;
  const slug = buildAskedFor((await searchParams)?.build);
  const found = await fetchSharedDeckOnBuild(token, slug);

  if (!found) {
    notFound();
  }
  const { deck, isBuildMissing } = found;

  return (
    <ShareDeckView
      deck={deck}
      token={token}
      builds={
        <ShownBuilds
          builds={deck.builds}
          shownBuild={deck.shownBuild}
          path={`/share/${token}`}
          isBuildMissing={isBuildMissing}
        />
      }
    />
  );
}
