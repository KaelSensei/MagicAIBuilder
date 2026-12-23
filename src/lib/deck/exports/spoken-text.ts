/**
 * The deck written to be heard: an HTML page a player opens with their own
 * screen reader (I-24 slice 3, AC-24-100).
 *
 * Deck interchange. One heading per zone with its copies, the commanders
 * first, one per card, then its cost in words, its type, its power and
 * toughness and its rules text, with every symbol in words. A page rather than
 * plain text, because a screen reader moves by its headings and changes voice
 * where `lang` changes: the app's words are in the reader's language and the
 * card's stay in English, as Scryfall's Oracle fields are stored. It follows
 * the export contract (I-50 requirement 1) and, like the registration sheet,
 * also takes locale labels, so it is not one of `EXPORT_TARGETS`.
 *
 * The deck may hold only part of a card with two names: a row saved before
 * 2026-12-20 lacks its back's text, and no row keeps a back's cost or power.
 * The page says what is missing rather than let the front pass for the whole
 * card. Not responsible for: saving the file (`SpokenTextRow`) or the words
 * of a symbol (`mana/symbol-words.ts`).
 *
 * @module deck/exports/spoken-text
 */
import { getFormatConfig } from "@/lib/deck/formats";
import { deckAsItsFormatReadsIt } from "@/lib/deck/leftover-commander";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { symbolInWords, type SymbolWords } from "@/lib/mana/symbol-words";
import { escapeHtml } from "@/lib/text/escape-html";
import { underscoreFileStem } from "@/lib/text/slug";
import type { ExportResult } from "./contract";
import { leftoverCommandersMoved } from "./notices";
import { sideboardApartFromCompanion, type ZoneEntry } from "./sideboard";
import { commanderEntries, mainDeckEntries } from "./zone-entries";

/** The page's own text, in the reader's language. The cards' text is not translated. */
export interface SpokenTextLabels {
  /** The language of these labels, a BCP 47 tag such as "en" or "fr". */
  readonly lang: string;
  /** What the page is, after the deck's name in its title. */
  readonly title: string;
  readonly format: (name: string) => string;
  /** Says that the cards' names and rules text are in English. */
  readonly languages: string;
  readonly empty: string;
  readonly zones: Readonly<
    Record<
      | "commander"
      | "oathbreaker"
      | "companion"
      | "mainDeck"
      | "sideboard"
      | "considering",
      string
    >
  >;
  /** A zone's heading, "Main deck, 98 cards". */
  readonly zone: (name: string, count: number) => string;
  /** Read after the name of a card with more than one copy, "12 copies". */
  readonly copies: (count: number) => string;
  readonly cost: (words: string) => string;
  readonly stats: (power: string, toughness: string) => string;
  /** Read in the place of what the deck does not hold. */
  readonly missingText: string;
  readonly missingCost: string;
  readonly missingStats: string;
  readonly symbols: SymbolWords;
}

/** One of the parts a card is read in: the card itself, or each of its two named halves. */
interface CardPart {
  readonly name: string;
  readonly manaCost: string;
  readonly typeLine: string;
  /** Null when the deck does not hold it. */
  readonly oracleText: string | null;
  readonly stats: { readonly power: string; readonly toughness: string } | null;
  /** The second part of a card, whose cost a stored row may lack. */
  readonly isSecond: boolean;
}

/** The language of the stored card text: Scryfall's Oracle fields are English. */
const CARD_LANG = "en";

/** What Scryfall, and a stored row, put between the two parts of a card. */
const PART_SEPARATOR = " // ";

/** One or more symbols side by side, such as `{2}{W}`. */
const SYMBOL_RUN = /(?:\{[^{}]+\})+/g;

const PAGE_STYLE: readonly string[] = [
  "body { max-width: 40rem; margin: 2rem auto; padding: 0 1rem; color: #000; background: #fff; font: 1.125rem/1.6 Arial, Helvetica, sans-serif; }",
  "h2 { margin-top: 2.5rem; border-bottom: 2px solid #000; }",
  "h3 { margin: 2rem 0 0.5rem; }",
  "p, h4 { margin: 0.5rem 0; }",
];

/** The attribute that changes the reader's voice, or nothing when the page is in `lang` already. */
function langAttribute(lang: string, pageLang: string): string {
  return lang === pageLang ? "" : ` lang="${escapeHtml(lang)}"`;
}

/** `html` in a span of its language, or alone when the text around it has the same one. */
function inLang(html: string, lang: string, around: string): string {
  const attribute = langAttribute(lang, around);
  return attribute === "" ? html : `<span${attribute}>${html}</span>`;
}

/** The symbols of a run in words: "2, White" for `{2}{W}`. */
function runInWords(run: string, symbols: SymbolWords): string {
  return run
    .slice(1, -1)
    .split("}{")
    .map((symbol) => symbolInWords(symbol, symbols))
    .join(", ");
}

/** One line of English rules text, its symbols in the reader's words. */
function rulesLineHtml(line: string, labels: SpokenTextLabels): string {
  const html = escapeHtml(line).replaceAll(SYMBOL_RUN, (run) =>
    inLang(escapeHtml(runInWords(run, labels.symbols)), labels.lang, CARD_LANG)
  );
  return `<p${langAttribute(CARD_LANG, labels.lang)}>${html}</p>`;
}

function statsOf(
  card: Pick<DeckCard, "power" | "toughness">
): CardPart["stats"] {
  const { power, toughness } = card;
  return power && toughness ? { power, toughness } : null;
}

/**
 * The costs of a card's two parts; undefined for a second part whose cost the
 * row does not hold. A land with an adventure has one cost, its adventure's
 * (CR 202.1b: a land has none).
 */
function costsOf(
  card: DeckCard,
  firstType: string
): readonly [string, string | undefined] {
  const [first = "", second] = card.manaCost.split(PART_SEPARATOR);
  if (second === undefined && firstType.includes("Land")) return ["", first];
  return [first, second ?? card.cardFaces?.[1].manaCost];
}

/**
 * The parts a card is read in. A stored row joins the fields of its two parts
 * with `//`, so a field without it holds the first part's alone. The two sides
 * of a reversible card are the same card and are read once.
 */
function partsOf(card: DeckCard): readonly CardPart[] {
  const [firstName = "", secondName] = card.name.split(PART_SEPARATOR);
  const whole: CardPart = {
    name: firstName,
    manaCost: card.manaCost,
    typeLine: card.typeLine,
    oracleText: card.oracleText || null,
    stats: statsOf(card),
    isSecond: false,
  };
  if (secondName === undefined || secondName === firstName) return [whole];
  const [firstType = "", secondType = ""] = card.typeLine.split(PART_SEPARATOR);
  const [firstCost, secondCost = ""] = costsOf(card, firstType);
  const [firstText = "", secondText] = card.oracleText.split(PART_SEPARATOR);
  return [
    {
      ...whole,
      manaCost: firstCost,
      typeLine: firstType,
      oracleText: firstText || null,
    },
    {
      name: secondName,
      manaCost: secondCost,
      typeLine: secondType,
      oracleText: secondText || null,
      stats: null,
      isSecond: true,
    },
  ];
}

/** The cost of a part, or the words for a second part's the deck does not hold; a land has none. */
function costHtml(part: CardPart, labels: SpokenTextLabels): readonly string[] {
  if (part.manaCost !== "") {
    const words = runInWords(part.manaCost, labels.symbols);
    return [`<p>${escapeHtml(labels.cost(words))}</p>`];
  }
  // CR 202.1b: a land has no mana cost to miss.
  if (!part.isSecond || part.typeLine.includes("Land")) return [];
  return [`<p>${escapeHtml(labels.missingCost)}</p>`];
}

/** The power and toughness of a creature part (CR 208.1), or of a Vehicle that has them. */
function statsHtml(
  part: CardPart,
  labels: SpokenTextLabels
): readonly string[] {
  if (part.stats !== null) {
    const { power, toughness } = part.stats;
    return [`<p>${escapeHtml(labels.stats(power, toughness))}</p>`];
  }
  if (!part.typeLine.includes("Creature")) return [];
  return [`<p>${escapeHtml(labels.missingStats)}</p>`];
}

function partHtml(part: CardPart, labels: SpokenTextLabels): readonly string[] {
  const lang = langAttribute(CARD_LANG, labels.lang);
  const text =
    part.oracleText === null
      ? [`<p>${escapeHtml(labels.missingText)}</p>`]
      : part.oracleText.split("\n").map((line) => rulesLineHtml(line, labels));
  return [
    ...costHtml(part, labels),
    ...(part.typeLine === ""
      ? []
      : [`<p${lang}>${escapeHtml(part.typeLine)}</p>`]),
    ...statsHtml(part, labels),
    ...text,
  ];
}

function cardHtml(
  { card, quantity }: ZoneEntry,
  labels: SpokenTextLabels
): readonly string[] {
  const parts = partsOf(card);
  const [only] = parts;
  const name = parts.length === 1 && only ? only.name : card.name;
  const heading = inLang(escapeHtml(name), CARD_LANG, labels.lang);
  const copies = quantity > 1 ? `, ${escapeHtml(labels.copies(quantity))}` : "";
  const lang = langAttribute(CARD_LANG, labels.lang);
  return [
    `<h3>${heading}${copies}</h3>`,
    ...parts.flatMap((part) => [
      ...(parts.length > 1 ? [`<h4${lang}>${escapeHtml(part.name)}</h4>`] : []),
      ...partHtml(part, labels),
    ]),
  ];
}

/** The cards of a zone in deck order, two printings of a card read as one. */
function onePerName(entries: readonly ZoneEntry[]): readonly ZoneEntry[] {
  const byName = new Map<string, ZoneEntry>();
  for (const { card, quantity } of entries) {
    const held = byName.get(card.name);
    byName.set(card.name, {
      card: held?.card ?? card,
      quantity: (held?.quantity ?? 0) + quantity,
    });
  }
  return [...byName.values()];
}

function sectionHtml(
  name: string,
  entries: readonly ZoneEntry[],
  labels: SpokenTextLabels
): readonly string[] {
  if (entries.length === 0) return [];
  const count = entries.reduce((sum, entry) => sum + entry.quantity, 0);
  return [
    "<section>",
    `<h2>${escapeHtml(labels.zone(name, count))}</h2>`,
    ...onePerName(entries).flatMap((entry) => cardHtml(entry, labels)),
    "</section>",
  ];
}

/** The zones of the plain-text export, in its order; a zone with no card has no heading. */
function sectionsHtml(
  stored: Deck,
  labels: SpokenTextLabels
): readonly string[] {
  const deck = deckAsItsFormatReadsIt(stored);
  const { zones } = labels;
  // An Oathbreaker leads its deck, not a commander (https://oathbreakermtg.org/rules/,
  // read 2026-11-24).
  const leader =
    deck.format === "oathbreaker" ? zones.oathbreaker : zones.commander;
  const companion = deck.companion
    ? [{ card: deck.companion, quantity: 1 }]
    : [];
  const considering = deck.cards
    .filter((card) => card.zone === "maybeboard")
    .map((card) => ({ card, quantity: card.quantity }));
  return [
    ...sectionHtml(leader, commanderEntries(deck), labels),
    ...sectionHtml(zones.companion, companion, labels),
    ...sectionHtml(zones.mainDeck, mainDeckEntries(deck), labels),
    ...sectionHtml(zones.sideboard, sideboardApartFromCompanion(deck), labels),
    ...sectionHtml(zones.considering, considering, labels),
  ];
}

/**
 * The deck as a page for a screen reader, an `.html` file named
 * `<deck_stem>_spoken.html`. It keeps every zone and the companion, so its only
 * notice is for a commander the deck's format has not. Pure: the same deck and
 * labels give the same bytes (I-50 requirement 1.5).
 *
 * @param deck - the deck to write; it is not changed
 * @param labels - the page's own text and the symbols' names, in the reader's
 *   language
 */
export function spokenTextExport(
  deck: Deck,
  labels: SpokenTextLabels
): ExportResult {
  const sections = sectionsHtml(deck, labels);
  const format = labels.format(getFormatConfig(deck.format).label);
  const intro = sections.length === 0 ? labels.empty : labels.languages;
  return {
    content: [
      "<!DOCTYPE html>",
      `<html lang="${escapeHtml(labels.lang)}">`,
      "<head>",
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      `<title>${escapeHtml(deck.name)}, ${escapeHtml(labels.title)}</title>`,
      "<style>",
      ...PAGE_STYLE,
      "</style>",
      "</head>",
      "<body>",
      "<main>",
      `<h1>${escapeHtml(deck.name)}</h1>`,
      `<p>${escapeHtml(format)}</p>`,
      `<p>${escapeHtml(intro)}</p>`,
      ...sections,
      "</main>",
      "</body>",
      "</html>",
    ].join("\n"),
    fileName: `${underscoreFileStem(deck.name)}_spoken.html`,
    mimeType: "text/html",
    notices: leftoverCommandersMoved(deck),
  };
}
