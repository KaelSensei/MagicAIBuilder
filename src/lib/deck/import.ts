// Deck import from text format — with input sanitization
import { splitLineMarks, type MarkedLine, type TaggedLine } from "./line-marks";
import { splitPrinting, type SourcePrinting } from "./line-printing";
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

type ParseState = ImportResult & { section: CommandZoneSlot | DeckZone };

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

/** The section a heading opens, or null when `heading` is none. */
function headingSection(heading: string): ParseState["section"] | null {
  const header = /^(commander|partner|companion|deck|main|main deck|mainboard|99|sideboard|maybeboard|considering)(?:\s*\(\d+\))?:?$/i.exec(heading);
  if (!header) return null;
  const section = header[1].toLowerCase();
  switch (section) {
    case "commander":
    case "partner":
    case "companion":
    case "sideboard":
    case "maybeboard":
      return section;
    case "considering":
      return "maybeboard";
    default:
      return "main";
  }
}

/** Process a single line and mutate state accordingly */
function processImportLine(line: string, state: ParseState): void {
  const isComment = line.startsWith("//") || line.startsWith("#");
  const heading = isComment ? line.replace(/^[/#]+/, "").trim() : line;
  const section = headingSection(heading);
  if (section) {
    state.section = section;
    return;
  }
  if (isComment) return;

  const match = /^(\d+)[xX]?\s+(\S.*)$/.exec(line);
  const { text, isCommander, tags } = splitLineMarks(match ? match[2] : line);
  const { name: rawName, printing } = splitPrinting(text);
  const quantity = match ? clampQuantity(Number.parseInt(match[1], 10)) : 1;
  const name = sanitizeName(rawName);

  if (!name) {
    if (match) state.errors.push(`Skipped empty card name on line: ${line.slice(0, 50)}`);
    return;
  }

  if (tags.length > 0) state.taggedLines = [...(state.taggedLines ?? []), { name, tags }];
  assignImportCard(state, { name, quantity, printing, isCommander });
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
