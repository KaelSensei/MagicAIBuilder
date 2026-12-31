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
import type { ApiCard, ApiSharedDeck } from "@/lib/deck/share-types";
import { fetchSharedDeck } from "@/lib/deck/shared-deck-for-request";
import { countStoredCardCopies } from "@/lib/deck/stored-card-count";
import {
  CARD_PICTURE_SIZE,
  linkableCardPicture,
} from "@/lib/scryfall/card-pictures";
import { localePath, servedLocaleFor } from "./alternates";
import { metadataTranslations, sitePreviewImage } from "./page-metadata";
import {
  fitDescription,
  socialPreview,
  type PreviewImage,
} from "./social-preview";

/** The route params of a page under `/share/[token]`. */
export interface SharedDeckParams {
  readonly locale: string;
  readonly token: string;
}

type ShareTranslate = Awaited<ReturnType<typeof metadataTranslations>>;

/** The command zone in one line, or that it is empty. */
function commandersLabel(cards: readonly ApiCard[], t: ShareTranslate): string {
  const commander = cards.find((c) => commandSlotOf(c) === "commander");
  const partner = cards.find((c) => commandSlotOf(c) === "partner");
  if (!commander) return t("noCommander");
  return partner ? `${commander.name} + ${partner.name}` : commander.name;
}

/**
 * What the page and its link preview say of the deck: its commanders, card
 * count, bracket and format, or, in a format without a commander (CR 903.3),
 * its format and card count. The preview has a byte budget (I-46 requirement
 * 2.2): long commander names are cut before the facts after them.
 */
function deckDescriptions(
  deck: ApiSharedDeck,
  t: ShareTranslate
): { readonly page: string; readonly preview: string } {
  const format = getFormatConfig(deck.format);
  // The editor's count, from the rows already read: no extra query.
  const cardCount = countStoredCardCopies(deck.cards);
  if (!format.hasCommander) {
    const description = t("constructedDescription", {
      format: format.label,
      cardCount,
    });
    return { page: description, preview: description };
  }

  const lead = commandersLabel(deck.cards, t);
  const phrase = (commander: string) =>
    t("description", {
      commander,
      cardCount,
      bracket: bracketMessageValue(deck),
      format: format.label,
    });
  return { page: phrase(lead), preview: fitDescription({ lead, phrase }) };
}

/**
 * The preview's image: the commander's whole card, whose print carries the
 * artist's credit. The rows a link opens name no artist, so an art crop would
 * go uncredited (I-46 requirement 2.3). The site's image when the deck has no
 * commander, or no picture of it.
 */
async function previewImage(
  cards: readonly ApiCard[],
  locale: string
): Promise<PreviewImage> {
  const commander = cards.find((c) => commandSlotOf(c) === "commander");
  const url = linkableCardPicture(commander?.imageUri ?? "");
  return commander && url
    ? { url, ...CARD_PICTURE_SIZE, alt: commander.name }
    : sitePreviewImage(locale);
}

/**
 * The metadata of the share page.
 *
 * The preview names the link's own address, token included: whoever reads the
 * preview was sent that link.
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

  const descriptions = deckDescriptions(deck, t);

  return {
    title: t("title", { name: deck.name }),
    description: descriptions.page,
    robots: {
      index: false,
      follow: false,
      noarchive: true,
    },
    ...socialPreview({
      title: { name: deck.name, phrase: (name) => name },
      description: descriptions.preview,
      url: localePath(servedLocaleFor(locale), `/share/${token}`),
      image: await previewImage(deck.cards, locale),
    }),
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
