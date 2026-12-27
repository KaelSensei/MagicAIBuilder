/**
 * The printings of cards copied from another player: a forked deck or a card package (I-57 slice 8,
 * requirement 3.3). What the player may ask for, and how the server says it chose (3.5).
 *
 * Deck building, pure and safe in the browser. `ruled-copy.ts` makes the choice on the server.
 *
 * @module deck/copied-printings
 */
import { isRecord } from "@/lib/guards";
import {
  PRINTING_SOURCES,
  type PrintingSource,
} from "@/lib/printing/printing-source";
import type { AddedPrintings, PrintingsFrom } from "./added-printings";
import type { UndecidedCard, UndecidedReason } from "./printing-review-answer";

/** `source`: the printings of the deck or package copied. `rule`: the player's saved rule. */
export const COPIED_PRINTINGS_CHOICES = ["source", "rule"] as const;

/** One of {@link COPIED_PRINTINGS_CHOICES}. */
export type CopiedPrintingsChoice = (typeof COPIED_PRINTINGS_CHOICES)[number];

/** How the printings of a copy were chosen, as the fork and package routes answer it. */
export interface CopiedPrintings {
  /** The copies each reason chose. `source` holds the cards of `undecided`. */
  readonly bySource: readonly (PrintingsFrom & {
    readonly source: PrintingSource;
  })[];
  /** The cards that kept the source's printing though the rule was asked, once per reason. */
  readonly undecided: readonly UndecidedCard[];
}

/** The same, as the page shows it. */
export interface CopiedPrintingsSummary {
  readonly added: AddedPrintings;
  readonly undecided: readonly UndecidedCard[];
}

const REASONS: Readonly<Record<UndecidedReason, true>> = {
  none: true,
  unavailable: true,
  overLimit: true,
  twin: true,
};

const isReason = (value: unknown): value is UndecidedReason =>
  typeof value === "string" && Object.hasOwn(REASONS, value);

function sourceEntryOf(
  value: unknown
): readonly (readonly [PrintingSource, PrintingsFrom])[] {
  if (!isRecord(value) || !Array.isArray(value.names)) return [];
  const source = PRINTING_SOURCES.find((known) => known === value.source);
  if (!source || typeof value.copies !== "number") return [];
  const names = value.names.filter((name) => typeof name === "string");
  return [[source, { copies: value.copies, names }]];
}

function undecidedCardOf(value: unknown): readonly UndecidedCard[] {
  if (!isRecord(value) || typeof value.name !== "string") return [];
  return isReason(value.why) ? [{ name: value.name, why: value.why }] : [];
}

/**
 * Reads `printings` in the answer of a fork or of a package apply.
 *
 * @param answer - the route's answer, untrusted
 * @returns the summary, without what this page does not know; null when no rule was used
 */
export function copiedPrintingsOf(
  answer: unknown
): CopiedPrintingsSummary | null {
  if (!isRecord(answer) || !isRecord(answer.printings)) return null;
  const { bySource, undecided } = answer.printings;
  if (!Array.isArray(bySource) || !Array.isArray(undecided)) return null;
  return {
    added: new Map(bySource.flatMap(sourceEntryOf)),
    undecided: undecided.flatMap(undecidedCardOf),
  };
}

/** Why a copy under the rule was refused, when the source's printings are the way on. */
export type CopiedPrintingsRefusal = "noAnswer" | "tooMany";

const REFUSALS: ReadonlyMap<number, CopiedPrintingsRefusal> = new Map([
  [424, "noAnswer"],
  [429, "tooMany"],
]);

/**
 * @param status - the status the fork or package route answered
 * @returns the refusal it stands for, or null when the rule is not the reason
 */
export const copiedPrintingsRefusalOf = (
  status: number
): CopiedPrintingsRefusal | null => REFUSALS.get(status) ?? null;
