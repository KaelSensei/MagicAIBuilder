/**
 * The symbols of a card in words: "Green or Blue or 2 life" for `{G/U/P}`,
 * "Tap" for `{T}`.
 *
 * Card catalog, pure. The words come from the caller, in the reader's
 * language (`useSymbolWords`), so the Text view's costs and the spoken export
 * say a symbol the same way. Not responsible for: reading a cost
 * (`parse.ts`).
 *
 * @module mana/symbol-words
 */
import { parseSingleSymbol, type ManaColor, type ManaToken } from "./parse";

/** What each symbol is called in the reader's language. */
export interface SymbolWords {
  /** The five colours, and `C` for colourless. */
  readonly colors: Readonly<Record<Exclude<ManaColor, "S">, string>>;
  readonly snow: string;
  /** What a Phyrexian symbol costs instead of its colour, "2 life" (CR 107.4f). */
  readonly life: string;
  readonly tap: string;
  readonly untap: string;
  readonly energy: string;
  /** Joins two ways to pay one symbol, "White or Blue". */
  readonly either: (choices: readonly [string, string]) => string;
}

/** The word of one half of a hybrid symbol; a number, or a letter it does not know, as it is. */
function halfInWords(half: string, words: SymbolWords): string {
  // CR 107.4f: the "P" half of a Phyrexian symbol is 2 life.
  if (half === "P") return words.life;
  const token = parseSingleSymbol(half);
  return token.kind === "color" ? colorInWords(token.color, words) : half;
}

function colorInWords(color: ManaColor, words: SymbolWords): string {
  return color === "S" ? words.snow : words.colors[color];
}

/**
 * One symbol of a mana cost in words.
 *
 * @param token - a token of `parseManaCost`
 * @param words - the symbols' names in the reader's language
 * @returns its words; an unknown symbol keeps its letters
 */
export function manaTokenInWords(token: ManaToken, words: SymbolWords): string {
  switch (token.kind) {
    case "generic":
      return token.value;
    case "color":
      return colorInWords(token.color, words);
    case "hybrid": {
      const halves = words.either([
        halfInWords(token.left, words),
        halfInWords(token.right, words),
      ]);
      // Joined two by two: "Green, Blue, or 2 life" would sound like three symbols of a cost.
      return token.orLife ? words.either([halves, words.life]) : halves;
    }
    case "unknown":
      return token.raw;
    default: {
      const exhaustive: never = token;
      return exhaustive;
    }
  }
}

/**
 * Any symbol of a card in words, those that are not mana included.
 *
 * @param symbol - the symbol without its braces, such as "T" or "2/W"
 * @param words - the symbols' names in the reader's language
 * @returns its words; an unknown symbol keeps its letters
 */
export function symbolInWords(symbol: string, words: SymbolWords): string {
  switch (symbol) {
    // CR 107.5
    case "T":
      return words.tap;
    // CR 107.6
    case "Q":
      return words.untap;
    // CR 107.14
    case "E":
      return words.energy;
    default:
      return manaTokenInWords(parseSingleSymbol(symbol), words);
  }
}
