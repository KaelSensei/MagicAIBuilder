/**
 * The Discord component embed of a public deck page (I-46 requirement 2.8):
 * one container in the site's accent colour with the deck's name and author,
 * its commander's card image, its target bracket, card count and last
 * update, and an "Open deck" link button. The Open Graph tags stay the
 * fallback for every other chat app.
 *
 * Built from the deck `generateMetadata` already read, with no other read.
 * Not here yet: the legality line (`judgeDeckLegality` needs Scryfall card
 * data the read does not hold) and the "Playtest" button (no public playtest
 * URL exists).
 *
 * Format: https://docs.discord.com/developers/link-previews/component-embeds,
 * read 2026-12-21. One Container (17) as the only top-level component; Section
 * (9), Text Display (10), Thumbnail (11), Action Row (1) and link Buttons (2,
 * style 5) inside; a 3,000-byte payload where escapes such as `\u003c` count
 * at their full length; media URLs `http(s)` and at most 2,048 characters.
 *
 * @module seo/deck-component-embed
 */
import {
  commandSlotOf,
  type CommandSlotFlags,
} from "@/lib/deck/bulk-edit-command-zone";
import { printedTargetBracket } from "@/lib/deck/printed-target-bracket";
import { publicDeckCardCount } from "@/lib/deck/public-deck-card-count";
import type { DeckPreviewTranslate } from "./deck-preview-description";
import { cutToBytes } from "./social-preview";

/** Discord's cap on the payload, escapes included (source above). */
export const COMPONENT_EMBED_BYTES = 3000;

/** Discord's cap on a media URL, in characters (source above). */
const MEDIA_URL_CHARACTERS = 2048;

/** `--accent` in `src/styles/globals.css`, the site's violet. */
const ACCENT_COLOR = 0x7c3aed;

/** Where the name starts before it is halved to fit; the author gets half. */
const NAME_BYTES = 200;

/** A stored row of the deck, as the deck page reads it. */
export interface ComponentEmbedCard extends CommandSlotFlags {
  readonly name: string;
  readonly quantity: number;
  /** "main", "sideboard" or "maybeboard": only the main deck is counted. */
  readonly zone: string;
  /** The card's full image on Scryfall, empty when none was stored. */
  readonly imageUri: string;
}

/** The deck fields the embed reads. */
export interface ComponentEmbedDeck {
  readonly name: string;
  /** The author's display name, or the page's "Unknown". */
  readonly author: string;
  /** Present on the owner's view only; false for a private deck. */
  readonly isPublic?: boolean;
  /** The stored format, which decides whether the embed has a bracket line. */
  readonly format: string;
  /**
   * The deck's target bracket. Stored with a default of 3 (prisma/schema.prisma),
   * so it is not proof the owner declared one: the copy says "Target".
   */
  readonly targetBracket: number;
  /** The stored update instant as an ISO string. */
  readonly updatedAt: string;
  readonly cards: readonly ComponentEmbedCard[];
}

/** What the embed is built from. */
export interface ComponentEmbedInput {
  readonly deck: ComponentEmbedDeck;
  /** The deck page's absolute URL, the "Open deck" button's target. */
  readonly url: string;
  /** The deck page's translator for `metadata.deck`. */
  readonly t: DeckPreviewTranslate;
}

const utf8 = new TextEncoder();

/**
 * Discord markdown's special characters, escaped so a deck name prints as
 * typed (https://docs.discord.com/developers/reference#message-formatting,
 * read 2026-12-21).
 */
function plainMarkdown(text: string): string {
  return text.replaceAll(/[\\*_~`|>#[\]]/g, String.raw`\$&`);
}

/**
 * JSON for an inline `<script>`: no raw `<`, `>` or `&`, so a name cannot
 * close the tag. Same escape as `safeJsonLd` in `components/JsonLd`.
 */
function inlineJson(data: unknown): string {
  return JSON.stringify(data)
    .replaceAll("<", String.raw`\u003C`)
    .replaceAll(">", String.raw`\u003E`)
    .replaceAll("&", String.raw`\u0026`);
}

/** The commander's full card image, else its partner's, when Discord takes it. */
function commanderImage(cards: readonly ComponentEmbedCard[]): string | null {
  const url = (["commander", "partner"] as const)
    .map((slot) => cards.find((card) => commandSlotOf(card) === slot))
    .find((card) => card !== undefined && card.imageUri !== "")?.imageUri;
  if (url === undefined || url.length > MEDIA_URL_CHARACTERS) return null;
  return /^https?:\/\//.test(url) ? url : null;
}

/** The update line as a Discord timestamp, shown in the reader's locale. */
function updatedLine(updatedAt: string, t: DeckPreviewTranslate): string[] {
  const time = new Date(updatedAt).getTime();
  if (Number.isNaN(time)) return [];
  return [t("componentEmbed.updated", { date: `<t:${time / 1000}:D>` })];
}

interface Byline {
  readonly name: string;
  readonly author: string;
}

function payloadFor(
  { deck, url, t }: ComponentEmbedInput,
  byline: Byline,
  image: string | null
) {
  const heading = {
    type: 10,
    content: `## ${plainMarkdown(byline.name)}\n${t("componentEmbed.byline", {
      author: plainMarkdown(byline.author),
    })}`,
  };
  const bracket = printedTargetBracket(deck);
  const lines = [
    ...(bracket === null ? [] : [t("componentEmbed.bracket", { bracket })]),
    t("componentEmbed.cardCount", {
      cardCount: publicDeckCardCount(deck.cards),
    }),
    ...updatedLine(deck.updatedAt, t),
  ];
  return {
    component: {
      type: 17,
      accent_color: ACCENT_COLOR,
      components: [
        image === null
          ? heading
          : {
              type: 9,
              components: [heading],
              accessory: { type: 11, media: { url: image } },
            },
        { type: 10, content: lines.join("\n") },
        {
          type: 1,
          components: [
            { type: 2, style: 5, label: t("componentEmbed.openDeck"), url },
          ],
        },
      ],
    },
  };
}

function fits(json: string): boolean {
  return utf8.encode(json).length <= COMPONENT_EMBED_BYTES;
}

/** The name and author cut to `nameBytes` and half of it for the author. */
function bylineWithin(deck: ComponentEmbedDeck, nameBytes: number): Byline {
  return {
    name: cutToBytes(deck.name, nameBytes),
    author: cutToBytes(deck.author, Math.ceil(nameBytes / 2)),
  };
}

/**
 * The deck's Discord component embed as JSON, served by
 * `/embed/discord/deck/[id]`. Escaped as for an inline script too, so either
 * of Discord's two forms can carry it within the same budget.
 *
 * @returns the payload within `COMPONENT_EMBED_BYTES` with escapes counted:
 *   the name and author are halved until it fits, then the thumbnail goes;
 *   null for a private deck.
 */
export function deckComponentEmbed(input: ComponentEmbedInput): string | null {
  if (input.deck.isPublic === false) return null;

  const image = commanderImage(input.deck.cards);
  for (
    let nameBytes = NAME_BYTES;
    nameBytes >= 8;
    nameBytes = Math.floor(nameBytes / 2)
  ) {
    const json = inlineJson(
      payloadFor(input, bylineWithin(input.deck, nameBytes), image)
    );
    if (fits(json)) return json;
  }
  return inlineJson(payloadFor(input, bylineWithin(input.deck, 8), null));
}
