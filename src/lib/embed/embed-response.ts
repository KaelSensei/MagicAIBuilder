/**
 * The answer of `/embed/deck/[id]` (I-36 slice 3): a public deck as a page
 * another site frames, or one neutral page in its place.
 *
 * Community context, server only. The deck is read as a signed-out stranger
 * would read it, through the public projection of the deck page
 * (`findDeckForViewer`), whoever asks: no cookie and no session is read, so the
 * answer is the same for every reader and a shared cache may keep it.
 * Private, shared by link only, missing and malformed are one answer, byte for
 * byte, so an embed never tells one from another.
 *
 * @module embed/embed-response
 */
import "server-only";
import { getTranslations } from "next-intl/server";
import type { SupportedLocale } from "@/i18n/routing";
import {
  commandSlotOf,
  commandZoneRowsOf,
} from "@/lib/deck/bulk-edit-command-zone";
import {
  builtInCategory,
  groupByCategory,
  type CategoryGroup,
} from "@/lib/deck/category-groups";
import { findDeckForViewer } from "@/lib/deck/deck-for-viewer";
import { isDeckFormat } from "@/lib/deck/formats";
import type { PublicCard, PublicDeck } from "@/lib/deck/public-deck";
import { publicDeckCardCount } from "@/lib/deck/public-deck-card-count";
import { logger } from "@/lib/logger";
import { localePath, siteUrl } from "@/lib/seo/alternates";
import { displayNameOf } from "@/lib/social/display-name";
import type { EmbedOptions } from "./embed-options";
import {
  deckEmbedPage,
  messageEmbedPage,
  type EmbedDeckView,
  type EmbedGroup,
} from "./embed-page";

/** Deck ids are cuids; the public deck API rejects anything longer the same way. */
const MAX_DECK_ID_LENGTH = 50;

/**
 * One minute, as for the deck image (`/og/deck/{id}`): a deck turned private
 * stops showing within it (I-36 requirement 1.3). The neutral answer carries it
 * too, so a deck made public shows within the same minute.
 */
const CACHED_FOR_A_MINUTE = "public, max-age=60, s-maxage=60";

/** The deck as anyone may read it, or null: private, missing or malformed alike. */
async function findEmbeddableDeck(deckId: string) {
  if (deckId.length === 0 || deckId.length > MAX_DECK_ID_LENGTH) return null;
  return findDeckForViewer(deckId, null);
}

/** What the embed prints of a public deck. */
type EmbeddableDeck = Pick<
  PublicDeck,
  "id" | "name" | "format" | "isAIGenerated" | "user"
> & { readonly cards: readonly PublicCard[] };

/**
 * The command zone, then the main deck by category, each by name: the rows
 * come from the database in no order. The sideboard and the maybeboard are not
 * part of the deck its count describes, so they stay out.
 */
function listedGroups(
  cards: readonly PublicCard[],
  lang: SupportedLocale
): readonly CategoryGroup<PublicCard>[] {
  const mainDeck = cards
    .filter((card) => commandSlotOf(card) === null && card.zone === "main")
    .sort((a, b) => a.name.localeCompare(b.name, lang));
  const commandZone = commandZoneRowsOf(cards).map((card) => ({
    ...card,
    quantity: 1,
  }));
  const companions = commandZone.filter(
    (card) => commandSlotOf(card) === "companion"
  );
  const commanders = commandZone.filter(
    (card) => commandSlotOf(card) !== "companion"
  );
  return [
    { id: "commander", count: commanders.length, cards: commanders },
    { id: "companion", count: companions.length, cards: companions },
    ...groupByCategory(mainDeck),
  ].filter((group) => group.count > 0);
}

/** The deck in the words of one language. */
async function deckView(
  deck: EmbeddableDeck,
  lang: SupportedLocale
): Promise<EmbedDeckView> {
  const [t, category] = await Promise.all([
    getTranslations({ locale: lang, namespace: "deck" }),
    getTranslations({ locale: lang, namespace: "builder.categories" }),
  ]);
  const author = displayNameOf(deck.user);
  const named = ({
    id,
    count,
    cards,
  }: CategoryGroup<PublicCard>): EmbedGroup => {
    const known = builtInCategory(id);
    return {
      name: known === undefined ? id : category(known),
      count,
      cards,
    };
  };

  return {
    name: deck.name,
    facts: [
      author === null ? null : t("socialImage.byAuthor", { author }),
      isDeckFormat(deck.format) ? t(`format.name.${deck.format}`) : deck.format,
      t("share.cardCountLabel", { count: publicDeckCardCount(deck.cards) }),
      // The label travels with the deck (I-36 requirement 1.5).
      deck.isAIGenerated ? t("public.aiGenerated") : null,
    ].filter((fact) => fact !== null),
    groups: listedGroups(deck.cards, lang).map(named),
    empty: t("embed.page.empty"),
    link: {
      href: siteUrl() + localePath(lang, `/deck/${deck.id}`),
      label: t("embed.page.viewDeck"),
      newTab: t("embed.page.newTab"),
    },
  };
}

/** The page shown in place of a deck; it names none and links to the site. */
async function messagePage(
  message: "unavailable" | "failed",
  options: EmbedOptions
): Promise<string> {
  const t = await getTranslations({
    locale: options.lang,
    namespace: "deck.embed.page",
  });
  return messageEmbedPage(
    {
      title: t(message),
      hint: t(`${message}Hint`),
      link: {
        href: siteUrl() + localePath(options.lang, "/"),
        label: t("visitSite"),
        newTab: t("newTab"),
      },
    },
    options
  );
}

/** An HTML answer no search engine lists: the deck's own page is the one to find. */
function page(body: string, status: number, cacheControl: string): Response {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": cacheControl,
      "X-Robots-Tag": "noindex",
    },
  });
}

/**
 * Answers one request for a deck's embed.
 *
 * @param deckId - the id in the address, as received
 * @param options - the theme and language the address asks for
 * @returns the deck's page; the neutral page with 404 when a stranger may not
 *   read the deck; or, when the deck could not be read, a page saying so with
 *   503, which no cache keeps
 */
export async function embedResponse(
  deckId: string,
  options: EmbedOptions
): Promise<Response> {
  try {
    const deck = await findEmbeddableDeck(deckId);
    return deck === null
      ? page(
          await messagePage("unavailable", options),
          404,
          CACHED_FOR_A_MINUTE
        )
      : page(
          deckEmbedPage(await deckView(deck, options.lang), options),
          200,
          CACHED_FOR_A_MINUTE
        );
  } catch (error) {
    logger.error("Could not show a deck embed", "GET /embed/deck", error);
    return page(await messagePage("failed", options), 503, "no-store");
  }
}
