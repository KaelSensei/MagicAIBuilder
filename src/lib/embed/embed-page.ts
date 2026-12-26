/**
 * The page another site frames: a deck as a plain list, or a message in its
 * place (I-36 requirement 2.2). HTML and one inline style sheet, no script.
 *
 * Community context, pure: it receives every text ready to print, in the
 * embed's language. A deck's name, its author and its categories are player
 * text, which `safeHtml` escapes.
 * Not responsible for: which decks may be shown (`embed-response`) or who may
 * frame the page (`src/lib/security-headers.ts`).
 *
 * @module embed/embed-page
 */
import { safeHtml, type SafeHtml } from "@/lib/text/html-template";
import type { EmbedOptions } from "./embed-options";
import { EMBED_STYLE } from "./embed-style";

/** A link out of the frame. */
export interface EmbedLink {
  /** An absolute address of this site. */
  readonly href: string;
  readonly label: string;
  /** Tells a screen reader that the link opens a new tab. */
  readonly newTab: string;
}

/** One heading of the list and its cards. */
export interface EmbedGroup {
  readonly name: string;
  readonly count: number;
  readonly cards: readonly {
    readonly name: string;
    readonly quantity: number;
  }[];
}

/** A deck, in words ready to print. */
export interface EmbedDeckView {
  readonly name: string;
  /** Its author, format and size, in the order shown. */
  readonly facts: readonly string[];
  readonly groups: readonly EmbedGroup[];
  /** Said in place of the list of a deck without a card. */
  readonly empty: string;
  /** To the deck's page, which is also the canonical address. */
  readonly link: EmbedLink;
}

/** What stands in place of a deck. */
export interface EmbedMessageView {
  readonly title: string;
  readonly hint: string;
  readonly link: EmbedLink;
}

interface EmbedDocument {
  readonly options: EmbedOptions;
  readonly title: string;
  readonly canonical: string | null;
  readonly body: SafeHtml;
  readonly link: EmbedLink;
}

/** The document around a body, with the link that stays in view under it. */
function embedDocument(page: EmbedDocument): string {
  const { theme, lang } = page.options;
  const { href, label, newTab } = page.link;
  // Without the attribute, the style sheet follows the reader's own setting.
  const fixedTheme = theme === "auto" ? null : safeHtml` data-theme="${theme}"`;
  const canonical =
    page.canonical === null
      ? null
      : safeHtml`<link rel="canonical" href="${page.canonical}">`;
  const head = [
    safeHtml`<meta charset="utf-8">`,
    safeHtml`<meta name="viewport" content="width=device-width,initial-scale=1">`,
    safeHtml`<meta name="robots" content="noindex">`,
    safeHtml`<title>${page.title}</title>${canonical}`,
    safeHtml`<style>${EMBED_STYLE}</style>`,
  ];
  const footer = safeHtml`<footer><a href="${href}" target="_blank" rel="noopener">${label}<span class="sr"> ${newTab}</span></a></footer>`;
  return safeHtml`<!doctype html><html lang="${lang}"${fixedTheme}><head>${head}</head><body>${page.body}${footer}</body></html>`.toString();
}

function groupSection({ name, count, cards }: EmbedGroup): SafeHtml {
  const rows = cards.map(
    (card) =>
      safeHtml`<li><span class="copies">${card.quantity}</span> <span>${card.name}</span></li>`
  );
  return safeHtml`<section><h2><span>${name}</span> <span class="count">${count}</span></h2><ul>${rows}</ul></section>`;
}

/**
 * The page of a public deck.
 *
 * @param deck - the deck's texts, in the embed's language
 * @param options - its theme and language
 * @returns a whole HTML document
 */
export function deckEmbedPage(
  deck: EmbedDeckView,
  options: EmbedOptions
): string {
  const facts = deck.facts.join(" · ");
  const list =
    deck.groups.length === 0
      ? safeHtml`<p class="hint">${deck.empty}</p>`
      : safeHtml`<div class="groups">${deck.groups.map(groupSection)}</div>`;
  return embedDocument({
    options,
    title: deck.name,
    canonical: deck.link.href,
    body: safeHtml`<header><h1>${deck.name}</h1><p>${facts}</p></header><main>${list}</main>`,
    link: deck.link,
  });
}

/**
 * The page that stands in place of a deck that cannot be shown.
 *
 * @param message - what to say, naming no deck
 * @param options - its theme and language
 * @returns a whole HTML document, without a canonical address
 */
export function messageEmbedPage(
  message: EmbedMessageView,
  options: EmbedOptions
): string {
  return embedDocument({
    options,
    title: message.title,
    canonical: null,
    body: safeHtml`<main><h1>${message.title}</h1><p class="hint">${message.hint}</p></main>`,
    link: message.link,
  });
}
