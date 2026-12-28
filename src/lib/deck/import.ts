// Deck import from text format — with input sanitization
import { sectionAfterHeading, type DecklistSection } from "./decklist-headings";
import { splitLineMarks, type MarkedLine, type TaggedLine } from "./line-marks";
import {
  markedFinish,
  splitPrinting,
  type MarkedFinish,
  type SourcePrinting,
} from "./line-printing";
import type { DeckCard, DeckZone } from "./types";

/** A command-zone slot a decklist can fill. */
export type CommandZoneSlot = "commander" | "partner" | "companion";

/** A decklist line outside the command zone. */
export interface ImportedCard {
  name: string;
  quantity: number;
  /** The section the line sits in; absent for the main deck. */
  zone?: DeckZone;
  /** The printing the line names; absent when it names none (I-62 slice 1). */
  printing?: SourcePrinting;
}

export interface ImportResult {
  commander: string | null;
  partner: string | null;
  companion: string | null;
  /** The printings the command-zone lines name; absent when none of them names one. */
  commandZonePrintings?: Partial<Record<CommandZoneSlot, SourcePrinting>>;
  cards: ImportedCard[];
  /** The lines whose site tags were left out, in order; absent when no line has one. */
  taggedLines?: TaggedLine[];
  /** The cards of the lines that ask for 0 copies, left out, in order; absent when none does. */
  zeroCopyNames?: string[];
  errors: string[];
}

/** Most lines of a decklist that are read; those after them are not. */
export const MAX_DECKLIST_LINES = 500;
const MAX_NAME_LENGTH = 200;
/** Most copies one decklist line may ask for. */
export const MAX_QUANTITY = 99;

/** Strip HTML tags and control characters from a string */
function sanitizeName(raw: string): string {
  return raw
    // Bounded quantifier prevents ReDoS: HTML tags are at most ~200 chars
    .replaceAll(/<[^>]{0,200}>/g, "") // strip HTML tags
    .replaceAll(/[\p{Cc}\p{Cf}\p{Cs}]/gu, "") // controls and invisible formatting, not localized names
    .trim()
    .slice(0, MAX_NAME_LENGTH);
}

type ParseState = ImportResult & { section: DecklistSection };

/** The empty command-zone slot the next line of `section` fills, or null for a deck line. */
function slotToFill(state: ParseState, section = state.section): CommandZoneSlot | null {
  switch (section) {
    case "commander":
      if (!state.commander) return "commander";
      return state.partner ? null : "partner";
    case "partner":
    case "companion":
      return state[section] ? null : section;
    default:
      return null;
  }
}

/** A decklist line's card, and whether the line marks it as a commander. */
type ParsedLine = ImportedCard & Pick<MarkedLine, "isCommander">;

function assignImportCard(
  state: ParseState,
  { name, quantity, printing, isCommander }: ParsedLine
): void {
  // A marked card goes where a Commander heading would send it (CR 903.3, CR 702.124a).
  const slot = slotToFill(state) ?? (isCommander ? slotToFill(state, "commander") : null);
  if (slot) {
    state[slot] = name;
    if (printing) state.commandZonePrintings = { ...state.commandZonePrintings, [slot]: printing };
    return;
  }
  const zone = state.section === "sideboard" || state.section === "maybeboard" ? state.section : null;
  state.cards.push({ name, quantity, ...(zone && { zone }), ...(printing && { printing }) });
}

/** What one line of a decklist says. */
export type DecklistLineRead =
  /** A heading, or a comment that is one: the cards after it belong to `section`. */
  | { readonly kind: "heading"; readonly section: DecklistSection }
  | { readonly kind: "comment" }
  /** A line that names no card once its marks are off; `isCounted` when it starts with a number. */
  | { readonly kind: "unnamed"; readonly isCounted: boolean }
  | ({
      readonly kind: "card";
      readonly name: string;
      /** The copies as written, 1 without a number: not bounded, and 0 when the line says so. */
      readonly asked: number;
      readonly printing?: SourcePrinting;
      /** The finish it marks, which a deck does not keep. */
      readonly finish?: MarkedFinish;
    } & Pick<MarkedLine, "isCommander" | "tags">);

/**
 * Reads one line of a decklist: the one reader of the text format, for a deck and for any other
 * list written like one.
 *
 * @param line - the line, trimmed and not empty
 * @param section - the section it stands in
 */
export function readDecklistLine(line: string, section: DecklistSection): DecklistLineRead {
  const isComment = line.startsWith("//") || line.startsWith("#");
  const heading = isComment ? line.replace(/^[/#]+/, "").trim() : line;
  const opened = sectionAfterHeading(heading, section);
  if (opened) return { kind: "heading", section: opened };
  if (isComment) return { kind: "comment" };

  const match = /^(\d+)[xX×]?\s+(\S.*)$/.exec(line);
  const { text, isCommander, tags } = splitLineMarks(match ? match[2] : line);
  const { name: rawName, printing } = splitPrinting(text);
  const name = sanitizeName(rawName);
  if (!name) return { kind: "unnamed", isCounted: match !== null };
  const asked = match ? Number.parseInt(match[1], 10) : 1;
  return { kind: "card", name, asked, printing, finish: markedFinish(text), isCommander, tags };
}

/** Process a single line and mutate state accordingly */
function processImportLine(line: string, state: ParseState): void {
  const read = readDecklistLine(line, state.section);
  switch (read.kind) {
    case "heading":
      state.section = read.section;
      return;
    case "comment":
      return;
    case "unnamed":
      if (read.isCounted) state.errors.push(`Skipped empty card name on line: ${line.slice(0, 50)}`);
      return;
    case "card": {
      const { name, asked, printing, isCommander, tags } = read;
      if (asked === 0) {
        state.zeroCopyNames = [...(state.zeroCopyNames ?? []), name];
        return;
      }
      if (tags.length > 0) state.taggedLines = [...(state.taggedLines ?? []), { name, tags }];
      assignImportCard(state, { name, quantity: Math.min(asked, MAX_QUANTITY), printing, isCommander });
      return;
    }
    default: {
      const unhandled: never = read;
      return unhandled;
    }
  }
}

/** Parse a plain-text decklist (1x Card Name or 1 Card Name format) */
export function parseTextDecklist(text: string): ImportResult {
  if (typeof text !== "string") {
    return { commander: null, partner: null, companion: null, cards: [], errors: ["Invalid input"] };
  }

  const lines = text
    .split("\n")
    .slice(0, MAX_DECKLIST_LINES)
    .map((l) => l.trim())
    .filter(Boolean);

  const state: ParseState = { commander: null, partner: null, companion: null, cards: [], errors: [], section: "main" };

  for (const line of lines) {
    processImportLine(line, state);
  }

  const { section: _section, ...result } = state;
  return result;
}

/** Export deck to plain text */
export function exportToText(
  commander: DeckCard | null,
  partner: DeckCard | null,
  cards: DeckCard[],
  companion: DeckCard | null = null
): string {
  const lines: string[] = [];
  if (commander) { lines.push("Commander", `1 ${commander.name}`, ""); }
  if (partner) { lines.push("Partner", `1 ${partner.name}`, ""); }
  if (companion) { lines.push("Companion", `1 ${companion.name}`, ""); }
  lines.push("Deck");
  for (const card of cards.filter((card) => card.zone === "main")) { lines.push(`${card.quantity} ${card.name}`); }
  for (const [zone, heading] of [["sideboard", "Sideboard"], ["maybeboard", "Considering"]] as const) {
    const zoneCards = cards.filter((card) => card.zone === zone);
    if (zoneCards.length > 0) {
      lines.push("", heading);
      for (const card of zoneCards) lines.push(`${card.quantity} ${card.name}`);
    }
  }
  return lines.join("\n");
}
