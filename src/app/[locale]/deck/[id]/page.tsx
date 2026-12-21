import type { Metadata } from "next";
import {
  alternatesFor,
  localePath,
  servedLocaleFor,
  siteUrl,
} from "@/lib/seo/alternates";
import { publicDeckStructuredData } from "@/lib/seo/deck-structured-data";
import { JsonLd } from "@/components/JsonLd";
import { metadataTranslations } from "@/lib/seo/page-metadata";
import {
  deckImagePath,
  deckImageVersion,
  DECK_IMAGE_SIZE,
} from "@/lib/seo/deck-image";
import { deckPreviewDescription } from "@/lib/seo/deck-preview-description";
import { discordEmbedIcons } from "@/lib/seo/discord-embed-response";
import { oembedLink } from "@/lib/seo/oembed";
import { socialPreview } from "@/lib/seo/social-preview";
import { displayNameOf } from "@/lib/social/display-name";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getTranslations } from "next-intl/server";
import { Header } from "@/components/layout/Header";
import { PublicDeckView } from "@/components/profile/PublicDeckView";
import {
  findDeckForViewer,
  type DeckForViewer,
} from "@/lib/deck/deck-for-viewer";
import { findInspiredForks } from "@/lib/deck/public-fork-store";
import { commandSlotOf } from "@/lib/deck/bulk-edit-command-zone";
import { auth } from "@/lib/auth/config";

interface Params {
  readonly params: Promise<{ locale: string; id: string }>;
}

/**
 * The deck as this request's viewer may see it, read once per request:
 * `generateMetadata` and the page share the result.
 */
const fetchDeckForViewer = cache(async (id: string) => {
  const session = await auth();
  return findDeckForViewer(id, session?.user?.id ?? null);
});

/**
 * The page's link to its oEmbed; nothing for a private deck, which `/oembed`
 * answers 404. Only the owner's view carries `isPublic`: anyone else is served
 * a public deck or none.
 */
function oembedAlternate(deck: DeckForViewer, url: string) {
  const isPrivate = "isPublic" in deck && !deck.isPublic;
  return isPrivate ? {} : { types: oembedLink(url) };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id, locale } = await params;
  const t = await metadataTranslations(locale, "deck");
  let deck;
  try {
    deck = await fetchDeckForViewer(id);
  } catch {
    return { title: t("unavailable") };
  }

  if (!deck) return { title: t("notFound") };

  const commander = deck.cards?.find((c) => commandSlotOf(c) === "commander");
  const byline = {
    name: deck.name,
    author: displayNameOf(deck.user) ?? t("unknownAuthor"),
  };
  const summary = {
    commander: commander?.name ?? t("unknownCommander"),
    bracket: deck.targetBracket,
  };
  const path = `/deck/${id}`;
  const imageText = await getTranslations({
    locale,
    namespace: "deck.socialImage",
  });
  // Built from stored data by /og/deck/[id]. Not the commander's art crop:
  // Scryfall's crop cuts the artist credit, and art alone says nothing of the deck.
  const image = {
    url: deckImagePath(id, deckImageVersion(deck)),
    ...DECK_IMAGE_SIZE,
    alt: imageText("imageAlt", { deck: deck.name, author: byline.author }),
  };

  const url = localePath(servedLocaleFor(locale), path);

  return {
    alternates: {
      ...alternatesFor(locale, path),
      ...oembedAlternate(deck, url),
    },
    icons: discordEmbedIcons(deck, id, servedLocaleFor(locale)),
    title: t("title", byline),
    description: t("description", { ...summary, format: deck.format }),
    ...socialPreview({
      title: {
        ...byline,
        phrase: (name, author) => t("socialTitle", { name, author }),
      },
      description: deckPreviewDescription(deck, t),
      url,
      image,
    }),
  };
}

export default async function PublicDeckPage({ params }: Params) {
  const { id, locale } = await params;
  const [deck, session] = await Promise.all([fetchDeckForViewer(id), auth()]);

  if (!deck) notFound();
  // Read once the deck is found, not beside it: `forkedFromDeckId` has no
  // index, so a missing or hidden deck must not cost the scan. Never rejects.
  const inspiredForks = await findInspiredForks(deck.id);
  const path = localePath(servedLocaleFor(locale), `/deck/${id}`);
  const structuredData = publicDeckStructuredData(deck, `${siteUrl()}${path}`);

  return (
    <div className="flex flex-col min-h-screen bg-[var(--background)] text-[var(--text-primary)]">
      {structuredData && <JsonLd data={structuredData} />}
      <Header />
      <PublicDeckView
        deck={deck}
        isSignedIn={session?.user != null}
        inspiredForks={inspiredForks}
      />
    </div>
  );
}
