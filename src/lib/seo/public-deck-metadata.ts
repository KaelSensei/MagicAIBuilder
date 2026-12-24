/**
 * The title, description and link preview of a deck's public address.
 *
 * SEO (server). Shared by the deck page (`/deck/[id]`) and its table view
 * (`/deck/[id]/table`), so a link to either previews the same deck.
 *
 * @module seo/public-deck-metadata
 */
import "server-only";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { commandSlotOf } from "@/lib/deck/bulk-edit-command-zone";
import {
  fetchDeckForViewer,
  fetchForkSource,
} from "@/lib/deck/deck-for-request";
import type { DeckForViewer } from "@/lib/deck/deck-for-viewer";
import { getFormatConfig } from "@/lib/deck/formats";
import { bracketMessageValue } from "@/lib/deck/printed-target-bracket";
import { publicDeckCardCount } from "@/lib/deck/public-deck-card-count";
import { displayNameOf } from "@/lib/social/display-name";
import { alternatesFor, localePath, servedLocaleFor } from "./alternates";
import { deckImagePath, deckImageVersion, DECK_IMAGE_SIZE } from "./deck-image";
import {
  deckPreviewDescription,
  type DeckPreviewTranslate,
} from "./deck-preview-description";
import { discordEmbedIcons } from "./discord-embed-response";
import { oembedLink } from "./oembed";
import { metadataTranslations } from "./page-metadata";
import { socialPreview } from "./social-preview";

/** The route params of a page under `/deck/[id]`. */
export interface PublicDeckParams {
  readonly locale: string;
  readonly id: string;
}

/**
 * The page's link to its oEmbed; nothing for a private deck, which `/oembed`
 * answers 404. Only the owner's view carries `isPublic`: anyone else is served
 * a public deck or none.
 */
function oembedAlternate(deck: DeckForViewer, url: string) {
  const isPrivate = "isPublic" in deck && !deck.isPublic;
  return isPrivate ? {} : { types: oembedLink(url) };
}

/**
 * What the page and its link preview say of the deck: its commander and, in a
 * format with brackets, its target bracket, or, in a format that has neither (CR 903.3), its format and its
 * card count.
 */
function deckDescriptions(
  deck: DeckForViewer,
  t: DeckPreviewTranslate
): { readonly page: string; readonly preview: string } {
  const format = getFormatConfig(deck.format);
  if (!format.hasCommander) {
    const description = t("constructedDescription", {
      format: format.label,
      cardCount: publicDeckCardCount(deck.cards),
    });
    return { page: description, preview: description };
  }
  const commander = deck.cards.find((c) => commandSlotOf(c) === "commander");
  return {
    page: t("description", {
      commander: commander?.name ?? t("unknownCommander"),
      bracket: bracketMessageValue(deck),
      format: format.label,
    }),
    preview: deckPreviewDescription(deck, t),
  };
}

/**
 * The metadata of the deck page.
 *
 * @param params - the page's route params
 * @returns the deck's title, description, addresses and link preview; a title
 *   alone when this viewer has no such deck or the database is unavailable
 */
export async function publicDeckMetadata({
  id,
  locale,
}: PublicDeckParams): Promise<Metadata> {
  const t = await metadataTranslations(locale, "deck");
  let deck;
  try {
    deck = await fetchDeckForViewer(id);
  } catch {
    return { title: t("unavailable") };
  }

  if (!deck) return { title: t("notFound") };

  const descriptions = deckDescriptions(deck, t);
  const byline = {
    name: deck.name,
    author: displayNameOf(deck.user) ?? t("unknownAuthor"),
  };
  const path = `/deck/${id}`;
  const [imageText, forkedFrom] = await Promise.all([
    getTranslations({ locale, namespace: "deck.socialImage" }),
    fetchForkSource(deck.forkedFromDeckId),
  ]);
  // Built from stored data by /og/deck/[id]. Not the commander's art crop:
  // Scryfall's crop cuts the artist credit, and art alone says nothing of the deck.
  const image = {
    url: deckImagePath(id, deckImageVersion(deck, forkedFrom)),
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
    description: descriptions.page,
    ...socialPreview({
      title: {
        ...byline,
        phrase: (name, author) => t("socialTitle", { name, author }),
      },
      description: descriptions.preview,
      url,
      image,
    }),
  };
}

/**
 * The metadata of a deck's table view, a second look at the deck page: the
 * same description and link preview under a title of its own.
 *
 * The deck page is its canonical address, so a search engine keeps one page
 * per deck. It carries no hreflang, which belongs to the canonical page, and
 * no `noindex`, which would contradict the canonical address.
 *
 * @param params - the page's route params
 * @returns that metadata; the deck page's own when there is no deck to show
 */
export async function publicDeckTableMetadata(
  params: PublicDeckParams
): Promise<Metadata> {
  const page = await publicDeckMetadata(params);
  // A title alone: no deck for this viewer, or no database.
  if (!page.alternates) return page;
  const [t, deck] = await Promise.all([
    metadataTranslations(params.locale, "deck"),
    // The request's one read, from React's cache.
    fetchDeckForViewer(params.id),
  ]);
  if (!deck) return page;

  return {
    ...page,
    title: t("tableTitle", { name: deck.name }),
    alternates: { canonical: page.alternates.canonical },
  };
}
