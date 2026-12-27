/**
 * The Discord component embed of a public deck, served as its own JSON
 * document (I-46 requirement 2.8), and the `<link>` the deck page points at
 * it with.
 *
 * Discord reads the embed from an inline script in the head or from a
 * `<link rel="discord:component-embed" type="application/json" href>` whose
 * absolute URL is on the page's host
 * (https://docs.discord.com/developers/link-previews/component-embeds, read
 * 2026-12-21). The App Router cannot put an inline script in the head, so the
 * page links this document, which `/embed/discord/deck/[id]` serves.
 *
 * @module seo/discord-embed-response
 */
import type { Metadata } from "next";
import type { SupportedLocale } from "@/i18n/routing";
import {
  isShownToOwnerAlone,
  PUBLIC_NAME_SELECT,
} from "@/lib/community/moderation/public-content";
import { displayNameOf } from "@/lib/social/display-name";
import { localePath, servedLocaleFor, siteUrl } from "./alternates";
import { deckComponentEmbed } from "./deck-component-embed";
import type { DeckPreviewTranslate } from "./deck-preview-description";
import { SITE_ICONS } from "./social-preview";

/** As `/oembed`: a deck turned private stops answering within a minute. */
const HEADERS = { "Cache-Control": "public, max-age=60, s-maxage=60" };

/**
 * The only columns the embed prints, read from a public deck. Anyone may
 * fetch the document signed out, so what this reads is what it can leak.
 */
export const DISCORD_EMBED_DECK_SELECT = {
  id: true,
  name: true,
  format: true,
  targetBracket: true,
  updatedAt: true,
  user: { select: PUBLIC_NAME_SELECT },
  cards: {
    select: {
      name: true,
      quantity: true,
      isCommander: true,
      isPartner: true,
      category: true,
      imageUri: true,
      zone: true,
    },
  },
} as const;

/** A public deck as `DISCORD_EMBED_DECK_SELECT` reads it. */
export interface DiscordEmbedDeckRow {
  readonly id: string;
  readonly name: string;
  /** The stored format: only Commander's embed has a bracket line. */
  readonly format: string;
  readonly targetBracket: number;
  readonly updatedAt: Date;
  readonly user: {
    readonly name: string | null;
    readonly username: string | null;
  } | null;
  readonly cards: readonly {
    readonly name: string;
    readonly quantity: number;
    readonly isCommander: boolean;
    readonly isPartner: boolean;
    readonly category: string;
    readonly imageUri: string;
    /** "main", "sideboard" or "maybeboard": only the main deck is counted. */
    readonly zone: string;
  }[];
}

/** Query parameter naming the language the embed is written in. */
const LOCALE_PARAM = "locale";

/** Where the embed of a deck is served in one language, from the site's root. */
function embedPath(id: string, locale: SupportedLocale): string {
  return `/embed/discord/deck/${encodeURIComponent(id)}?${LOCALE_PARAM}=${locale}`;
}

/**
 * The language an embed request asks for: its `locale` parameter when it
 * names a served locale, else the default locale. Never fails and never
 * echoes the raw value, so a crafted address only ever gets the default.
 *
 * @param url - the request's address
 */
export function discordEmbedLocale(url: URL): SupportedLocale {
  return servedLocaleFor(url.searchParams.get(LOCALE_PARAM) ?? "");
}

/**
 * The deck page's `icons`: the site's own, plus the link to the deck's
 * component embed in the page's language unless the owner keeps the deck
 * private or a moderator hid it.
 *
 * @param deck - the deck as the page read it (`isShownToOwnerAlone`)
 * @param id - the deck's id, from the page's address
 * @param locale - the page's served locale (`servedLocaleFor`)
 */
export function discordEmbedIcons(
  deck: object,
  id: string,
  locale: SupportedLocale
): Metadata["icons"] {
  if (isShownToOwnerAlone(deck)) return SITE_ICONS;
  return {
    ...SITE_ICONS,
    other: [
      {
        rel: "discord:component-embed",
        type: "application/json",
        url: siteUrl() + embedPath(id, locale),
      },
    ],
  };
}

/**
 * The answer of `/embed/discord/deck/[id]`.
 *
 * @param deck - the public deck, or null when it is private, missing or
 *   unknown: one 404, byte for byte, so the answer never tells them apart
 * @param t - the translator for `metadata.deck` in `locale`
 * @param locale - the served locale the embed is written in; its deck link
 *   points at the page in that locale. The 404 never depends on it.
 */
export function discordEmbedResponse(
  deck: DiscordEmbedDeckRow | null,
  t: DeckPreviewTranslate,
  locale: SupportedLocale
): Response {
  if (deck === null) {
    return Response.json(
      { error: "Not found" },
      { status: 404, headers: HEADERS }
    );
  }
  const payload = deckComponentEmbed({
    deck: {
      ...deck,
      author: displayNameOf(deck.user) ?? t("unknownAuthor"),
      updatedAt: deck.updatedAt.toISOString(),
    },
    url: siteUrl() + localePath(locale, `/deck/${deck.id}`),
    t,
  });
  return new Response(payload, {
    headers: { ...HEADERS, "Content-Type": "application/json" },
  });
}
