/**
 * What the suggestion prompt says of the deck's format (I-42 requirement 5.2).
 *
 * AI copilot, pure. The Commander prompt is the approved one and gets no extra line; every other
 * format is named with its deck size, copy rule, life total and card pool, since a model asked
 * about "a Commander deck" suggests cards that format bans.
 * Not responsible for: the prompt itself (`app/api/ai/suggest/route.ts`), or for refusing an
 * illegal card, which the checked facts do (`suggestion-evidence.ts`).
 *
 * @module ai/format-prompt
 */
import {
  FORMAT_CONFIG,
  isDeckFormat,
  type DeckFormat,
  type FormatConfig,
} from "@/lib/deck/formats";

/** The parts of the prompt that change with the format. */
export interface FormatPrompt {
  /** The format's name, as in "a Magic: The Gathering Commander expert" */
  readonly name: string;
  /** The format's rules as a `DECK INFO` line; null in Commander, which the prompt assumes */
  readonly rulesLine: string | null;
  /** Whether the prompt may speak of brackets and Game Changers */
  readonly hasBrackets: boolean;
}

/**
 * Reads the format a request names.
 *
 * The request's text never reaches the prompt: a missing or unknown format reads as Commander.
 *
 * @param format - the stored format, as the client sent it
 */
export function formatPrompt(format: string | undefined): FormatPrompt {
  const known: DeckFormat =
    format !== undefined && isDeckFormat(format) ? format : "commander";
  const config = FORMAT_CONFIG[known];
  return {
    name: config.label,
    rulesLine: known === "commander" ? null : rulesLine(config),
    hasBrackets: config.hasBracketScoring,
  };
}

function rulesLine(config: FormatConfig): string {
  const size =
    config.deckSizeBound === "exact"
      ? `exactly ${config.deckSize} cards`
      : `at least ${config.deckSize} cards`;
  const copies = config.isSingleton
    ? "one copy of each card except basic lands"
    : `up to ${config.maxCopiesPerCard} copies of each card except basic lands`;
  return `${config.label}: ${size}, ${copies}, ${config.startingLife.twoPlayer} starting life. Suggest only cards legal in ${config.label}.`;
}
