/**
 * The end of a decklist line: the printing it names, `(SET) number`, a finish mark and an
 * Archidekt category, taken off the card's name (I-62 slice 1, I-57 requirement 3.2).
 *
 * Deck building, pure. The two text parsers share it: `import.ts` for a pasted list or a file, and
 * `lib/import/decklist-parse.ts` for the text a deck site serves. Not responsible for looking a
 * printing up (`import-lookup.ts`).
 *
 * @module deck/line-printing
 */
import type { PrintingRef } from "./exports/printing";

/** A printing by its Scryfall id, which some files and sites carry beside or instead of its set. */
export interface PrintingId {
  readonly scryfallId: string;
}

/** The printing a decklist's source names: by set code and collector number, or by Scryfall id. */
export type SourcePrinting = PrintingRef | PrintingId;

/** A line's card name, and the printing it names, if any. */
export interface NamedCardText {
  readonly name: string;
  readonly printing?: SourcePrinting;
}

/** What a file's row or a site's card says of its printing, unchecked. */
export interface PrintingFacts {
  readonly scryfallId?: unknown;
  readonly setCode?: unknown;
  readonly collectorNumber?: unknown;
}

/**
 * A trailing printing: "Card Name (SET) 123". A collector number is one word that holds a digit:
 * `184a`, `97★`, `2†`, and on The List the original printing's set too, `M19-235`
 * (https://scryfall.com/sets/plst, read 2026-12-22).
 */
// Bounded quantifiers prevent ReDoS: set codes ≤6 chars, collector numbers ≤12
const PRINTING_PATTERN =
  /\s\(([A-Z0-9]{1,6})\)\s{1,5}(?=\D{0,11}\d)([^\s()]{1,12})$/i;
/** A trailing printing by its Scryfall id, a UUID: the form {@link printingText} writes. */
const PRINTING_ID_PATTERN =
  /\s\[scryfall:([\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12})\]$/i;
const SET_ONLY_PATTERN =
  /\s{1,5}\((?:[A-Z0-9]{2,6}|[a-z0-9]*\d[a-z0-9]{0,5})\)$/;
const ARCHIDEKT_CATEGORY_TAG_PATTERN =
  /\s\[(?:commander|companion|creature|instant|sorcery|artifact|enchantment|planeswalker|land|ramp|draw|removal|boardwipe|wincondition|protection|other)(?:\{top\})?\]$/i;
/**
 * The finishes a line can mark: `*F*` for foil and `*E*` for etched on Moxfield, Archidekt and
 * ManaBox, `*f*` on TappedOut. A deck row stores no finish (I-37 slice 12), so {@link splitPrinting}
 * drops the mark. A wanted item stores one, which {@link markedFinish} reads. No mark says "not foil".
 */
const FINISH_MARKS = { foil: "*F*", etched: "*E*" } as const;
/** A finish a line can mark. */
export type MarkedFinish = keyof typeof FINISH_MARKS;
const FINISH_MARK_PATTERN = /\*[EF]\*$/i;

function withoutCategory(text: string): string {
  return text.replace(ARCHIDEKT_CATEGORY_TAG_PATTERN, "").trimEnd();
}

/**
 * The finish a line marks.
 *
 * @param cardText - the line after its count and without its site marks, as {@link splitPrinting}
 *   takes it
 * @returns undefined without a mark, which says nothing of the finish
 */
export function markedFinish(cardText: string): MarkedFinish | undefined {
  const [mark] = FINISH_MARK_PATTERN.exec(withoutCategory(cardText)) ?? [];
  if (mark === undefined) return undefined;
  return mark.toUpperCase() === FINISH_MARKS.foil ? "foil" : "etched";
}

/** @returns the mark {@link markedFinish} reads back */
export const finishMark = (finish: MarkedFinish): string =>
  FINISH_MARKS[finish];

/** Where a line's printing starts, and the printing. */
interface PrintingAtEnd {
  readonly index: number;
  readonly printing: SourcePrinting;
}

/** The printing `text` ends with, if any. */
function printingAtEnd(text: string): PrintingAtEnd | null {
  const byId = PRINTING_ID_PATTERN.exec(text);
  if (byId) {
    return {
      index: byId.index,
      printing: { scryfallId: byId[1].toLowerCase() },
    };
  }
  const inSet = PRINTING_PATTERN.exec(text);
  return (
    inSet && {
      index: inSet.index,
      printing: {
        setCode: inSet[1].toLowerCase(),
        collectorNumber: inSet[2],
      },
    }
  );
}

/**
 * A printing as a decklist line writes it after the card's name.
 *
 * @param printing - a printing as {@link splitPrinting} or {@link sourcePrinting} gives it
 * @returns `(C21) 263`, or `[scryfall:<id>]`; {@link splitPrinting} reads both back
 */
export function printingText(printing: SourcePrinting): string {
  return "scryfallId" in printing
    ? `[scryfall:${printing.scryfallId}]`
    : `(${printing.setCode.toUpperCase()}) ${printing.collectorNumber}`;
}

/** An untrusted value when it is text, else nothing: `null` must not read as the set code NULL. */
function textOf(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** The printing `text` is, whole, or undefined when it is anything else or more. */
function printingWrittenAs(text: string): SourcePrinting | undefined {
  const found = printingAtEnd(` ${text}`);
  return found?.index === 0 ? found.printing : undefined;
}

/**
 * The printing a file's row or a site's card names (I-62 requirement 6.1): by its Scryfall id
 * first, then by its set code and collector number.
 *
 * @param facts - the source's own values, of any type: both a file and a site are untrusted
 * @returns the printing, or undefined when the source names none in full, or not in the form
 *   Scryfall uses (a set's full name, for example, is no set code)
 */
export function sourcePrinting({
  scryfallId,
  setCode,
  collectorNumber,
}: PrintingFacts): SourcePrinting | undefined {
  return (
    printingWrittenAs(`[scryfall:${textOf(scryfallId)}]`) ??
    printingWrittenAs(`(${textOf(setCode)}) ${textOf(collectorNumber)}`)
  );
}

/**
 * Splits a line's text, its count removed, into the card name and the printing it names.
 *
 * Archidekt writes its category last, after the printing and the finish mark; other lists write it
 * before either.
 *
 * @param cardText - the line after its count, trimmed; at most a few hundred characters
 * @returns the name without its suffixes, and the printing when the line names one in full; a set
 *   code alone names none
 */
export function splitPrinting(cardText: string): NamedCardText {
  const unmarked = withoutCategory(cardText)
    .replace(FINISH_MARK_PATTERN, "")
    .trimEnd();
  const text = withoutCategory(unmarked);
  const found = printingAtEnd(text);
  const name = withoutCategory(
    text.slice(0, found?.index).replace(SET_ONLY_PATTERN, "").trimEnd()
  );
  return found ? { name, printing: found.printing } : { name };
}
