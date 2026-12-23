/**
 * Decklist text parsing, lifted out of the URL importers.
 *
 * Everything here turns a string into cards: no network, and no knowledge of
 * any particular site beyond the shapes decklists are pasted in. TappedOut,
 * MTGTop8 and MTGDecks all download plain text and share
 * `parsePlainTextDecklist`.
 *
 * The hand-rolled whitespace check is deliberate: the obvious `\s*.*$` patterns
 * are ReDoS-prone, and this parser eats whatever a third-party site returns.
 *
 * @module import/decklist-parse
 */

import { splitLineMarks, type MarkedLine } from "@/lib/deck/line-marks";
import { splitPrinting, type NamedCardText } from "@/lib/deck/line-printing";
// Type-only, so this creates no runtime edge back to the module importing us.
import type { UrlImportCard } from "./url-import";

/** ECMA-262 whitespace (`\s`), single code unit — used instead of ReDoS-prone `\s*….*$` patterns */
function isEcmaWhitespaceChar(c: string): boolean {
  return /\s/.test(c);
}

function isSetCodeChar(c: string): boolean {
  return /^[a-z0-9]$/i.test(c);
}

function trailingCollectorNumberStart(name: string): number | null {
  let index = name.length;
  while (index > 0 && isEcmaWhitespaceChar(name[index - 1] ?? "")) {
    index--;
  }

  while (index > 0 && /^[a-z]$/i.test(name[index - 1] ?? "")) {
    index--;
  }

  const numberEnd = index;
  while (index > 0 && /^\d$/.test(name[index - 1] ?? "")) {
    index--;
  }
  return index === numberEnd ? null : index;
}

function splitCardCommentStart(name: string, firstSlash: number): number | null {
  const nextSlash = name.indexOf("//", firstSlash + 2);
  const firstHalf = name.slice(0, firstSlash).trim();
  const secondHalf = name.slice(firstSlash + 2, nextSlash < 0 ? undefined : nextSlash).trim();
  if (/^[A-Z][a-z]+$/.test(firstHalf) && /^[A-Z][a-z]+$/.test(secondHalf)) {
    return nextSlash < 0 ? null : nextSlash;
  }
  return firstSlash;
}

/**
 * Drop a suffix starting at the leftmost “optional whitespace + `//` or `|`”.
 * Replaces legacy `.replace(/\s*(\/\/|\|).*$/, "")` with linear-time scanning.
 */
function stripSlashOrPipeCommentSuffix(name: string): string {
  for (let i = 0; i < name.length; i++) {
    let j = i;
    while (j < name.length && isEcmaWhitespaceChar(name[j] ?? "")) j++;
    if (j < name.length && name[j] === "|") {
      return name.slice(0, i).trimEnd();
    }
    if (j + 1 < name.length && name[j] === "/" && name[j + 1] === "/") {
      const commentStart = splitCardCommentStart(name, j);
      return commentStart === null ? name : name.slice(0, commentStart).trimEnd();
    }
  }
  return name;
}

/**
 * Remove a trailing set code ` (ABC)` optionally followed by spaces/digits (ReDoS-safe).
 * Mirrors `.replace(/\s*\([A-Z0-9]{2,6}\)[\s\d]*$/, "")`.
 */
function stripTrailingSetCodeSuffix(name: string): string {
  let i = trailingCollectorNumberStart(name) ?? name.length;
  while (i > 0 && isEcmaWhitespaceChar(name[i - 1] ?? "")) {
    i--;
  }
  if (i === 0 || name[i - 1] !== ")") return name;

  let k = i - 2;
  let alnumLen = 0;
  while (k >= 0 && alnumLen < 6) {
    const c = name[k] ?? "";
    if (isSetCodeChar(c)) {
      alnumLen++;
      k--;
      continue;
    }
    break;
  }
  if (alnumLen < 2 || alnumLen > 6) return name;
  if (k < 0 || name[k] !== "(") return name;

  let beforeParen = k;
  while (beforeParen > 0 && isEcmaWhitespaceChar(name[beforeParen - 1] ?? "")) {
    beforeParen--;
  }
  return name.slice(0, beforeParen);
}

/**
 * Splits a site's line, its count removed, into the card name, the printing it names and the
 * site's marks.
 *
 * The printing is read before the comment is cut: ` // ` also joins the two names of a card, and
 * the printing follows the second (`Fire // Ice (DMR) 215`).
 */
function readCardText(cardText: string): NamedCardText & Omit<MarkedLine, "text"> {
  const { text, ...marks } = splitLineMarks(cardText);
  const written = splitPrinting(text);
  const uncommented = stripSlashOrPipeCommentSuffix(written.name);
  // Without a printing at its end, the line may still name one before its comment.
  const { name, printing = written.printing } = splitPrinting(uncommented);
  return { name: stripTrailingSetCodeSuffix(name), printing, ...marks };
}

type DecklistSection = "main" | "sideboard" | "maybeboard" | "commander" | "partner" | "companion";

function headingSection(heading: string): DecklistSection | undefined {
  switch (heading) {
    case "commander": return "commander";
    case "partner": return "partner";
    case "companion": return "companion";
    case "sideboard": return "sideboard";
    case "considering":
    case "maybeboard": return "maybeboard";
    case "deck":
    case "99":
    case "main":
    case "main deck":
    case "mainboard": return "main";
    default: return undefined;
  }
}

/**
 * The section of a card its line marks as a commander: the first is the commander, the second the
 * partner (CR 702.124a), and any other stays where it is listed.
 */
function sectionOfMarked(
  listedIn: DecklistSection,
  cards: readonly UrlImportCard[]
): DecklistSection {
  if (listedIn === "partner" || listedIn === "companion") return listedIn;
  if (!cards.some((card) => card.isCommander)) return "commander";
  return cards.some((card) => card.isPartner) ? listedIn : "partner";
}

function parseDecklistCard(
  line: string,
  listedIn: DecklistSection,
  earlier: readonly UrlImportCard[]
): UrlImportCard | null {
  const match = /^(\d+)[xX]?\s+(\S.*)$/.exec(line);
  if (!match) return null;
  const quantity = Math.min(Math.max(1, Number.parseInt(match[1], 10)), 99);
  const { name, printing, isCommander, tags } = readCardText(match[2]);
  if (!name) return null;
  const section = isCommander ? sectionOfMarked(listedIn, earlier) : listedIn;
  return {
    name,
    quantity,
    isCommander: section === "commander",
    isPartner: section === "partner",
    isCompanion: section === "companion" || undefined,
    zone: section === "sideboard" || section === "maybeboard" ? section : "main",
    ...(printing && { printing }),
    ...(tags.length > 0 && { tags }),
  };
}

function sectionAfterCard(section: DecklistSection, countedPartner: boolean): DecklistSection {
  if (section === "commander" && countedPartner) return "partner";
  if (section === "commander" || section === "partner" || section === "companion") return "main";
  return section;
}

/**
 * The cards of a decklist a deck site serves as text.
 *
 * @param text - the site's text; only its first 500 lines are read
 * @returns one entry per counted line, in order, with its section's role and zone and the printing
 *   the line names, `(SET) number`, and the tags left out of its name; lines without a count are skipped
 */
export function parsePlainTextDecklist(text: string): UrlImportCard[] {
  const cards: UrlImportCard[] = [];
  let section: DecklistSection = "main";
  let countedPartner = false;

  for (const rawLine of text.split(/\r\n|\r|\n/).slice(0, 500)) {
    const line = rawLine.trim();
    if (!line) continue;
    const isComment = line.startsWith("//") || line.startsWith("#");
    const headingWithCount = (isComment ? line.replace(/^[/#]+/, "").trim() : line)
      .toLowerCase()
      .replace(/:$/, "");
    const heading = headingWithCount.replace(/\s{0,4}\(\d{1,3}\)$/, "");
    const nextSection = headingSection(heading);
    if (nextSection) {
      section = nextSection;
      countedPartner = nextSection === "commander" && /^commander\s{0,4}\(2\)$/.test(headingWithCount);
      continue;
    }
    if (isComment) continue;

    const card = parseDecklistCard(line, section, cards);
    if (!card) continue;
    cards.push(card);
    section = sectionAfterCard(section, countedPartner);
    countedPartner = false;
  }

  return cards;
}
