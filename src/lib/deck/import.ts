// Deck import from text format — with input sanitization
import type { PrintingRef } from "./exports/printing";
import type { DeckCard, DeckZone } from "./types";

/** A command-zone slot a decklist can fill. */
export type CommandZoneSlot = "commander" | "partner" | "companion";

/** A decklist line outside the command zone. */
export interface ImportedCard {
  name: string;
  quantity: number;
  /** The section the line sits in; absent for the main deck. */
  zone?: DeckZone;
  /** The printing the line names, `(SET) number`; absent when it names none (I-62 slice 1). */
  printing?: PrintingRef;
}

export interface ImportResult {
  commander: string | null;
  partner: string | null;
  companion: string | null;
  /** The printings the command-zone lines name; absent when none of them names one. */
  commandZonePrintings?: Partial<Record<CommandZoneSlot, PrintingRef>>;
  cards: ImportedCard[];
  errors: string[];
}

const MAX_LINES = 500;
const MAX_NAME_LENGTH = 200;
/** Most copies one decklist line may ask for. */
export const MAX_QUANTITY = 99;
const MIN_QUANTITY = 1;

/** Strip HTML tags and control characters from a string */
function sanitizeName(raw: string): string {
  return raw
    // Bounded quantifier prevents ReDoS: HTML tags are at most ~200 chars
    .replaceAll(/<[^>]{0,200}>/g, "") // strip HTML tags
    .replaceAll(/[\p{Cc}\p{Cf}\p{Cs}]/gu, "") // controls and invisible formatting, not localized names
    .trim()
    .slice(0, MAX_NAME_LENGTH);
}

/** Clamp quantity to [1, 99] */
function clampQuantity(n: number): number {
  if (!Number.isFinite(n) || n < MIN_QUANTITY) return MIN_QUANTITY;
  if (n > MAX_QUANTITY) return MAX_QUANTITY;
  return Math.floor(n);
}

/**
 * A trailing printing: "Card Name (SET) 123". A collector number is one word that holds a digit:
 * `184a`, `97★`, `2†`, and on The List the original printing's set too, `M19-235`
 * (https://scryfall.com/sets/plst, read 2026-12-22).
 */
// Bounded quantifiers prevent ReDoS: set codes ≤6 chars, collector numbers ≤12
const PRINTING_PATTERN = /\s{1,5}\(([A-Z0-9]{1,6})\)\s{1,5}(?=\D{0,11}\d)([^\s()]{1,12})$/i;
const SET_ONLY_PATTERN = /\s{1,5}\((?:[A-Z0-9]{2,6}|[a-z0-9]*\d[a-z0-9]{0,5})\)$/;
const ARCHIDEKT_CATEGORY_TAG_PATTERN = /\s\[(?:commander|companion|creature|instant|sorcery|artifact|enchantment|planeswalker|land|ramp|draw|removal|boardwipe|wincondition|protection|other)(?:\{top\})?\]$/i;

type ParseState = ImportResult & { section: CommandZoneSlot | DeckZone };

/** The empty command-zone slot the next line of `state`'s section fills, or null for a deck line. */
function slotToFill(state: ParseState): CommandZoneSlot | null {
  switch (state.section) {
    case "commander":
      if (!state.commander) return "commander";
      return state.partner ? null : "partner";
    case "partner":
    case "companion":
      return state[state.section] ? null : state.section;
    default:
      return null;
  }
}

function assignImportCard(state: ParseState, { name, quantity, printing }: ImportedCard): void {
  const slot = slotToFill(state);
  if (slot) {
    state[slot] = name;
    if (printing) state.commandZonePrintings = { ...state.commandZonePrintings, [slot]: printing };
    return;
  }
  const zone = state.section === "sideboard" || state.section === "maybeboard" ? state.section : null;
  state.cards.push({ name, quantity, ...(zone && { zone }), ...(printing && { printing }) });
}

/**
 * Splits a line's text, its count removed, into the card name and the printing it names.
 * Archidekt writes its category after the printing, other lists before it.
 */
function splitPrinting(cardText: string): Pick<ImportedCard, "name" | "printing"> {
  const text = cardText.replace(ARCHIDEKT_CATEGORY_TAG_PATTERN, "");
  const match = PRINTING_PATTERN.exec(text);
  const name = text
    .slice(0, match?.index)
    .replace(SET_ONLY_PATTERN, "")
    .trimEnd()
    .replace(ARCHIDEKT_CATEGORY_TAG_PATTERN, "")
    .trim();
  return match ? { name, printing: { setCode: match[1].toLowerCase(), collectorNumber: match[2] } } : { name };
}

/** Process a single line and mutate state accordingly */
function processImportLine(line: string, state: ParseState): void {
  const isComment = line.startsWith("//") || line.startsWith("#");
  const heading = isComment ? line.replace(/^[/#]+/, "").trim() : line;
  const header = /^(commander|partner|companion|deck|main|main deck|mainboard|99|sideboard|maybeboard|considering)(?:\s*\(\d+\))?:?$/i.exec(heading);
  if (header) {
    const section = header[1].toLowerCase();
    if (section === "commander" || section === "partner" || section === "companion" || section === "sideboard") {
      state.section = section;
    } else if (section === "maybeboard" || section === "considering") {
      state.section = "maybeboard";
    } else {
      state.section = "main";
    }
    return;
  }
  if (isComment) return;

  const match = /^(\d+)[xX]?\s+(\S.*)$/.exec(line);
  const { name: rawName, printing } = splitPrinting(match ? match[2] : line);
  const quantity = match ? clampQuantity(Number.parseInt(match[1], 10)) : 1;
  const name = sanitizeName(rawName);

  if (!name) {
    if (match) state.errors.push(`Skipped empty card name on line: ${line.slice(0, 50)}`);
    return;
  }

  assignImportCard(state, { name, quantity, printing });
}

/** Parse a plain-text decklist (1x Card Name or 1 Card Name format) */
export function parseTextDecklist(text: string): ImportResult {
  if (typeof text !== "string") {
    return { commander: null, partner: null, companion: null, cards: [], errors: ["Invalid input"] };
  }

  const lines = text
    .split("\n")
    .slice(0, MAX_LINES)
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
