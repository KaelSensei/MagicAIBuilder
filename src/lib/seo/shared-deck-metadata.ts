/**
 * The title, description and link preview of a share link.
 *
 * SEO (server). Shared by the share page (`/share/[token]`) and its table view
 * (`/share/[token]/table`). A share token is a capability, so neither address
 * is offered to search engines, and neither names a canonical address.
 *
 * @module seo/shared-deck-metadata
 */
import "server-only";
import type { Metadata } from "next";
import { commandSlotOf } from "@/lib/deck/bulk-edit-command-zone";
import { getFormatConfig } from "@/lib/deck/formats";
import { bracketMessageValue } from "@/lib/deck/printed-target-bracket";
import { fetchSharedDeck } from "@/lib/deck/shared-deck-for-request";
import { countStoredCardCopies } from "@/lib/deck/stored-card-count";
import { normalizeScryfallImageUrl } from "@/lib/scryfall/images";
import { metadataTranslations } from "./page-metadata";

/** The route params of a page under `/share/[token]`. */
export interface SharedDeckParams {
  readonly locale: string;
  readonly token: string;
}

/**
 * The metadata of the share page.
 *
 * @param params - the page's route params
 * @returns the deck's title, description and link preview, closed to search
 *   engines; a title alone when the link opens nothing
 */
export async function sharedDeckMetadata({
  token,
  locale,
}: SharedDeckParams): Promise<Metadata> {
  const [t, deck] = await Promise.all([
    metadataTranslations(locale, "share"),
    fetchSharedDeck(token),
  ]);

  if (!deck) {
    return { title: t("notFound") };
  }

  const commander = deck.cards.find((c) => commandSlotOf(c) === "commander");
  const partner = deck.cards.find((c) => commandSlotOf(c) === "partner");
  // The editor's count, from the rows already read: no extra query.
  const cardCount = countStoredCardCopies(deck.cards);

  let commanderLabel: string;
  if (!commander) {
    commanderLabel = t("noCommander");
  } else if (partner) {
    commanderLabel = `${commander.name} + ${partner.name}`;
  } else {
    commanderLabel = commander.name;
  }

  // CR 903.3: a format without a commander is described by its name instead.
  const format = getFormatConfig(deck.format);
  const description = format.hasCommander
    ? t("description", {
        commander: commanderLabel,
        cardCount,
        bracket: bracketMessageValue(deck),
        format: format.label,
      })
    : t("constructedDescription", { format: format.label, cardCount });

  return {
    title: t("title", { name: deck.name }),
    description,
    robots: {
      index: false,
      follow: false,
      noarchive: true,
    },
    openGraph: {
      title: deck.name,
      description,
      type: "website",
      images: commander?.artCropUri
        ? [
            {
              url: normalizeScryfallImageUrl(commander.artCropUri),
              alt: commander.name,
            },
          ]
        : [],
    },
    twitter: {
      card: "summary_large_image",
      title: deck.name,
      description,
      images: commander?.artCropUri
        ? [normalizeScryfallImageUrl(commander.artCropUri)]
        : [],
    },
  };
}

/**
 * The metadata of a shared deck's table view: the share page's, closed to
 * search engines like it, under a title of its own.
 *
 * @param params - the page's route params
 * @returns that metadata; the share page's own when the link opens nothing
 */
export async function sharedDeckTableMetadata(
  params: SharedDeckParams
): Promise<Metadata> {
  const [t, page, deck] = await Promise.all([
    metadataTranslations(params.locale, "share"),
    sharedDeckMetadata(params),
    // The request's one read, from React's cache.
    fetchSharedDeck(params.token),
  ]);
  return deck ? { ...page, title: t("tableTitle", { name: deck.name }) } : page;
}
